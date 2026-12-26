import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDay,
  computeStreaks,
  isActive,
  isCompleted,
  isDue,
  isLoggable,
} from '../services/scoring.js';

function task(overrides = {}) {
  return {
    id: 1,
    type: 'binary',
    targetValue: null,
    frequency: 'daily',
    weekdays: null,
    timesPerWeek: null,
    isRequired: true,
    requiresNote: false,
    activeFrom: '2026-12-01',
    archivedOn: null,
    ...overrides,
  };
}

test('isActive respects active_from and the archive cut-off', () => {
  const t = task({ activeFrom: '2026-12-21', archivedOn: '2026-12-28' });
  assert.equal(isActive(t, '2026-12-20'), false);
  assert.equal(isActive(t, '2026-12-21'), true);
  assert.equal(isActive(t, '2026-12-27'), true);
  assert.equal(isActive(t, '2026-12-28'), false); // archived_on is the first day it stops
});

test('isDue for daily, weekdays and times_per_week', () => {
  assert.equal(isDue(task(), '2026-12-26'), true);
  const mwf = task({ frequency: 'weekdays', weekdays: [1, 3, 5] });
  assert.equal(isDue(mwf, '2026-12-28'), true); // Monday
  assert.equal(isDue(mwf, '2026-12-27'), false); // Sunday
  const weekly = task({ frequency: 'times_per_week', timesPerWeek: 3 });
  assert.equal(isDue(weekly, '2026-12-26'), false);
  assert.equal(isLoggable(weekly, '2026-12-26'), true);
  assert.equal(isLoggable(mwf, '2026-12-27'), false);
});

test('isCompleted per type, with proof notes', () => {
  assert.equal(isCompleted(task(), null), false);
  assert.equal(isCompleted(task(), { value: 1 }), true);
  assert.equal(isCompleted(task(), { value: 0 }), false);
  const reading = task({ type: 'quantity', targetValue: 20 });
  assert.equal(isCompleted(reading, { value: 19 }), false);
  assert.equal(isCompleted(reading, { value: 20 }), true);
  const noted = task({ requiresNote: true });
  assert.equal(isCompleted(noted, { value: 1, proofNote: '  ' }), false);
  assert.equal(isCompleted(noted, { value: 1, proofNote: 'ran 5k' }), true);
});

test('computeDay scores required due tasks only', () => {
  const tasks = [
    task({ id: 1 }),
    task({ id: 2, type: 'quantity', targetValue: 10 }),
    task({ id: 3, isRequired: false }),
    task({ id: 4, frequency: 'times_per_week', timesPerWeek: 2 }),
  ];
  const day = '2026-12-26';
  const all = new Map([
    [1, { value: 1 }],
    [2, { value: 10 }],
  ]);
  assert.deepEqual(computeDay({ date: day, tasks, logsByTaskId: all, graceLeft: 0 }), {
    score: 100,
    status: 'complete',
  });

  const half = new Map([[1, { value: 1 }]]);
  assert.deepEqual(computeDay({ date: day, tasks, logsByTaskId: half, graceLeft: 0 }), {
    score: 50,
    status: 'failed',
  });
  assert.deepEqual(computeDay({ date: day, tasks, logsByTaskId: half, graceLeft: 1 }), {
    score: 50,
    status: 'grace',
  });
});

test('computeDay: a day with nothing required due is a rest day', () => {
  const tasks = [task({ isRequired: false }), task({ id: 2, activeFrom: '2027-01-01' })];
  assert.deepEqual(
    computeDay({ date: '2026-12-26', tasks, logsByTaskId: new Map(), graceLeft: 1 }),
    { score: 100, status: 'rest' },
  );
});

test('computeStreaks: grace counts, rest is skipped, failed breaks', () => {
  const s = (...statuses) => statuses.map((status) => ({ status }));
  assert.deepEqual(computeStreaks([]), { current: 0, best: 0 });
  assert.deepEqual(computeStreaks(s('complete', 'rest', 'grace', 'complete')), {
    current: 3,
    best: 3,
  });
  assert.deepEqual(computeStreaks(s('complete', 'complete', 'failed', 'complete')), {
    current: 1,
    best: 2,
  });
  assert.deepEqual(computeStreaks(s('complete', 'failed'), true), { current: 1, best: 1 });
  assert.deepEqual(computeStreaks(s('complete', 'complete'), true), { current: 3, best: 3 });
});
