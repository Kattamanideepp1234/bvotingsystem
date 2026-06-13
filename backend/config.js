import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

function getGanachePrivateKeySource() {
  const envKey = process.env.GANACHE_PRIVATE_KEY || '';
  const envPath = path.join(process.cwd(), '.env');

  if (!envKey) {
    return 'fallback default';
  }

  if (fs.existsSync(envPath)) {
    const envFile = fs.readFileSync(envPath, 'utf8');
    const match = envFile.match(/^\s*GANACHE_PRIVATE_KEY\s*=\s*(.+)\s*$/m);
    const fileKey = match?.[1]?.trim().replace(/^['"]|['"]$/g, '');

    if (fileKey && fileKey === envKey) {
      return 'backend/.env';
    }
  }

  return 'environment';
}

export const config = {
  port: Number(process.env.PORT || 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mini_project',
  ganacheRpcUrl: process.env.GANACHE_RPC_URL || 'http://127.0.0.1:7545',
  ganachePrivateKey:
    process.env.GANACHE_PRIVATE_KEY ||
    '0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce036f5c2d3b2f1c7f3b7f2',
  ganachePrivateKeySource: getGanachePrivateKeySource(),
  ganachePrivateKeyTail: (process.env.GANACHE_PRIVATE_KEY || '0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce036f5c2d3b2f1c7f3b7f2').slice(-4),
  maxLoginAttempts: Number(process.env.MAX_LOGIN_ATTEMPTS || 5),
  loginLockMinutes: Number(process.env.LOGIN_LOCK_MINUTES || 15),
  otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 10),
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || '',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',
  deploymentPath: path.join(
    process.cwd(),
    'deployments',
    'ganache-voting-ledger.json'
  ),
};
