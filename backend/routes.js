import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import {
  getBlockchainState,
  getContractOwner,
  findVoteRecordOnChain,
  getVoteRecordFromChain,
  getBlockchainResultsForElection,
  recordVoteOnChain,
} from './blockchain.js';
import { createOneTimeToken, isExpired } from './authTokens.js';
import { config } from './config.js';
import {
  getActiveElection,
  getActiveElections,
  synchronizeElectionStatuses,
} from './electionLifecycle.js';
import { createAuditLog, AuditLog } from './models/AuditLog.js';
import {
  Candidate,
  findCandidateById,
  getResultsSummary,
  listCandidatesWithVotes,
} from './models/Candidate.js';
import { Election, toPublicElection } from './models/Election.js';
import { Notification, toPublicNotification } from './models/Notification.js';
import { Session } from './models/Session.js';
import { Vote } from './models/Vote.js';
import {
  Voter,
  getVotedElectionIds,
  hashPassword,
  hasFullyVerifiedContacts,
  toPublicVoter,
  verifyPassword,
} from './models/Voter.js';
import {
  buildVerificationPreview,
  confirmContactOtps,
  issueContactOtps,
} from './services/contactOtp.js';

const router = express.Router();

const loginSchema = z.object({
  voterId: z.string().trim().min(1),
  password: z.string().trim().min(1),
});

const registerSchema = z.object({
  voterId: z.string().trim().min(3),
  password: z.string().trim().min(6),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  address: z.string().trim().min(5),
  dateOfBirth: z.coerce.date(),
  identityNumber: z.string().trim().min(4),
});

const passwordResetRequestSchema = z.object({
  voterIdOrEmail: z.string().trim().min(1),
});

const passwordResetConfirmSchema = z.object({
  voterId: z.string().trim().min(1),
  code: z.string().trim().length(6),
  password: z.string().trim().min(6),
});

const castVoteSchema = z.object({
  candidateId: z.string().trim().min(1),
  electionId: z.string().trim().min(1),
});

const createElectionSchema = z.object({
  name: z.string().trim().min(3),
  description: z.string().trim().default(''),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
});

const createCandidateSchema = z.object({
  candidateNumber: z.coerce.number().int().positive(),
  name: z.string().trim().min(2),
  party: z.string().trim().min(2),
  photoUrl: z.string().trim().url(),
  electionId: z.string().trim().min(1),
});

const reviewRegistrationSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejectionReason: z.string().trim().optional().default(''),
});

const verifyContactSchema = z.object({
  voterId: z.string().trim().min(1),
  emailCode: z.string().trim().length(6),
});

async function createNotification(notification) {
  return Notification.create(notification);
}

async function createSession(voter) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12);

  await Session.create({
    token,
    voter: voter._id,
    expiresAt,
  });

  return token;
}

function getSessionFromHeader(req) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.slice('Bearer '.length);
}

function getElectionIdFromRequest(req, fallbackElectionId) {
  return req.query.electionId || req.params.electionId || fallbackElectionId || null;
}

function getTokenPreview(code) {
  return process.env.NODE_ENV === 'production' ? undefined : code;
}

async function toPublicVoterWithVotes(voter) {
  if (!voter) {
    return null;
  }

  const votedElectionIds = await getVotedElectionIds(voter);

  return toPublicVoter(voter, {
    hasVoted: votedElectionIds.length > 0,
    votedElectionIds,
  });
}

