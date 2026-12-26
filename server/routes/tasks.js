import { Router } from 'express';
import { and, asc, count, eq, gt, isNull, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import { taskLogs, tasks } from '../db/schema.js';
import { nextMonday } from '../lib/dates.js';
import { HttpError, parseId, pgCode, PG_FOREIGN_KEY_VIOLATION } from '../lib/http.js';
import { getSettings, todayFor } from '../services/settings.js';

const router = Router();

const TYPES = ['binary', 'quantity', 'duration'];
const FREQUENCIES = ['daily', 'weekdays', 'times_per_week'];
const MAX_TARGET = 100_000;

/** Fields a client may set. Everything else (id, dates) is controlled by the server. */
const EDITABLE = [
  'categoryId',
  'title',
  'type',
  'targetValue',
  'unit',
  'frequency',
  'weekdays',
  'timesPerWeek',
  'isRequired',
  'requiresNote',
];

function pickEditable(source) {
  const out = {};
  for (const key of EDITABLE) if (source[key] !== undefined) out[key] = source[key];
  return out;
}

function isPositiveInt(value, max) {
  return Number.isInteger(value) && value >= 1 && value <= max;
}

/**
 * Validates a complete task and returns it normalized: fields that don't apply to the
 * type/frequency are set to null, so the database never holds contradictory values.
 */
function normalizeTask(input) {
  const t = { ...input };

  if (!Number.isInteger(t.categoryId)) throw new HttpError(400, 'categoryId is required');
  if (typeof t.title !== 'string' || !t.title.trim() || t.title.trim().length > 100) {
    throw new HttpError(400, 'title must be 1–100 characters');
  }
  t.title = t.title.trim();

  if (!TYPES.includes(t.type)) throw new HttpError(400, `type must be one of: ${TYPES.join(', ')}`);
  if (t.type === 'binary') {
    t.targetValue = null;
    t.unit = null;
  } else {
    if (!isPositiveInt(t.targetValue, MAX_TARGET)) {
      throw new HttpError(400, `targetValue must be a whole number from 1 to ${MAX_TARGET}`);
    }
    if (t.type === 'duration') {
      t.unit = 'min'; // durations are always stored in minutes
    } else if (typeof t.unit !== 'string' || !t.unit.trim() || t.unit.trim().length > 20) {
      throw new HttpError(400, 'unit must be 1–20 characters (e.g. "pages")');
    } else {
      t.unit = t.unit.trim();
    }
  }

  if (!FREQUENCIES.includes(t.frequency)) {
    throw new HttpError(400, `frequency must be one of: ${FREQUENCIES.join(', ')}`);
  }
  if (t.frequency === 'weekdays') {
    const days = t.weekdays;
    if (
      !Array.isArray(days) ||
      days.length === 0 ||
      !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    ) {
      throw new HttpError(400, 'weekdays must be a non-empty list of days (0 = Sun … 6 = Sat)');
    }
    t.weekdays = [...new Set(days)].sort((a, b) => a - b);
  } else {
    t.weekdays = null;
  }
  if (t.frequency === 'times_per_week') {
    if (!isPositiveInt(t.timesPerWeek, 7)) {
      throw new HttpError(400, 'timesPerWeek must be a whole number from 1 to 7');
    }
  } else {
    t.timesPerWeek = null;
  }

  t.isRequired = t.isRequired ?? true;
  t.requiresNote = t.requiresNote ?? false;
  if (typeof t.isRequired !== 'boolean' || typeof t.requiresNote !== 'boolean') {
    throw new HttpError(400, 'isRequired and requiresNote must be true or false');
  }
  return t;
}

function badCategory(err) {
  if (pgCode(err) === PG_FOREIGN_KEY_VIOLATION) {
    return new HttpError(400, 'That category does not exist');
  }
  return err;
}

/** 'upcoming' (starts later), 'ending' (archived from a future date), 'archived' or 'active'. */
function withStatus(task, today) {
  let status = 'active';
  if (task.activeFrom > today) status = 'upcoming';
  else if (task.archivedOn !== null) status = task.archivedOn <= today ? 'archived' : 'ending';
  return { ...task, status };
}

async function findTask(id) {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
  if (!task) throw new HttpError(404, 'Task not found');
  return task;
}

async function hasLogs(taskId) {
  const [{ total }] = await db
    .select({ total: count() })
    .from(taskLogs)
    .where(eq(taskLogs.taskId, taskId));
  return total > 0;
}

// GET /api/tasks           → active, upcoming and ending tasks
// GET /api/tasks?all=true  → also archived ones
router.get('/', async (req, res) => {
  const today = todayFor(await getSettings());
  const query = db.select().from(tasks).orderBy(asc(tasks.categoryId), asc(tasks.id));
  const rows =
    req.query.all === 'true'
      ? await query
      : await query.where(or(isNull(tasks.archivedOn), gt(tasks.archivedOn, today)));
  res.json({
    today,
    effectiveFrom: nextMonday(today),
    tasks: rows.map((t) => withStatus(t, today)),
  });
});

router.get('/:id', async (req, res) => {
  const today = todayFor(await getSettings());
  res.json(withStatus(await findTask(parseId(req.params.id)), today));
});

// New tasks count from today. Adding a task only adds work, so there's nothing to cheat.
router.post('/', async (req, res) => {
  const today = todayFor(await getSettings());
  const values = normalizeTask(pickEditable(req.body ?? {}));
  try {
    const [created] = await db
      .insert(tasks)
      .values({ ...values, activeFrom: today })
      .returning();
    res.status(201).json(withStatus(created, today));
  } catch (err) {
    throw badCategory(err);
  }
});

/**
 * Edits apply from next Monday, so you can't make today's or this week's tasks easier.
 * - Task hasn't started yet → edited in place.
 * - Only the title changed → edited in place (renaming can't make anything easier).
 * - Otherwise → the current task is archived from next Monday, and a copy with the changes
 *   starts next Monday. Its logs and history stay attached to the old version.
 */
router.patch('/:id', async (req, res) => {
  const today = todayFor(await getSettings());
  const existing = await findTask(parseId(req.params.id));
  const changes = pickEditable(req.body ?? {});
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'No editable fields provided');

  if (existing.archivedOn !== null) {
    throw new HttpError(
      409,
      existing.archivedOn <= today
        ? 'This task is archived'
        : 'This task is already being replaced or removed next week; edit the upcoming version instead',
    );
  }

  const merged = normalizeTask({ ...pickEditable(existing), ...changes });
  // Compare after normalizing, so a form that re-sends unchanged fields still counts as a rename.
  const onlyTitle = EDITABLE.filter((key) => key !== 'title').every(
    (key) => JSON.stringify(merged[key] ?? null) === JSON.stringify(existing[key] ?? null),
  );

  try {
    if (existing.activeFrom > today || onlyTitle) {
      const [updated] = await db
        .update(tasks)
        .set(merged)
        .where(eq(tasks.id, existing.id))
        .returning();
      return res.json({ task: withStatus(updated, today), effectiveFrom: null });
    }

    const effectiveFrom = nextMonday(today);
    const replacement = await db.transaction(async (tx) => {
      await tx.update(tasks).set({ archivedOn: effectiveFrom }).where(eq(tasks.id, existing.id));
      const [created] = await tx
        .insert(tasks)
        .values({ ...merged, activeFrom: effectiveFrom })
        .returning();
      return created;
    });
    res.json({ task: withStatus(replacement, today), replacedTaskId: existing.id, effectiveFrom });
  } catch (err) {
    throw badCategory(err);
  }
});

/**
 * Removing a task also waits until next Monday. A task that has never been logged and
 * started today or later is deleted outright (e.g. one created by mistake).
 */
router.delete('/:id', async (req, res) => {
  const today = todayFor(await getSettings());
  const existing = await findTask(parseId(req.params.id));

  if (existing.activeFrom >= today && !(await hasLogs(existing.id))) {
    await db.delete(tasks).where(eq(tasks.id, existing.id));
    return res.json({ deleted: true, archivedOn: null });
  }
  if (existing.archivedOn !== null) {
    throw new HttpError(409, 'This task is already archived or scheduled to end');
  }

  const archivedOn = nextMonday(today);
  await db
    .update(tasks)
    .set({ archivedOn })
    .where(and(eq(tasks.id, existing.id), isNull(tasks.archivedOn)));
  res.json({ deleted: false, archivedOn });
});

export default router;
