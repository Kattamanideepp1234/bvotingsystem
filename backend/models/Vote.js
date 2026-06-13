import mongoose from 'mongoose';

const voteSchema = new mongoose.Schema(
  {
    voter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Voter',
      required: true,
      index: true,
    },
    voterId: {
      type: String,
      required: true,
      index: true,
    },
    voterHash: {
      type: String,
      required: true,
      index: true,
    },
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: true,
      index: true,
    },
    candidateNumber: {
      type: Number,
      required: true,
    },
    election: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: true,
      index: true,
    },
    transactionHash: {
      type: String,
      required: true,
      unique: true,
    },
    blockNumber: {
      type: Number,
      required: true,
    },
    chainRecordIndex: {
      type: Number,
      required: true,
    },
    contractAddress: {
      type: String,
      required: true,
    },
    verificationCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

voteSchema.index({ voter: 1, election: 1 }, { unique: true });

export const Vote = mongoose.model('Vote', voteSchema);

export async function ensureVoteIndexes() {
  const indexes = await Vote.collection.indexes();
  const legacyIndexes = indexes.filter((index) => {
    const isLegacyVoterIndex =
      index.name === 'voter_1' &&
      index.key &&
      index.key.voter === 1 &&
      !index.key.election;

    const isLegacyVoterHashIndex =
      index.key &&
      index.key.voterHash === 1 &&
      Boolean(index.unique);

    return isLegacyVoterIndex || isLegacyVoterHashIndex;
  });

  for (const index of legacyIndexes) {
    await Vote.collection.dropIndex(index.name);
  }

  await Vote.collection.createIndex(
    { voter: 1, election: 1 },
    { unique: true, name: 'voter_1_election_1' }
  );
}