async function requireAuth(req, res, next) {
  try {
    const token = getSessionFromHeader(req);

    if (!token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const session = await Session.findOne({ token }).populate('voter');

    if (!session) {
      return res.status(401).json({ message: 'Invalid session.' });
    }

    if (session.expiresAt.getTime() < Date.now()) {
      await Session.deleteOne({ _id: session._id });
      return res.status(401).json({ message: 'Session expired.' });
    }

    if (!session.voter) {
      await Session.deleteOne({ _id: session._id });
      return res.status(401).json({ message: 'Voter not found.' });
    }

    req.auth = {
      token,
      sessionId: String(session._id),
      voter: session.voter,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (req.auth?.voter?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required.' });
  }

  return next();
}

async function logSecurityEvent({ actor, actorVoterId, action, severity, details }) {
  await createAuditLog({
    actor: actor?._id || null,
    actorVoterId: actorVoterId || actor?.voterId || null,
    action,
    severity,
    details,
  });
}

router.get('/health', async (_req, res) => {
  await synchronizeElectionStatuses();
  const blockchain = await getBlockchainState();

  res.json({
    status: 'ok',
    service: 'voting-api',
    timestamp: new Date().toISOString(),
    blockchain: {
      network: blockchain.network,
      contractAddress: blockchain.contractAddress,
    },
  });
});

router.post('/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid login payload.',
      issues: parsed.error.flatten(),
    });
  }

  const voter = await Voter.findOne({ voterId: parsed.data.voterId });

  if (!voter) {
    await logSecurityEvent({
      actorVoterId: parsed.data.voterId,
      action: 'auth.login.failed',
      severity: 'warning',
      details: { reason: 'unknown_voter' },
    });
    return res.status(401).json({ message: 'Invalid voter ID or password.' });
  }

  if (voter.lockedUntil && voter.lockedUntil.getTime() > Date.now()) {
    await logSecurityEvent({
      actor: voter,
      action: 'auth.login.locked',
      severity: 'warning',
      details: { lockedUntil: voter.lockedUntil },
    });
    return res.status(423).json({
      message: `Account locked until ${voter.lockedUntil.toISOString()}.`,
    });
  }

  if (voter.registrationStatus === 'pending') {
    return res.status(403).json({
      message: 'Your registration is pending admin approval.',
    });
  }

  if (voter.registrationStatus === 'rejected') {
    return res.status(403).json({
      message:
        voter.rejectionReason ||
        'Your registration was rejected. Please contact the election administrator.',
    });
  }

  const isValidPassword = await verifyPassword(
    parsed.data.password,
    voter.passwordHash
  );

  if (!isValidPassword) {
    voter.failedLoginCount += 1;

    const shouldLock = voter.failedLoginCount >= config.maxLoginAttempts;

    if (shouldLock) {
      voter.lockedUntil = new Date(
        Date.now() + config.loginLockMinutes * 60 * 1000
      );
    await createNotification({
      audience: 'admins',
      title: 'Suspicious login activity detected',
      message: `${voter.voterId} was locked after repeated failed logins.`,
        level: 'warning',
      });
    }

    await voter.save();
    await logSecurityEvent({
      actor: voter,
      action: 'auth.login.failed',
      severity: shouldLock ? 'critical' : 'warning',
      details: {
        failedLoginCount: voter.failedLoginCount,
        lockedUntil: voter.lockedUntil,
      },
    });
    return res.status(401).json({ message: 'Invalid voter ID or password.' });
  }

  if (!hasFullyVerifiedContacts(voter) && voter.role !== 'admin') {
    return res.status(403).json({
      message: 'Please verify your email before signing in.',
    });
  }

  voter.failedLoginCount = 0;
  voter.lockedUntil = null;
  voter.lastLoginAt = new Date();
  await voter.save();
  await Session.deleteMany({ voter: voter._id });

  const token = await createSession(voter);
  await logSecurityEvent({
    actor: voter,
    action: 'auth.login.succeeded',
    severity: 'info',
    details: { role: voter.role },
  });

  return res.json({
    token,
    voter: await toPublicVoterWithVotes(voter),
  });
});

