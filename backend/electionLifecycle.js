import { Election } from './models/Election.js';

export function getElectionLifecycleStatus(election, now = new Date()) {
  const startsAt = new Date(election.startsAt);
  const endsAt = new Date(election.endsAt);

  if (endsAt.getTime() <= now.getTime()) {
    return 'completed';
  }

  if (startsAt.getTime() <= now.getTime()) {
    return 'active';
  }

  return 'draft';
}

export async function synchronizeElectionStatuses(now = new Date()) {
  const elections = await Election.find().sort({ updatedAt: -1, createdAt: -1 });
  const updates = [];

  for (const election of elections) {
    if (election.manuallyCompleted) {
      if (election.status !== 'completed') {
        updates.push({
          updateOne: {
            filter: { _id: election._id },
            update: { $set: { status: 'completed' } },
          },
        });
      }
      continue;
    }

    const nextStatus = getElectionLifecycleStatus(election, now);

    if (election.status !== nextStatus) {
      updates.push({
        updateOne: {
          filter: { _id: election._id },
          update: { $set: { status: nextStatus } },
        },
      });
    }
  }

  if (updates.length > 0) {
    await Election.bulkWrite(updates);
  }

  return updates.length;
}

export async function getActiveElection(now = new Date()) {
  await synchronizeElectionStatuses(now);

  return Election.findOne({ status: 'active' }).sort({
    startsAt: -1,
    createdAt: -1,
  });
}

export async function getActiveElections(now = new Date()) {
  await synchronizeElectionStatuses(now);

  return Election.find({ status: 'active' }).sort({
    startsAt: -1,
    createdAt: -1,
  });
}
