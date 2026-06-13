// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract VotingLedger {
    address public immutable owner;

    struct VoteRecord {
        bytes32 voterHash;
        bytes32 electionHash;
        uint256 candidateNumber;
        uint256 timestamp;
    }

    VoteRecord[] private voteRecords;
    mapping(bytes32 => bool) public hasVoted;

    event VoteRecorded(
        uint256 recordIndex,
        bytes32 indexed voterHash,
        bytes32 indexed electionHash,
        uint256 indexed candidateNumber,
        uint256 timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only the contract owner can record votes");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function recordVote(
        bytes32 voterHash,
        bytes32 electionHash,
        uint256 candidateNumber
    ) external onlyOwner returns (uint256) {
        bytes32 voteKey = keccak256(abi.encodePacked(voterHash, electionHash));
        require(!hasVoted[voteKey], "Vote already recorded for this election");

        hasVoted[voteKey] = true;

        voteRecords.push(
            VoteRecord({
                voterHash: voterHash,
                electionHash: electionHash,
                candidateNumber: candidateNumber,
                timestamp: block.timestamp
            })
        );

        uint256 recordIndex = voteRecords.length - 1;

        emit VoteRecorded(
            recordIndex,
            voterHash,
            electionHash,
            candidateNumber,
            block.timestamp
        );

        return recordIndex;
    }

    function getVoteCount() external view returns (uint256) {
        return voteRecords.length;
    }

    function getVoteRecord(
        uint256 index
    ) external view returns (bytes32, bytes32, uint256, uint256) {
        VoteRecord storage record = voteRecords[index];
        return (
            record.voterHash,
            record.electionHash,
            record.candidateNumber,
            record.timestamp
        );
    }
}