router.post('/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid registration payload.',
      issues: parsed.error.flatten(),
    });
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  const existingVoter = await Voter.findOne({
    $or: [
      { voterId: parsed.data.voterId },
      { email: normalizedEmail },
      { identityNumber: parsed.data.identityNumber },
    ],
  });

  if (existingVoter) {
    let duplicateField = 'account';

    if (existingVoter.voterId === parsed.data.voterId) {
      duplicateField = 'voter ID';
    } else if (existingVoter.email === parsed.data.email) {
      duplicateField = 'email';
    } else if (existingVoter.identityNumber === parsed.data.identityNumber) {
      duplicateField = 'identity number';
    }

    return res.status(409).json({
      message: `A voter with this ${duplicateField} already exists.`,
    });
  }

  const voter = await Voter.create({
    voterId: parsed.data.voterId,
    name: parsed.data.name,
    email: normalizedEmail,
    address: parsed.data.address,
    dateOfBirth: parsed.data.dateOfBirth,
    identityNumber: parsed.data.identityNumber,
    passwordHash: await hashPassword(parsed.data.password),
    role: 'voter',
    hasVoted: false,
    registrationStatus: 'pending',
  });

  const verification = await issueContactOtps(voter);

  await createNotification({
    audience: 'admins',
    title: 'New voter registration submitted',
    message: `${voter.voterId} is waiting for approval.`,
    level: 'info',
  });
  await logSecurityEvent({
    actor: voter,
    action: 'auth.registration.submitted',
    severity: 'info',
    details: {
      voterId: voter.voterId,
      email: voter.email,
    },
  });

  return res.status(201).json({
    message: 'Registration submitted successfully. Verify your email before logging in.',
    voter: toPublicVoter(voter),
    verification: buildVerificationPreview(voter, verification),
  });
});

router.post('/auth/verification/request', async (req, res) => {
  const parsed = passwordResetRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid verification request payload.',
      issues: parsed.error.flatten(),
    });
  }

  const voter = await Voter.findOne({
    $or: [
      { voterId: parsed.data.voterIdOrEmail },
      { email: parsed.data.voterIdOrEmail.toLowerCase() },
    ],
  });

  if (!voter) {
    return res.status(404).json({ message: 'No voter matches that account.' });
  }

  const verification = await issueContactOtps(voter);

  return res.json({
    message: 'Verification OTPs generated.',
    verification: buildVerificationPreview(voter, verification),
    voterId: voter.voterId,
  });
});

router.post('/auth/verification/confirm', async (req, res) => {
  const parsed = verifyContactSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid verification confirmation payload.',
      issues: parsed.error.flatten(),
    });
  }

  const voter = await Voter.findOne({ voterId: parsed.data.voterId });

  if (!voter) {
    return res.status(404).json({ message: 'Voter not found.' });
  }

  await confirmContactOtps(voter, {
    emailCode: parsed.data.emailCode,
  });

  await createNotification({
    audience: 'voter',
    recipient: voter._id,
    title: 'Account verified',
    message: 'Your email and phone have been verified successfully.',
    level: 'success',
  });

  return res.json({
    message: 'Account verified successfully.',
    voter: await toPublicVoterWithVotes(voter),
  });
});

// Google OAuth endpoints
router.get('/auth/google', async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const redirectUri = `http://localhost:${config.port}/api/auth/google/callback`;

  if (!clientId) {
    return res.status(500).json({ message: 'Google OAuth is not configured.' });
  }

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('prompt', 'select_account');

  return res.redirect(authUrl.toString());
});

router.get('/auth/google/callback', async (req, res, next) => {
  try {
    const { code } = req.query;

    const clientId = process.env.GOOGLE_CLIENT_ID || '';
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
    const redirectUri = `http://localhost:${config.port}/api/auth/google/callback`;

    if (!code || !clientId || !clientSecret) {
      return res.status(400).send('Invalid Google OAuth callback.');
    }

    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      return res.status(400).send('Failed to obtain access token from Google.');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const profile = await userRes.json();

    const email = (profile.email || '').toLowerCase();
    if (!email) {
      return res.status(400).send('Google did not return an email address.');
    }

    let voter = await Voter.findOne({ email });

    if (!voter) {
      const suggestedVoterId = `${email.split('@')[0]}-${crypto.randomBytes(3).toString('hex')}`;
      voter = await Voter.create({
        voterId: suggestedVoterId,
        name: profile.name || email.split('@')[0],
        email,
        address: '',
        dateOfBirth: null,
        identityNumber: '',
        passwordHash: await hashPassword(crypto.randomBytes(8).toString('hex')),
        role: 'voter',
        hasVoted: false,
        registrationStatus: 'approved',
        emailVerifiedAt: new Date(),
        contactVerifiedAt: new Date(),
      });
    } else {
      // mark as verified
      voter.emailVerifiedAt = new Date();
      voter.contactVerifiedAt = new Date();
      voter.registrationStatus = voter.registrationStatus || 'approved';
      await voter.save();
    }

    const token = await createSession(voter);

    // redirect to frontend with token
    const redirectTo = `${config.frontendOrigin.replace(/\/$/, '')}/auth/google/success?token=${encodeURIComponent(token)}`;
    return res.redirect(redirectTo);
  } catch (error) {
    return next(error);
  }
});

