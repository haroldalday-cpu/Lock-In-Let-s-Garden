// Lazy close-out: instead of a midnight cron job (free hosting sleeps), every Today/History
// request first closes all days that ended since the last close-out.

import { and, asc, desc, gt, gte, isNull, lt, lte, min, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import { dayRecords, taskLogs, tasks } from '../db/schema.js';
import { addDays, dateRange, weekStart } from '../lib/dates.js';
import { computeDay, computeStreaks } from './scoring.js';

const INSERT_CHUNK = 500;

/** Where closing should start: the day after the last record, or the first task's start. */
async function firstUnclosedDay() {
  const [last] = await db
    .select({ date: dayRecords.date })
    .from(dayRecords)
    .orderBy(desc(dayRecords.date))
    .limit(1);
  if (last) return addDays(last.date, 1);

  const [{ first }] = await db.select({ first: min(tasks.activeFrom) }).from(tasks);
  return first ?? null;
}

/**
 * Scores and locks every day before `today` that doesn't have a day record yet.
 * Returns the number of days closed.
 */
export async function closeOutDays(today, settingsRow) {
  const start = await firstUnclosedDay();
  const end = addDays(today, -1);
  if (!start || start > end) return 0;

  const relevantTasks = await db
    .select()
    .from(tasks)
    .where(
      and(lte(tasks.activeFrom, end), or(isNull(tasks.archivedOn), gt(tasks.archivedOn, start))),
    );
  const logs = await db
    .select()
    .from(taskLogs)
    .where(and(gte(taskLogs.date, start), lte(taskLogs.date, end)));

  const logsByDate = new Map();
  for (const log of logs) {
    if (!logsByDate.has(log.date)) logsByDate.set(log.date, new Map());
    logsByDate.get(log.date).set(log.taskId, log);
  }

  // Grace days already used earlier in the first week (if close-out resumes mid-week).
  let week = weekStart(start);
  const earlier = await db
    .select({ status: dayRecords.status })
    .from(dayRecords)
    .where(and(gte(dayRecords.date, week), lt(dayRecords.date, start)));
  let graceUsed = earlier.filter((r) => r.status === 'grace').length;

  const rows = [];
  for (const date of dateRange(start, end)) {
    if (weekStart(date) !== week) {
      week = weekStart(date);
      graceUsed = 0;
    }
    const result = computeDay({
      date,
      tasks: relevantTasks,
      logsByTaskId: logsByDate.get(date) ?? new Map(),
      graceLeft: settingsRow.graceTokensPerWeek - graceUsed,
    });
    if (result.status === 'grace') graceUsed += 1;
    rows.push({ date, ...result });
  }

  // onConflictDoNothing: if two requests close out at the same moment, a day is still
  // only recorded once (the date is the primary key).
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    await db
      .insert(dayRecords)
      .values(rows.slice(i, i + INSERT_CHUNK))
      .onConflictDoNothing();
  }
  return rows.length;
}

/** Streaks over all closed days, plus today if it's already complete. */
export async function getStreaks(todayComplete) {
  const records = await db
    .select({ status: dayRecords.status })
    .from(dayRecords)
    .orderBy(asc(dayRecords.date));
  return computeStreaks(records, todayComplete);
}
