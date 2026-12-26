import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dateRange,
  diffDays,
  isDateString,
  localDate,
  nextMonday,
  weekStart,
  weekday,
} from '../lib/dates.js';

test('isDateString accepts real dates only', () => {
  assert.equal(isDateString('2026-12-26'), true);
  assert.equal(isDateString('2024-02-29'), true);
  assert.equal(isDateString('2026-02-29'), false);
  assert.equal(isDateString('2026-13-01'), false);
  assert.equal(isDateString('2026-1-01'), false);
  assert.equal(isDateString(20261226), false);
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-12-26', 0), '2026-12-26');
});

test('diffDays and dateRange', () => {
  assert.equal(diffDays('2026-12-26', '2027-01-02'), 7);
  assert.equal(diffDays('2026-12-26', '2026-12-20'), -6);
  assert.deepEqual(dateRange('2026-12-30', '2027-01-01'), [
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
  ]);
  assert.deepEqual(dateRange('2026-12-02', '2026-12-01'), []);
});

test('weekday, weekStart (Monday) and nextMonday', () => {
  assert.equal(weekday('2026-12-26'), 6); // Saturday
  assert.equal(weekday('2026-12-27'), 0); // Sunday
  assert.equal(weekStart('2026-12-27'), '2026-12-21'); // Sunday belongs to the week before
  assert.equal(weekStart('2026-12-21'), '2026-12-21'); // Monday is its own week start
  assert.equal(nextMonday('2026-12-26'), '2026-12-28');
  assert.equal(nextMonday('2026-12-28'), '2027-01-04');
});

test('localDate uses Manila time, not UTC', () => {
  // 17:00 UTC on Dec 25 is 01:00 on Dec 26 in Manila (UTC+8).
  const now = new Date('2026-12-25T17:00:00Z');
  assert.equal(localDate(now, 'Asia/Manila'), '2026-12-26');
  assert.equal(localDate(now, 'UTC'), '2026-12-25');
});

test('localDate applies the day deadline', () => {
  const now = new Date('2026-12-25T17:00:00Z'); // 01:00 Dec 26 in Manila
  assert.equal(localDate(now, 'Asia/Manila', '02:00:00'), '2026-12-25');
  assert.equal(localDate(now, 'Asia/Manila', '00:30'), '2026-12-26');
});