router.post('/auth/password-reset/request', async (req, res) => {
  const parsed = passwordResetRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid password reset request payload.',
      issues: parsed.error.flatten(),
    });
  }

  const voter = await Voter.findOne({
    $or: [
      { voterId: parsed.data.voterIdOrEmail },
      { email: parsed.data.voterIdOrEmail.toLowerCase() },
    ],
  });

  if (!voter) {
    return res.status(404).json({ message: 'No voter matches that account.' });
  }

  const resetToken = createOneTimeToken({
    minutes: config.passwordResetMinutes,
  });

  voter.passwordResetCode = resetToken.code;
  voter.passwordResetExpiresAt = resetToken.expiresAt;
  await voter.save();

  await createNotification({
    audience: 'voter',
    recipient: voter._id,
    title: 'Password reset requested',
    message: `Use reset code ${resetToken.code} to set a new password.`,
    level: 'warning',
  });

  return res.json({
    message: 'Password reset code generated.',
    resetCodePreview: getTokenPreview(resetToken.code),
    voterId: voter.voterId,
  });
});

router.post('/auth/password-reset/confirm', async (req, res) => {
  const parsed = passwordResetConfirmSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid password reset confirmation payload.',
      issues: parsed.error.flatten(),
    });
  }

  const voter = await Voter.findOne({ voterId: parsed.data.voterId });

  if (!voter) {
    return res.status(404).json({ message: 'Voter not found.' });
  }

  if (
    parsed.data.code !== voter.passwordResetCode ||
    isExpired(voter.passwordResetExpiresAt)
  ) {
    return res.status(400).json({
      message: 'Invalid or expired password reset code.',
    });
  }

  voter.passwordHash = await hashPassword(parsed.data.password);
  voter.passwordResetCode = '';
  voter.passwordResetExpiresAt = null;
  voter.failedLoginCount = 0;
  voter.lockedUntil = null;
  await voter.save();
  await Session.deleteMany({ voter: voter._id });

  await createNotification({
    audience: 'voter',
    recipient: voter._id,
    title: 'Password updated',
    message: 'Your password has been reset successfully.',
    level: 'success',
  });

  return res.json({
    message: 'Password reset successful. Sign in with your new password.',
  });
});

router.get('/auth/me', requireAuth, async (req, res) => {
  res.json({
    voter: await toPublicVoterWithVotes(req.auth.voter),
  });
});

router.post('/auth/logout', requireAuth, async (req, res) => {
  await Session.deleteOne({ token: req.auth.token });
  await logSecurityEvent({
    actor: req.auth.voter,
    action: 'auth.logout',
    severity: 'info',
    details: {},
  });
  res.status(204).send();
});

router.get('/elections', async (_req, res) => {
  await synchronizeElectionStatuses();
  const elections = await Election.find().sort({ createdAt: -1 });

  res.json({
    elections: elections.map(toPublicElection),
  });
});

router.get('/elections/active', async (_req, res) => {
  const election = await getActiveElection();

  if (!election) {
    return res.status(404).json({ message: 'No active election found.' });
  }

  res.json({
    election: toPublicElection(election),
  });
});

router.post('/elections', requireAuth, requireAdmin, async (req, res) => {
  await synchronizeElectionStatuses();
  const parsed = createElectionSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid election payload.',
      issues: parsed.error.flatten(),
    });
  }

  if (parsed.data.endsAt <= parsed.data.startsAt) {
    return res.status(400).json({
      message: 'Election end time must be after the start time.',
    });
  }

  const election = await Election.create({
    ...parsed.data,
    status: 'draft',
  });

  await createNotification({
    audience: 'admins',
    title: 'New election created',
    message: `${election.name} is ready for candidate setup.`,
    level: 'info',
  });
  await logSecurityEvent({
    actor: req.auth.voter,
    action: 'election.created',
    severity: 'info',
    details: { electionId: election._id, name: election.name },
  });

  res.status(201).json({
    election: toPublicElection(election),
  });
});

