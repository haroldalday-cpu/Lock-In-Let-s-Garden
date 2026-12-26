import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { settings } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { getSettings, todayFor } from '../services/settings.js';

const router = Router();

// The deadline can be pushed into the early morning (for night owls), but not later:
// otherwise "today" could be stretched to cover the next day.
const DEADLINE_RE = /^0[0-5]:[0-5]\d$/;

router.get('/', async (req, res) => {
  const row = await getSettings();
  res.json({ ...row, today: todayFor(row) });
});

router.patch('/', async (req, res) => {
  const { graceTokensPerWeek, dayDeadline } = req.body ?? {};
  const changes = {};

  if (graceTokensPerWeek !== undefined) {
    if (!Number.isInteger(graceTokensPerWeek) || graceTokensPerWeek < 0 || graceTokensPerWeek > 7) {
      throw new HttpError(400, 'graceTokensPerWeek must be a whole number from 0 to 7');
    }
    changes.graceTokensPerWeek = graceTokensPerWeek;
  }
  if (dayDeadline !== undefined) {
    if (typeof dayDeadline !== 'string' || !DEADLINE_RE.test(dayDeadline)) {
      throw new HttpError(400, 'dayDeadline must be a time from 00:00 to 05:59 (HH:MM)');
    }
    changes.dayDeadline = dayDeadline;
  }
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'Nothing to update');

  const [row] = await db.update(settings).set(changes).where(eq(settings.id, 1)).returning();
  res.json({ ...row, today: todayFor(row) });
});

export default router;
