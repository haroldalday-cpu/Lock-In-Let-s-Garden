import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { settings } from '../db/schema.js';
import { localDate } from '../lib/dates.js';

export async function getSettings() {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  return row;
}

/** Today's date ('YYYY-MM-DD') according to the app's settings. */
export function todayFor(settingsRow, now = new Date()) {
  return localDate(now, settingsRow.timezone, settingsRow.dayDeadline);
}
