import { Router } from 'express';
import { and, asc, gte, lte } from 'drizzle-orm';
import { db } from '../db/index.js';
import { dayRecords } from '../db/schema.js';
import { addDays, diffDays, isDateString } from '../lib/dates.js';
import { HttpError } from '../lib/http.js';
import { closeOutDays, getStreaks } from '../services/closeOut.js';
import { getSettings, todayFor } from '../services/settings.js';

const router = Router();

const DEFAULT_DAYS = 91; // 13 weeks
const MAX_DAYS = 400;

/** GET /api/history?from=YYYY-MM-DD&to=YYYY-MM-DD  (defaults to the last 13 weeks) */
router.get('/', async (req, res) => {
  const settingsRow = await getSettings();
  const today = todayFor(settingsRow);
  await closeOutDays(today, settingsRow);

  const to = req.query.to ?? addDays(today, -1);
  const from = req.query.from ?? addDays(to, -(DEFAULT_DAYS - 1));
  if (!isDateString(from) || !isDateString(to)) {
    throw new HttpError(400, 'from and to must be dates like 2026-12-26');
  }
  if (from > to || diffDays(from, to) >= MAX_DAYS) {
    throw new HttpError(400, `from must be before to, at most ${MAX_DAYS} days apart`);
  }

  const days = await db
    .select()
    .from(dayRecords)
    .where(and(gte(dayRecords.date, from), lte(dayRecords.date, to)))
    .orderBy(asc(dayRecords.date));

  res.json({ today, from, to, days, streak: await getStreaks(false) });
});

export default router;