router.post(
  '/elections/:electionId/activate',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    await synchronizeElectionStatuses();
    const election = await Election.findById(req.params.electionId);

    if (!election) {
      return res.status(404).json({ message: 'Election not found.' });
    }

    if (election.status === 'completed' || election.manuallyCompleted) {
      return res.status(409).json({
        message: 'Completed elections cannot be reactivated.',
      });
    }

    if (new Date(election.endsAt).getTime() <= Date.now()) {
      return res.status(409).json({
        message: 'Expired elections cannot be activated.',
      });
    }

    if (new Date(election.startsAt).getTime() > new Date(election.endsAt).getTime()) {
      return res.status(409).json({
        message: 'Election dates are invalid.',
      });
    }

    election.status = 'active';
    await election.save();

    await createNotification({
      audience: 'global',
      title: 'Election activated',
      message: `${election.name} is now the active election.`,
      level: 'success',
    });
    await logSecurityEvent({
      actor: req.auth.voter,
      action: 'election.activated',
      severity: 'info',
      details: { electionId: election._id, name: election.name },
    });

    res.json({
      election: toPublicElection(election),
    });
  }
);

router.post(
  '/elections/:electionId/complete',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    await synchronizeElectionStatuses();
    const election = await Election.findById(req.params.electionId);

    if (!election) {
      return res.status(404).json({ message: 'Election not found.' });
    }

    if (election.status !== 'active') {
      return res.status(409).json({
        message: 'Only active elections can be completed.',
      });
    }

    election.status = 'completed';
    election.manuallyCompleted = true;
    await election.save();

    await createNotification({
      audience: 'global',
      title: 'Election completed',
      message: `${election.name} is now completed and results are available.`,
      level: 'success',
    });
    await logSecurityEvent({
      actor: req.auth.voter,
      action: 'election.completed',
      severity: 'info',
      details: { electionId: election._id, name: election.name },
    });

    res.json({
      election: toPublicElection(election),
    });
  }
);

router.get('/candidates', async (req, res) => {
  const activeElection = await getActiveElection();
  const electionId = getElectionIdFromRequest(req, activeElection?._id);

  res.json({
    candidates: await listCandidatesWithVotes(electionId),
  });
});

router.post('/candidates', requireAuth, requireAdmin, async (req, res) => {
  const parsed = createCandidateSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid candidate payload.',
      issues: parsed.error.flatten(),
    });
  }

  const election = await Election.findById(parsed.data.electionId);

  if (!election) {
    return res.status(404).json({ message: 'Election not found.' });
  }

  const candidate = await Candidate.create({
    candidateNumber: parsed.data.candidateNumber,
    name: parsed.data.name,
    party: parsed.data.party,
    photoUrl: parsed.data.photoUrl,
    election: parsed.data.electionId,
  });
  await logSecurityEvent({
    actor: req.auth.voter,
    action: 'candidate.created',
    severity: 'info',
    details: { candidateId: candidate._id, electionId: election._id },
  });

  res.status(201).json({
    candidate: {
      id: candidate.candidateNumber,
      candidateNumber: candidate.candidateNumber,
      name: candidate.name,
      party: candidate.party,
      photoUrl: candidate.photoUrl,
      electionId: String(candidate.election),
    },
  });
});

