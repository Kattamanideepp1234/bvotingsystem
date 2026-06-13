import fs from 'node:fs';
import path from 'node:path';
import solc from 'solc';
import { ethers } from 'ethers';
import { config } from './config.js';
import { Vote } from './models/Vote.js';

let blockchainContextPromise;

function getContractSource() {
  return fs.readFileSync(
    path.join(process.cwd(), 'contracts', 'VotingLedger.sol'),
    'utf8'
  );
}

function compileContract() {
  const source = getContractSource();
  const input = {
    language: 'Solidity',
    sources: {
      'VotingLedger.sol': {
        content: source,
      },
    },
    settings: {
      evmVersion: 'london',
      optimizer: {
        enabled: true,
        runs: 200,
      },
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode.object'],
        },
      },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const contractOutput = output.contracts?.['VotingLedger.sol']?.VotingLedger;

  if (!contractOutput) {
    const errors = output.errors
      ?.map((error) => error.formattedMessage)
      .join('\n');
    throw new Error(errors || 'Unable to compile VotingLedger.sol');
  }

  return {
    abi: contractOutput.abi,
    bytecode: contractOutput.evm.bytecode.object,
  };
}

function readDeployment() {
  if (!fs.existsSync(config.deploymentPath)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(config.deploymentPath, 'utf8'));
}

function writeDeployment(deployment) {
  const deploymentDir = path.dirname(config.deploymentPath);

  if (!fs.existsSync(deploymentDir)) {
    fs.mkdirSync(deploymentDir, { recursive: true });
  }

  fs.writeFileSync(config.deploymentPath, JSON.stringify(deployment, null, 2));
}

async function getWallet() {
  const provider = getProvider();

  if (config.ganachePrivateKey) {
    const wallet = new ethers.Wallet(config.ganachePrivateKey, provider);
    const balance = await provider.getBalance(wallet.address);

    if (balance > 0n) {
      return wallet;
    }

    console.warn(
      `Ganache private key ${wallet.address} has no funds; falling back to provider account.`
    );
  }

  const accounts = await provider.listAccounts();

  if (accounts.length === 0) {
    throw new Error(
      'No Ganache accounts available. Start Ganache or set a funded private key.'
    );
  }

  const [firstAccount] = accounts;

  if (
    firstAccount &&
    typeof firstAccount === 'object' &&
    typeof firstAccount.sendTransaction === 'function'
  ) {
    return firstAccount;
  }

  const accountAddress =
    typeof firstAccount === 'string'
      ? firstAccount
      : firstAccount?.address || (await firstAccount?.getAddress?.());

  if (!accountAddress) {
    throw new Error('Unable to resolve a Ganache signer account.');
  }

  return provider.getSigner(accountAddress);
}

function getProvider() {
  return new ethers.JsonRpcProvider(config.ganacheRpcUrl);
}

async function ensureDeployment() {
  const provider = getProvider();
  const wallet = await getWallet();
  const { abi, bytecode } = compileContract();
  const bytecodeHash = ethers.keccak256(ethers.toUtf8Bytes(bytecode));
  const existingDeployment = readDeployment();

  if ('address' in wallet) {
    await provider.getBalance(wallet.address);
  }

  if (
    existingDeployment?.address &&
    existingDeployment.bytecodeHash === bytecodeHash
  ) {
    const code = await provider.getCode(existingDeployment.address);

    if (code && code !== '0x') {
      const contract = new ethers.Contract(existingDeployment.address, abi, wallet);

      try {
        const voteCount = Number(await contract.getVoteCount());

        if (voteCount > 0) {
          const firstRecord = await contract.getVoteRecord(0);

          if (!firstRecord || firstRecord.length !== 4) {
            throw new Error('Incompatible on-chain getVoteRecord ABI.');
          }
        }

        return contract;
      } catch (error) {
        console.warn(
          'Existing blockchain deployment is incompatible with the current contract interface. Redeploying.'
        );
      }
    }
  }

  if (
    existingDeployment?.bytecodeHash &&
    existingDeployment.bytecodeHash !== bytecodeHash
  ) {
    console.warn('Contract bytecode changed since last deployment. Redeploying new contract.');
  }

  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy({
    gasLimit: 6700000,
    gasPrice: 20000000000,
  });
  await contract.waitForDeployment();

  writeDeployment({
    address: contract.target,
    abi,
    bytecodeHash,
    deployedAt: new Date().toISOString(),
  });

  return contract;
}

async function getBlockchainContext() {
  if (!blockchainContextPromise) {
    blockchainContextPromise = ensureDeployment();
  }

  return blockchainContextPromise;
}

async function getContract() {
  const contract = await getBlockchainContext();
  return contract;
}

