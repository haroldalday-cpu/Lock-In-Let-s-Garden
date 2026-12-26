import { count } from 'drizzle-orm';
import { db } from './index.js';
import { categories, settings } from './schema.js';

const DEFAULT_CATEGORIES = [
  { name: 'Physical', color: '#A8D8EA' },
  { name: 'Logical', color: '#FFE5A5' },
  { name: 'Recreational', color: '#C7E9B0' },
];

/** Creates the rows the app can't run without. Safe to run on every start. */
export async function ensureSeedData() {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();

  const [{ total }] = await db.select({ total: count() }).from(categories);
  if (total === 0) {
    await db.insert(categories).values(DEFAULT_CATEGORIES);
  }
}