router.post('/votes', requireAuth, async (req, res) => {
  try {
    await synchronizeElectionStatuses();
    const parsed = castVoteSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: 'Invalid vote payload.',
        issues: parsed.error.flatten(),
      });
    }

    const voter = await Voter.findById(req.auth.voter._id);

    if (!voter) {
      return res.status(404).json({ message: 'Voter not found.' });
    }

    if (voter.role === 'admin') {
      return res.status(403).json({ message: 'Admin accounts cannot cast votes.' });
    }

    if (!hasFullyVerifiedContacts(voter)) {
      return res.status(403).json({
        message: 'Please verify both your email and phone before casting a vote.',
      });
    }

    const election = await Election.findById(parsed.data.electionId);

    if (!election) {
      return res.status(404).json({ message: 'Election not found.' });
    }

    if (election.status !== 'active') {
      return res.status(409).json({
        message: 'Selected election is not active.',
      });
    }

    if (new Date(election.startsAt).getTime() > Date.now()) {
      return res.status(409).json({ message: 'The selected election has not started yet.' });
    }

    if (new Date(election.endsAt).getTime() < Date.now()) {
      return res.status(409).json({ message: 'The selected election has ended.' });
    }

    const hasAlreadyVoted = await Vote.exists({
      voter: voter._id,
      election: election._id,
    });

    if (hasAlreadyVoted) {
      return res.status(409).json({ message: 'This voter has already cast a vote.' });
    }

    const candidate = await findCandidateById(parsed.data.candidateId, election._id);

    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found.' });
    }

    const chainReceipt = await recordVoteOnChain({
      voterId: voter.voterId,
      candidateNumber: candidate.candidateNumber,
      electionId: election._id,
    });

    const verificationCode = crypto.randomBytes(12).toString('hex');

    await Vote.create({
      voter: voter._id,
      voterId: voter.voterId,
      voterHash: chainReceipt.voterHash,
      candidate: candidate._id,
      candidateNumber: candidate.candidateNumber,
      election: election._id,
      transactionHash: chainReceipt.transactionHash,
      blockNumber: chainReceipt.blockNumber,
      chainRecordIndex: chainReceipt.chainRecordIndex,
      contractAddress: chainReceipt.contractAddress,
      verificationCode,
    });

    voter.hasVoted = true;
    await voter.save();
    await createNotification({
      recipient: voter._id,
      audience: 'voter',
      title: 'Vote recorded successfully',
      message: `Your receipt code is ${verificationCode}. Keep it safe for anonymous verification.`,
      level: 'success',
    });
    await logSecurityEvent({
      actor: voter,
      action: 'vote.cast',
      severity: 'info',
      details: {
        electionId: election._id,
        candidateNumber: candidate.candidateNumber,
        verificationCode,
      },
    });

    return res.status(201).json({
      message: 'Vote cast successfully.',
      voter: await toPublicVoterWithVotes(voter),
      verificationCode,
      election: toPublicElection(election),
      block: {
        blockIndex: chainReceipt.chainRecordIndex + 1,
        blockHash: chainReceipt.transactionHash,
        blockNumber: chainReceipt.blockNumber,
        contractAddress: chainReceipt.contractAddress,
      },
    });
  } catch (error) {
    const chainDuplicate =
      error?.message?.includes('Vote already exists on Ganache') ||
      error?.message?.includes('Vote already recorded');

    if (chainDuplicate) {
      const voter = await Voter.findById(req.auth.voter._id);
      const election = await Election.findById(req.body.electionId);
      const existingVote = voter && election
        ? await Vote.findOne({ voter: voter._id, election: election._id })
        : null;

      if (voter && election && !existingVote) {
        const chainVote = await findVoteRecordOnChain({
          voterId: voter.voterId,
          electionId: election._id,
        });

        if (chainVote) {
          const candidate = await findCandidateById(
            String(chainVote.candidateNumber),
            election._id
          );

          if (candidate) {
            const verificationCode = crypto.randomBytes(12).toString('hex');

            await Vote.create({
              voter: voter._id,
              voterId: voter.voterId,
              voterHash: chainVote.voterHash,
              candidate: candidate._id,
              candidateNumber: candidate.candidateNumber,
              election: election._id,
              transactionHash: chainVote.transactionHash,
              blockNumber: chainVote.blockNumber,
              chainRecordIndex: chainVote.chainRecordIndex,
              contractAddress: chainVote.contractAddress,
              verificationCode,
            });

            voter.hasVoted = true;
            await voter.save();

            return res.status(201).json({
              message: 'Vote already existed on-chain and was synced successfully.',
              voter: await toPublicVoterWithVotes(voter),
              verificationCode,
              election: toPublicElection(election),
              block: {
                blockIndex: chainVote.chainRecordIndex + 1,
                blockHash: chainVote.transactionHash,
                blockNumber: chainVote.blockNumber,
                contractAddress: chainVote.contractAddress,
              },
            });
          }
        }
      }

      return res.status(409).json({
        message: 'A vote is already recorded for this election.',
      });
    }

    console.error('Vote casting failed:', error);
    return res.status(500).json({
      message: error?.message || 'Unable to cast vote.',
    });
  }
});

