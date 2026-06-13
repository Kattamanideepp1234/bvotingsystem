import crypto from 'node:crypto';

export function generateOneTimeCode(length = 6) {
  let code = '';

  while (code.length < length) {
    code += crypto.randomInt(0, 10).toString();
  }

  return code.slice(0, length);
}

export function getExpiryDate(minutes = 15, now = new Date()) {
  return new Date(now.getTime() + minutes * 60 * 1000);
}

export function isExpired(expiresAt, now = new Date()) {
  if (!expiresAt) {
    return true;
  }

  return new Date(expiresAt).getTime() <= now.getTime();
}

export function createOneTimeToken({ length = 6, minutes = 15, now = new Date() } = {}) {
  return {
    code: generateOneTimeCode(length),
    expiresAt: getExpiryDate(minutes, now),
  };
}
