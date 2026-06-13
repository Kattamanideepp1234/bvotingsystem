import mongoose from 'mongoose';

const electionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'completed'],
      default: 'draft',
      index: true,
    },
    manuallyCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Election = mongoose.model('Election', electionSchema);

export function toPublicElection(election) {
  if (!election) {
    return null;
  }

  return {
    id: String(election._id),
    name: election.name,
    description: election.description || '',
    startsAt: election.startsAt,
    endsAt: election.endsAt,
    status: election.status,
    isActive: election.status === 'active',
    manuallyCompleted: Boolean(election.manuallyCompleted),
  };
}
