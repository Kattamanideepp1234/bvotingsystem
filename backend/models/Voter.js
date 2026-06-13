import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Vote } from './Vote.js';

const voterSchema = new mongoose.Schema(
  {
    voterId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      default: '',
      index: true,
    },
    emailVerificationCode: {
      type: String,
      default: '',
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    phoneVerificationCode: {
      type: String,
      default: '',
    },
    phoneVerificationExpiresAt: {
      type: Date,
      default: null,
    },
    phoneVerifiedAt: {
      type: Date,
      default: null,
    },
    verificationMethod: {
      type: String,
      enum: ['email', 'phone'],
      default: 'email',
    },
    contactVerificationCode: {
      type: String,
      default: '',
    },
    contactVerificationExpiresAt: {
      type: Date,
      default: null,
    },
    contactVerifiedAt: {
      type: Date,
      default: null,
    },
    phone: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    identityNumber: {
      type: String,
      default: '',
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    hasVoted: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: ['admin', 'voter'],
      default: 'voter',
      index: true,
    },
    walletAddress: {
      type: String,
      default: '',
    },
    passwordResetCode: {
      type: String,
      default: '',
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
    },
    failedLoginCount: {
      type: Number,
      default: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    registrationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Voter = mongoose.model('Voter', voterSchema);

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await deriveKey(password, salt);
  return `${salt}:${derivedKey}`;
}

export async function verifyPassword(password, passwordHash) {
  const [salt, storedKey] = passwordHash.split(':');

  if (!salt || !storedKey) {
    return false;
  }

  const derivedKey = await deriveKey(password, salt);

  return crypto.timingSafeEqual(
    Buffer.from(storedKey, 'hex'),
    Buffer.from(derivedKey, 'hex')
  );
}

function deriveKey(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey.toString('hex'));
    });
  });
}

export async function getVotedElectionIds(voter) {
  if (!voter?._id) {
    return [];
  }

  return Vote.distinct('election', { voter: voter._id }).then((ids) =>
    ids.map((id) => String(id))
  );
}

export function hasFullyVerifiedContacts(voter) {
  if (!voter) {
    return false;
  }

  if (voter.contactVerifiedAt) {
    return true;
  }

  // Email-only verification: consider fully verified when email is verified
  return Boolean(voter.emailVerifiedAt);
}

export function toPublicVoter(voter, options = {}) {
  if (!voter) {
    return null;
  }

  const { hasVoted, votedElectionIds = [] } = options;

  return {
    id: String(voter._id),
    voterId: voter.voterId,
    name: voter.name,
    email: voter.email || '',
    phone: voter.phone || '',
    address: voter.address || '',
    dateOfBirth: voter.dateOfBirth || null,
    identityNumber: voter.identityNumber || '',
    hasVoted: typeof hasVoted === 'boolean' ? hasVoted : Boolean(voter.hasVoted),
    votedElectionIds,
    role: voter.role || 'voter',
    walletAddress: voter.walletAddress || '',
    lastLoginAt: voter.lastLoginAt || null,
    registrationStatus: voter.registrationStatus || 'pending',
    rejectionReason: voter.rejectionReason || '',
    verificationMethod: voter.verificationMethod || 'email',
    contactVerifiedAt: voter.contactVerifiedAt || null,
    contactVerificationExpiresAt: voter.contactVerificationExpiresAt || null,
    emailVerificationExpiresAt: voter.emailVerificationExpiresAt || null,
    phoneVerificationExpiresAt: voter.phoneVerificationExpiresAt || null,
    emailVerifiedAt: voter.emailVerifiedAt || null,
    phoneVerifiedAt: voter.phoneVerifiedAt || null,
    isFullyVerified: hasFullyVerifiedContacts(voter),
  };
}
