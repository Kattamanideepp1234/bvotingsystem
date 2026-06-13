import test from 'node:test';
import assert from 'node:assert/strict';
import { getElectionLifecycleStatus } from './electionLifecycle.js';

test('election remains draft before start time', () => {
  const status = getElectionLifecycleStatus(
    {
      startsAt: '2026-06-01T00:00:00.000Z',
      endsAt: '2026-06-10T00:00:00.000Z',
    },
    new Date('2026-05-04T00:00:00.000Z')
  );

  assert.equal(status, 'draft');
});

test('election becomes active between start and end', () => {
  const status = getElectionLifecycleStatus(
    {
      status: 'active',
      startsAt: '2026-05-01T00:00:00.000Z',
      endsAt: '2026-06-01T00:00:00.000Z',
    },
    new Date('2026-05-04T00:00:00.000Z')
  );

  assert.equal(status, 'active');
});

test('election becomes completed when end date passes', () => {
  const status = getElectionLifecycleStatus(
    {
      startsAt: '2026-04-01T00:00:00.000Z',
      endsAt: '2026-05-01T00:00:00.000Z',
    },
    new Date('2026-05-04T00:00:00.000Z')
  );

  assert.equal(status, 'completed');
});