export function toVoterHash(voterId) {
  return ethers.keccak256(ethers.toUtf8Bytes(String(voterId)));
}

export function toElectionHash(electionId) {
  return ethers.keccak256(ethers.toUtf8Bytes(String(electionId)));
}

export async function initializeBlockchain() {
  const contract = await getBlockchainContext();

  return {
    contractAddress: contract.target,
  };
}

export async function getContractOwner() {
  const contract = await getContract();
  return contract.owner();
}

export async function getVoteRecordFromChain(index) {
  const contract = await getContract();
  const record = await contract.getVoteRecord(index);

  return {
    chainRecordIndex: index,
    voterHash: record[0],
    electionHash: record[1],
    candidateNumber: Number(record[2]),
    timestamp: Number(record[3]),
    contractAddress: contract.target,
  };
}

export async function recordVoteOnChain({ voterId, candidateNumber, electionId }) {
  const contract = await getContract();
  const voterHash = toVoterHash(voterId);
  const electionHash = toElectionHash(electionId);
  const alreadyVoted = await contract.hasVoted(
    ethers.keccak256(ethers.solidityPacked(['bytes32', 'bytes32'], [voterHash, electionHash]))
  );

  if (alreadyVoted) {
    throw new Error('Vote already exists on Ganache for this voter.');
  }

  try {
    const estimatedGas = await contract.recordVote.estimateGas(
      voterHash,
      electionHash,
      candidateNumber
    );
    const gasLimit = (estimatedGas * 120n) / 100n;

    const transaction = await contract.recordVote(
      voterHash,
      electionHash,
      candidateNumber,
      {
        gasLimit,
      }
    );
    const receipt = await transaction.wait();
    const voteCount = await contract.getVoteCount();

    return {
      voterHash,
      electionHash,
      transactionHash: transaction.hash,
      blockNumber: Number(receipt.blockNumber),
      chainRecordIndex: Number(voteCount) - 1,
      contractAddress: contract.target,
    };
  } catch (error) {
    const chainMessage =
      error?.info?.error?.message ||
      error?.shortMessage ||
      error?.message ||
      'Unknown blockchain error.';

    throw new Error(`Blockchain vote recording failed: ${chainMessage}`);
  }
}

export async function findVoteRecordOnChain({ voterId, electionId }) {
  const contract = await getContract();
  const voterHash = toVoterHash(voterId);
  const electionHash = toElectionHash(electionId);
  const events = await contract.queryFilter(
    contract.filters.VoteRecorded(null, voterHash, electionHash, null)
  );

  if (!events.length) {
    return null;
  }

  const [event] = events;

  return {
    chainRecordIndex: Number(event.args.recordIndex),
    voterHash: String(event.args.voterHash),
    electionHash: String(event.args.electionHash),
    candidateNumber: Number(event.args.candidateNumber),
    timestamp: Number(event.args.timestamp),
    transactionHash: event.transactionHash,
    blockNumber: Number(event.blockNumber),
    contractAddress: contract.target,
  };
}

export async function getBlockchainResultsForElection(electionId) {
  const contract = await getContract();
  const voteCount = Number(await contract.getVoteCount());
  const electionHash = toElectionHash(electionId);
  const candidateVotes = new Map();
  const records = [];

  for (let index = 0; index < voteCount; index += 1) {
    const record = await contract.getVoteRecord(index);
    const recordElectionHash = record[1];

    if (recordElectionHash !== electionHash) {
      continue;
    }

    const candidateNumber = Number(record[2]);
    const currentVotes = candidateVotes.get(candidateNumber) || 0;
    candidateVotes.set(candidateNumber, currentVotes + 1);

    records.push({
      chainRecordIndex: index,
      voterHash: record[0],
      electionHash: recordElectionHash,
      candidateNumber,
      timestamp: Number(record[3]),
    });
  }

  return {
    totalVotes: records.length,
    candidateVotes,
    records,
  };
}

export async function getBlockchainState() {
  const contract = await getBlockchainContext();
  const voteCount = Number(await contract.getVoteCount());
  const latestVote = await Vote.findOne().sort({ createdAt: -1 }).lean();
  const startIndex = Math.max(0, voteCount - 5);
  const recentRecords = [];

  for (let index = startIndex; index < voteCount; index += 1) {
    const record = await contract.getVoteRecord(index);
    recentRecords.push({
      chainRecordIndex: index,
      voterHash: record[0],
      electionHash: record[1],
      candidateNumber: Number(record[2]),
      timestamp: Number(record[3]),
    });
  }

  return {
    isValid: true,
    network: 'Ganache',
    chainLength: voteCount,
    latestHash: latestVote?.transactionHash || 'GENESIS_BLOCK',
    contractAddress: contract.target,
    owner: await contract.owner(),
    recentRecords,
  };
}