router.get('/votes/verify/:verificationCode', async (req, res) => {
  const vote = await Vote.findOne({
    verificationCode: req.params.verificationCode,
  }).populate('candidate election');

  if (!vote) {
    return res.status(404).json({ message: 'Verification code not found.' });
  }

  const chainRecord = await getVoteRecordFromChain(vote.chainRecordIndex);
  const chainMatches =
    chainRecord.voterHash === vote.voterHash &&
    chainRecord.candidateNumber === vote.candidateNumber;

  return res.json({
    vote: {
      verificationCode: vote.verificationCode,
      candidateNumber: vote.candidateNumber,
      candidateName: vote.candidate?.name || 'Unknown candidate',
      party: vote.candidate?.party || 'Unknown party',
      transactionHash: vote.transactionHash,
      blockNumber: vote.blockNumber,
      chainRecordIndex: vote.chainRecordIndex,
      contractAddress: vote.contractAddress,
      voterHash: vote.voterHash,
      castAt: vote.createdAt,
      election: vote.election ? toPublicElection(vote.election) : null,
      blockchain: {
        isRecordedOnChain: true,
        chainMatchesDatabase: chainMatches,
        contractAddress: chainRecord.contractAddress,
        voterHash: chainRecord.voterHash,
        candidateNumber: chainRecord.candidateNumber,
        chainRecordIndex: chainRecord.chainRecordIndex,
        timestamp: chainRecord.timestamp,
      },
    },
  });
});

router.get('/results', async (req, res) => {
  await synchronizeElectionStatuses();
  const activeElections = await getActiveElections();
  const requestedElectionId = getElectionIdFromRequest(req, null);
  const requestedElection = requestedElectionId
    ? await Election.findById(requestedElectionId)
    : null;
  const selectedElection =
    requestedElection || activeElections[0] || null;
  const electionId = selectedElection?._id || null;

  const [summary, blockchain, blockchainResults] = await Promise.all([
    getResultsSummary(electionId),
    getBlockchainState(),
    electionId ? getBlockchainResultsForElection(electionId) : Promise.resolve(null),
  ]);

  const candidates = summary.candidates.map((candidate) => ({
    ...candidate,
    votes:
      blockchainResults?.candidateVotes.get(candidate.candidateNumber) ||
      candidate.votes,
  }));

  const totalVotes = candidates.reduce(
    (sum, candidate) => sum + candidate.votes,
    0
  );

  res.json({
    candidates,
    totalVotes,
    blockchain: {
      ...blockchain,
      electionId: electionId ? String(electionId) : null,
      blockchainResults: blockchainResults
        ? {
            totalVotes: blockchainResults.totalVotes,
            candidateVotes: Object.fromEntries(blockchainResults.candidateVotes),
            records: blockchainResults.records,
          }
        : null,
    },
    activeElections: activeElections.map(toPublicElection),
    activeElection: selectedElection ? toPublicElection(selectedElection) : null,
  });
});

router.get('/blockchain', async (_req, res) => {
  res.json(await getBlockchainState());
});

router.get('/notifications', requireAuth, async (req, res) => {
  const notifications = await Notification.find({
    $or: [
      { audience: 'global' },
      { audience: 'voter', recipient: req.auth.voter._id },
      ...(req.auth.voter.role === 'admin' ? [{ audience: 'admins' }] : []),
    ],
  }).sort({ createdAt: -1 });

  res.json({
    notifications: notifications.map((notification) =>
      toPublicNotification(notification, req.auth.voter._id)
    ),
  });
});

router.post('/notifications/:notificationId/read', requireAuth, async (req, res) => {
  const notification = await Notification.findById(req.params.notificationId);

  if (!notification) {
    return res.status(404).json({ message: 'Notification not found.' });
  }

  if (
    !notification.readBy.some(
      (entry) => String(entry) === String(req.auth.voter._id)
    )
  ) {
    notification.readBy.push(req.auth.voter._id);
    await notification.save();
  }

  res.json({
    notification: toPublicNotification(notification, req.auth.voter._id),
  });
});

