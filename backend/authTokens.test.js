import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOneTimeToken,
  generateOneTimeCode,
  getExpiryDate,
  isExpired,
} from './authTokens.js';

test('generateOneTimeCode returns numeric code of requested length', () => {
  const code = generateOneTimeCode(6);

  assert.equal(code.length, 6);
  assert.match(code, /^\d{6}$/);
});

test('getExpiryDate returns a future date', () => {
  const now = new Date('2026-05-04T10:00:00.000Z');
  const expiresAt = getExpiryDate(15, now);

  assert.equal(expiresAt.toISOString(), '2026-05-04T10:15:00.000Z');
});

test('createOneTimeToken returns both code and expiry', () => {
  const token = createOneTimeToken({
    length: 8,
    minutes: 20,
    now: new Date('2026-05-04T10:00:00.000Z'),
  });

  assert.match(token.code, /^\d{8}$/);
  assert.equal(token.expiresAt.toISOString(), '2026-05-04T10:20:00.000Z');
});

test('isExpired handles missing and valid expiry values', () => {
  const now = new Date('2026-05-04T10:00:00.000Z');

  assert.equal(isExpired(null, now), true);
  assert.equal(isExpired(new Date('2026-05-04T09:59:59.000Z'), now), true);
  assert.equal(isExpired(new Date('2026-05-04T10:00:01.000Z'), now), false);
});
