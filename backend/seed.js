import { Candidate } from './models/Candidate.js';
import { Election } from './models/Election.js';
import { Notification } from './models/Notification.js';
import { Vote } from './models/Vote.js';
import { Voter, hashPassword } from './models/Voter.js';

const seedCandidates = [
  {
    candidateNumber: 1,
    name: 'Rahul Gandhi',
    party: 'Indian National Congress',
    photoUrl:
      'https://tse4.mm.bing.net/th/id/OIP.9iHTFkpFjUtv6HprebtXIgHaGV?rs=1&pid=ImgDetMain&o=7&rm=3',
  },
  {
    candidateNumber: 2,
    name: 'Narendra Modi',
    party: 'Bharatiya Janata Party',
    photoUrl:
      'https://s7d1.scene7.com/is/image/wbcollab/India_PM_Narendra_Modi-2?qlt=90&fmt=webp&resMode=sharp2',
  },
  {
    candidateNumber: 3,
    name: 'Pawan Kalyan',
    party: 'Jana Sena Party',
    photoUrl:
      'https://wallpapers.com/images/hd/janasena-party-kalyan-art-black-background-ph5xbhyxl5xvutlq.jpg',
  },
  {
    candidateNumber: 4,
    name: 'K. Chandrashekar Rao',
    party: 'Bharat Rashtra Samithi',
    photoUrl:
      'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhx4FsxRod40uQCmlbFXWiJbYY2zw6bzpUWIZXr0JcDTX9mY0FjXzs451pcr7hgewavwxzsVLkLd6Gjy3cnDsxdUnZkeI3X79XTvn8NP5fQfzoLU2sp7mRBcVq3a6OIQ_lCEJz9JibfGZIdH-GDwLsWyh9pmVKQlRNiaaJrpbA9km7a0weDFdIIdPqmzw/s1500/KCR%20SIR%20HD%20PHOTOS%2020.png',
  },
];

const seedVoters = [
  {
    voterId: 'ADMIN001',
    password: 'admin123',
    name: 'Election Admin',
    role: 'admin',
    walletAddress: '0x9b29F57Af90C6ef2c611942ef02C4E73faCc4694',
    verificationMethod: 'email',
  },
  { voterId: 'VOTER001', password: 'pass123', name: 'Aarav Sharma', verificationMethod: 'email' },
  { voterId: 'VOTER002', password: 'pass456', name: 'Diya Reddy', verificationMethod: 'phone' },
  { voterId: 'VOTER003', password: 'pass789', name: 'Karthik Rao', verificationMethod: 'email' },
];

export async function seedDatabase() {
  let election = await Election.findOne({ status: 'active' });

  if (!election) {
    election = await Election.findOne({ name: '2026 General Election' });
  }

  if (!election) {
    election = await Election.create({
      name: '2026 General Election',
      description: 'Default active election for the voting platform demo.',
      startsAt: new Date('2026-04-01T00:00:00.000Z'),
      endsAt: new Date('2026-12-31T23:59:59.000Z'),
      status: 'active',
    });
  }

  await Candidate.updateMany(
    { election: { $exists: false } },
    { $set: { election: election._id } }
  );

  const candidateCount = await Candidate.countDocuments({ election: election._id });

  if (candidateCount === 0) {
    await Candidate.insertMany(
      seedCandidates.map((candidate) => ({
        ...candidate,
        election: election._id,
      }))
    );
  }

  const voterCount = await Voter.countDocuments();

  if (voterCount === 0) {
    const voters = await Promise.all(
      seedVoters.map(async (voter) => ({
        voterId: voter.voterId,
        name: voter.name,
        passwordHash: await hashPassword(voter.password),
        hasVoted: false,
        role: voter.role || 'voter',
        walletAddress: voter.walletAddress || '',
        registrationStatus: 'approved',
        verificationMethod: voter.verificationMethod || 'email',
        contactVerifiedAt: new Date(),
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      }))
    );
    await Voter.insertMany(voters);
  } else {
    for (const voter of seedVoters) {
      const existingVoter = await Voter.findOne({ voterId: voter.voterId });

      if (!existingVoter) {
        await Voter.create({
          voterId: voter.voterId,
          name: voter.name,
          passwordHash: await hashPassword(voter.password),
          hasVoted: false,
          role: voter.role || 'voter',
          walletAddress: voter.walletAddress || '',
          registrationStatus: 'approved',
          verificationMethod: voter.verificationMethod || 'email',
          contactVerifiedAt: new Date(),
          emailVerifiedAt: new Date(),
          phoneVerifiedAt: new Date(),
        });
        continue;
      }

      if (!existingVoter.role || (voter.role && existingVoter.role !== voter.role)) {
        existingVoter.role = voter.role || existingVoter.role || 'voter';
      }

      if (voter.walletAddress && existingVoter.walletAddress !== voter.walletAddress) {
        existingVoter.walletAddress = voter.walletAddress;
      }

      if (!existingVoter.registrationStatus) {
        existingVoter.registrationStatus = 'approved';
      }

      if (!existingVoter.verificationMethod) {
        existingVoter.verificationMethod = voter.verificationMethod || 'email';
      }

      if (!existingVoter.contactVerifiedAt && existingVoter.registrationStatus === 'approved') {
        existingVoter.contactVerifiedAt = new Date();
      }

      if (!existingVoter.emailVerifiedAt && existingVoter.contactVerifiedAt) {
        existingVoter.emailVerifiedAt = existingVoter.contactVerifiedAt;
      }

      if (!existingVoter.phoneVerifiedAt && existingVoter.contactVerifiedAt) {
        existingVoter.phoneVerifiedAt = existingVoter.contactVerifiedAt;
      }

      await existingVoter.save();
    }
  }

  await Voter.updateMany(
    {
      registrationStatus: 'approved',
      $or: [
        { contactVerifiedAt: { $exists: false } },
        { contactVerifiedAt: null },
      ],
    },
    {
      $set: {
        contactVerifiedAt: new Date(),
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    }
  );

  const notificationCount = await Notification.countDocuments();

  if (notificationCount === 0) {
    await Notification.insertMany([
      {
        audience: 'global',
        title: 'Election is live',
        message: 'The 2026 General Election is active and ready for secure voting.',
        level: 'success',
      },
      {
        audience: 'admins',
        title: 'Security monitor enabled',
        message: 'Audit logging and suspicious login detection are now active.',
        level: 'info',
      },
    ]);
  }

  const votesWithoutElection = await Vote.find({
    $or: [{ election: { $exists: false } }, { verificationCode: { $exists: false } }],
  });

  for (const vote of votesWithoutElection) {
    if (!vote.election) {
      vote.election = election._id;
    }

    if (!vote.verificationCode) {
      vote.verificationCode = `${vote.voterHash.slice(2, 14)}${vote.candidateNumber}`;
    }

    await vote.save();
  }
}
