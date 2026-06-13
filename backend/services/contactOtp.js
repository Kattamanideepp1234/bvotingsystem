import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import twilio from 'twilio';
import { config } from '../config.js';

let emailTransport;
let twilioClient;

function createOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function previewOtp(code) {
  return process.env.NODE_ENV === 'production' ? undefined : code;
}

function maskEmail(email) {
  if (!email) {
    return '';
  }

  const [localPart = '', domainPart = ''] = email.split('@');

  if (!domainPart) {
    return '***';
  }

  const prefix = localPart.slice(0, 2);
  return `${prefix}${localPart.length > 2 ? '***' : ''}@${domainPart}`;
}

function maskPhone(phone) {
  if (!phone) {
    return '';
  }

  const cleanValue = phone.replace(/\s+/g, '');
  return cleanValue.length <= 4
    ? '****'
    : `${'*'.repeat(Math.max(cleanValue.length - 4, 4))}${cleanValue.slice(-4)}`;
}

function getEmailTransport() {
  if (
    !config.smtpHost ||
    !config.smtpUser ||
    !config.smtpPass ||
    !config.smtpFrom
  ) {
    return null;
  }

  if (!emailTransport) {
    emailTransport = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass,
      },
    });
  }

  return emailTransport;
}

function getTwilioSmsClient() {
  if (
    !config.twilioAccountSid ||
    !config.twilioAuthToken ||
    !config.twilioFromNumber
  ) {
    return null;
  }

  if (!twilioClient) {
    twilioClient = twilio(config.twilioAccountSid, config.twilioAuthToken);
  }

  return twilioClient;
}

async function sendEmailOtp(voter, code) {
  const transport = getEmailTransport();

  if (!transport) {
    console.warn(
      `Email OTP for ${voter.email || voter.voterId} was not sent because SMTP is not configured.`
    );
    return false;
  }

  await transport.sendMail({
    from: config.smtpFrom,
    to: voter.email,
    subject: 'Your voting portal email OTP',
    text: `Your email verification code is ${code}. It expires in ${config.otpExpiryMinutes} minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5;">
        <h2>Email verification code</h2>
        <p>Your OTP is <strong>${code}</strong>.</p>
        <p>This code expires in ${config.otpExpiryMinutes} minutes.</p>
      </div>
    `,
  });

  return true;
}

async function sendSmsOtp(voter, code) {
  const client = getTwilioSmsClient();

  if (!client) {
    console.warn(
      `SMS OTP for ${voter.phone || voter.voterId} was not sent because Twilio is not configured.`
    );
    return false;
  }

  await client.messages.create({
    from: config.twilioFromNumber,
    to: voter.phone,
    body: `Your voting portal phone verification code is ${code}. It expires in ${config.otpExpiryMinutes} minutes.`,
  });

  return true;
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

export async function issueContactOtps(voter) {
  if (!voter) {
    throw new Error('Voter not found.');
  }

  if (!voter.email) {
    throw new Error('A valid email address is required for OTP verification.');
  }
  const emailCode = createOtp();
  const expiresAt = new Date(Date.now() + config.otpExpiryMinutes * 60 * 1000);

  voter.emailVerificationCode = emailCode;
  voter.emailVerificationExpiresAt = expiresAt;
  // Set contact verification fields from email-only flow
  voter.verificationMethod = 'email';
  voter.contactVerificationCode = emailCode;
  voter.contactVerificationExpiresAt = expiresAt;
  await voter.save();

  const emailSent = await sendEmailOtp(voter, emailCode);

  return {
    email: {
      targetPreview: maskEmail(voter.email),
      codePreview: previewOtp(emailCode),
      expiresAt,
      sent: emailSent,
    },
    phone: {
      targetPreview: maskPhone(voter.phone),
      codePreview: undefined,
      expiresAt: null,
      sent: false,
    },
  };
}

export async function confirmContactOtps(voter, { emailCode, phoneCode }) {
  if (!voter) {
    throw new Error('Voter not found.');
  }

  if (hasFullyVerifiedContacts(voter)) {
    return {
      alreadyVerified: true,
      emailVerifiedAt: voter.emailVerifiedAt || voter.contactVerifiedAt || new Date(),
      phoneVerifiedAt: voter.phoneVerifiedAt || voter.contactVerifiedAt || new Date(),
    };
  }
  const emailExpired =
    !voter.emailVerificationExpiresAt ||
    voter.emailVerificationExpiresAt.getTime() < Date.now();

  if (emailExpired) {
    throw new Error('Your verification code has expired. Request a new OTP.');
  }

  if (String(emailCode).trim() !== voter.emailVerificationCode) {
    throw new Error('Invalid email OTP.');
  }

  const verifiedAt = new Date();
  voter.emailVerifiedAt = verifiedAt;
  // mark contact as verified as well
  voter.contactVerifiedAt = verifiedAt;
  voter.emailVerificationCode = '';
  voter.emailVerificationExpiresAt = null;
  voter.contactVerificationCode = '';
  voter.contactVerificationExpiresAt = null;
  await voter.save();

  return {
    alreadyVerified: false,
    emailVerifiedAt: verifiedAt,
  };
}

export function buildVerificationPreview(voter, verification) {
  return {
    email: {
      targetPreview: verification.email.targetPreview,
      codePreview: verification.email.codePreview,
      expiresAt: verification.email.expiresAt,
      sent: verification.email.sent,
    },
    phone: {
      targetPreview: verification.phone.targetPreview,
      codePreview: verification.phone.codePreview,
      expiresAt: verification.phone.expiresAt,
      sent: verification.phone.sent,
    },
    isFullyVerified: hasFullyVerifiedContacts(voter),
  };
}
