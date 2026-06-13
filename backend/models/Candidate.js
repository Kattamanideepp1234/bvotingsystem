import mongoose from 'mongoose';
import { Vote } from './Vote.js';

const candidateSchema = new mongoose.Schema(
  {
    candidateNumber: {
      type: Number,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    party: {
      type: String,
      required: true,
    },
    photoUrl: {
      type: String,
      required: true,
    },
    election: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

candidateSchema.index({ election: 1, candidateNumber: 1 }, { unique: true });

export const Candidate = mongoose.model('Candidate', candidateSchema);

export async function ensureCandidateIndexes() {
  const indexes = await Candidate.collection.indexes();
  const hasLegacyIndex = indexes.some((index) => index.name === 'candidateNumber_1');

  if (hasLegacyIndex) {
    await Candidate.collection.dropIndex('candidateNumber_1');
  }

  await Candidate.collection.createIndex(
    { election: 1, candidateNumber: 1 },
    { unique: true, name: 'election_1_candidateNumber_1' }
  );
}

export async function listCandidatesWithVotes(electionId) {
  const matchStage = electionId ? { election: new mongoose.Types.ObjectId(electionId) } : {};
  const [candidates, voteCounts] = await Promise.all([
    Candidate.find(matchStage).sort({ candidateNumber: 1 }).lean(),
    Vote.aggregate([
      ...(electionId
        ? [
            {
              $match: {
                election: new mongoose.Types.ObjectId(electionId),
              },
            },
          ]
        : []),
      {
        $group: {
          _id: '$candidate',
          votes: { $sum: 1 },
        },
      },
    ]),
  ]);

  const voteMap = new Map(
    voteCounts.map((row) => [String(row._id), row.votes])
  );

  return candidates.map((candidate) => ({
    id: candidate.candidateNumber,
    candidateNumber: candidate.candidateNumber,
    name: candidate.name,
    party: candidate.party,
    photoUrl: candidate.photoUrl,
    votes: voteMap.get(String(candidate._id)) || 0,
  }));
}

export async function findCandidateById(candidateId, electionId) {
  const query = {
    candidateNumber: parseInt(candidateId),
  };

  if (electionId) {
    query.election = electionId;
  }

  return Candidate.findOne(query);
}

export async function getResultsSummary(electionId) {
  const candidates = await listCandidatesWithVotes(electionId);
  const totalVotes = candidates.reduce(
    (sum, candidate) => sum + candidate.votes,
    0
  );

  return {
    candidates,
    totalVotes,
  };
}