router.get('/admin/dashboard', requireAuth, requireAdmin, async (_req, res) => {
  await synchronizeElectionStatuses();
  const [
    elections,
    totalVoters,
    totalVotes,
    recentAuditLogs,
    contractOwner,
    pendingRegistrations,
  ] = await Promise.all([
    Election.find().sort({ createdAt: -1 }),
    Voter.countDocuments({ role: 'voter' }),
    Vote.countDocuments(),
    AuditLog.find().sort({ createdAt: -1 }).limit(12),
    getContractOwner(),
    Voter.find({ registrationStatus: 'pending', role: 'voter' })
      .sort({ createdAt: -1 })
      .select(
        'voterId name email phone address dateOfBirth identityNumber registrationStatus createdAt'
      ),
  ]);

  res.json({
    elections: elections.map(toPublicElection),
    metrics: {
      totalVoters,
      totalVotes,
      contractOwner,
    },
    refreshedAt: new Date().toISOString(),
    pendingRegistrations: pendingRegistrations.map((voter) => ({
      id: String(voter._id),
      voterId: voter.voterId,
      name: voter.name,
      email: voter.email || '',
      phone: voter.phone || '',
      address: voter.address || '',
      dateOfBirth: voter.dateOfBirth || null,
      identityNumber: voter.identityNumber || '',
      registrationStatus: voter.registrationStatus,
      createdAt: voter.createdAt,
    })),
    auditLogs: recentAuditLogs.map((entry) => ({
      id: String(entry._id),
      action: entry.action,
      severity: entry.severity,
      actorVoterId: entry.actorVoterId,
      details: entry.details,
      createdAt: entry.createdAt,
    })),
  });
});

router.post(
  '/admin/registrations/:voterId/review',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const parsed = reviewRegistrationSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: 'Invalid registration review payload.',
        issues: parsed.error.flatten(),
      });
    }

    const voter = await Voter.findOne({
      voterId: req.params.voterId,
      role: 'voter',
    });

    if (!voter) {
      return res.status(404).json({ message: 'Registration not found.' });
    }

    voter.registrationStatus = parsed.data.status;
    voter.rejectionReason =
      parsed.data.status === 'rejected' ? parsed.data.rejectionReason.trim() : '';

    if (parsed.data.status === 'rejected' && !voter.rejectionReason) {
      return res.status(400).json({
        message: 'Rejection reason is required.',
      });
    }

    await voter.save();

    await createNotification({
      audience: 'voter',
      recipient: voter._id,
      title:
        parsed.data.status === 'approved'
          ? 'Registration approved'
          : 'Registration rejected',
      message:
        parsed.data.status === 'approved'
          ? 'Your voter registration has been approved. You can now sign in.'
          : voter.rejectionReason,
      level: parsed.data.status === 'approved' ? 'success' : 'warning',
    });
    await logSecurityEvent({
      actor: req.auth.voter,
      action: `registration.${parsed.data.status}`,
      severity: 'info',
      details: {
        reviewedVoterId: voter.voterId,
        rejectionReason: voter.rejectionReason,
      },
    });

    return res.json({
      message:
        parsed.data.status === 'approved'
          ? 'Registration approved successfully.'
          : 'Registration rejected successfully.',
      voter: toPublicVoter(voter),
    });
  }
);

router.get('/admin/registrations/:voterId/review', requireAuth, requireAdmin, async (req, res) => {
  return res.status(405).json({
    message: 'Use POST to review voter registrations.',
  });
});

router.get('/admin/security', requireAuth, requireAdmin, async (_req, res) => {
  const [lockedAccounts, suspiciousEvents] = await Promise.all([
    Voter.find({
      lockedUntil: { $gt: new Date() },
    }).select('voterId name lockedUntil failedLoginCount'),
    AuditLog.find({
      severity: { $in: ['warning', 'critical'] },
    })
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  res.json({
    lockedAccounts: lockedAccounts.map((voter) => ({
      voterId: voter.voterId,
      name: voter.name,
      lockedUntil: voter.lockedUntil,
      failedLoginCount: voter.failedLoginCount,
    })),
    suspiciousEvents: suspiciousEvents.map((event) => ({
      id: String(event._id),
      action: event.action,
      severity: event.severity,
      actorVoterId: event.actorVoterId,
      details: event.details,
      createdAt: event.createdAt,
    })),
  });
});

export default router;
