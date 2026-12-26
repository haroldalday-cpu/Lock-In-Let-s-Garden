// The rules for "is this task due / done" and "how did this day go".
// Pure functions with no database access, so they're easy to test (see test/scoring.test.js).

import { weekday } from '../lib/dates.js';

/** The task counts on this date (it started, and hasn't been archived yet). */
export function isActive(task, date) {
  return task.activeFrom <= date && (task.archivedOn === null || date < task.archivedOn);
}

/**
 * The task is expected on this specific date. `times_per_week` tasks are never "due" on a
 * particular day: they're tracked per week instead.
 */
export function isDue(task, date) {
  if (!isActive(task, date)) return false;
  if (task.frequency === 'daily') return true;
  if (task.frequency === 'weekdays') return (task.weekdays ?? []).includes(weekday(date));
  return false;
}

/** Can the task be logged on this date? Weekly-quota tasks can be logged any active day. */
export function isLoggable(task, date) {
  return task.frequency === 'times_per_week' ? isActive(task, date) : isDue(task, date);
}

export function isCompleted(task, log) {
  if (!log) return false;
  if (task.requiresNote && !log.proofNote?.trim()) return false;
  if (task.type === 'binary') return log.value >= 1;
  return log.value >= task.targetValue;
}

/**
 * Scores one day.
 * @param tasks all tasks (filtered here to required tasks due on `date`)
 * @param logsByTaskId Map of taskId → log for that date
 * @param graceLeft grace tokens still available in that date's week
 */
export function computeDay({ date, tasks, logsByTaskId, graceLeft }) {
  const required = tasks.filter((t) => t.isRequired && isDue(t, date));
  if (required.length === 0) return { score: 100, status: 'rest' };

  const done = required.filter((t) => isCompleted(t, logsByTaskId.get(t.id))).length;
  const score = Math.round((done / required.length) * 100);

  if (done === required.length) return { score, status: 'complete' };
  return { score, status: graceLeft > 0 ? 'grace' : 'failed' };
}

/**
 * Current and best streak from closed days (sorted oldest → newest, no gaps).
 * complete/grace days count, rest days are skipped, a failed day breaks the run.
 * `todayComplete` adds today once all of today's required tasks are done.
 */
export function computeStreaks(records, todayComplete = false) {
  let best = 0;
  let run = 0;
  for (const record of records) {
    if (record.status === 'failed') run = 0;
    else if (record.status !== 'rest') run += 1;
    best = Math.max(best, run);
  }
  const current = run + (todayComplete ? 1 : 0);
  return { current, best: Math.max(best, current) };
}
