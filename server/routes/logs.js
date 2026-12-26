import { Router } from 'express';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { dayRecords, taskLogs, tasks } from '../db/schema.js';
import { HttpError, parseId } from '../lib/http.js';
import { isCompleted, isLoggable } from '../services/scoring.js';
import { getSettings, todayFor } from '../services/settings.js';

const router = Router();

const MAX_VALUE = 100_000;
const MAX_NOTE = 1000;

/**
 * PUT /api/logs/:taskId  { value, proofNote? }
 * Saves today's progress for a task. Only today can be written: the date comes from the
 * server, never the client, so past (closed) days can't be changed.
 */
router.put('/:taskId', async (req, res) => {
  const taskId = parseId(req.params.taskId, 'taskId');
  const { value, proofNote = null } = req.body ?? {};

  const settingsRow = await getSettings();
  const today = todayFor(settingsRow);

  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  if (!task) throw new HttpError(404, 'Task not found');
  if (!isLoggable(task, today)) throw new HttpError(403, 'This task is not scheduled for today');

  const [closed] = await db.select().from(dayRecords).where(eq(dayRecords.date, today));
  if (closed) throw new HttpError(403, 'Today has already been closed');

  const max = task.type === 'binary' ? 1 : MAX_VALUE;
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new HttpError(400, `value must be a whole number from 0 to ${max}`);
  }
  if (proofNote !== null && (typeof proofNote !== 'string' || proofNote.length > MAX_NOTE)) {
    throw new HttpError(400, `proofNote must be text up to ${MAX_NOTE} characters`);
  }
  const note = proofNote?.trim() || null;

  const [log] = await db
    .insert(taskLogs)
    .values({ taskId, date: today, value, proofNote: note })
    .onConflictDoUpdate({
      target: [taskLogs.taskId, taskLogs.date],
      set: { value, proofNote: note, loggedAt: sql`now()` },
    })
    .returning();

  res.json({ log, completed: isCompleted(task, log) });
});

export default router;
