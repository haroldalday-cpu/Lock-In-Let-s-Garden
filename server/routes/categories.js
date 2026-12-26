import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { categories } from '../db/schema.js';
import {
  HttpError,
  parseId,
  pgCode,
  PG_FOREIGN_KEY_VIOLATION,
  PG_RESTRICT_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from '../lib/http.js';

const router = Router();

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Checks the fields a client may send. `partial` allows leaving fields out (PATCH). */
function readCategoryInput(body, { partial }) {
  const out = {};
  const { name, color } = body ?? {};

  if (name !== undefined || !partial) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 40) {
      throw new HttpError(400, 'name must be 1–40 characters');
    }
    out.name = name.trim();
  }
  if (color !== undefined || !partial) {
    if (typeof color !== 'string' || !COLOR_RE.test(color)) {
      throw new HttpError(400, 'color must be a hex color like #A8D8EA');
    }
    out.color = color.toUpperCase();
  }
  if (Object.keys(out).length === 0) {
    throw new HttpError(400, 'Provide name and/or color');
  }
  return out;
}

function duplicateName(err) {
  if (pgCode(err) === PG_UNIQUE_VIOLATION) {
    return new HttpError(409, 'A category with that name already exists');
  }
  return err;
}

router.get('/', async (req, res) => {
  const rows = await db.select().from(categories).orderBy(categories.id);
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const [category] = await db.select().from(categories).where(eq(categories.id, id));
  if (!category) throw new HttpError(404, 'Category not found');
  res.json(category);
});

router.post('/', async (req, res) => {
  const values = readCategoryInput(req.body, { partial: false });
  try {
    const [created] = await db.insert(categories).values(values).returning();
    res.status(201).json(created);
  } catch (err) {
    throw duplicateName(err);
  }
});

router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const values = readCategoryInput(req.body, { partial: true });
  try {
    const [updated] = await db
      .update(categories)
      .set(values)
      .where(eq(categories.id, id))
      .returning();
    if (!updated) throw new HttpError(404, 'Category not found');
    res.json(updated);
  } catch (err) {
    throw duplicateName(err);
  }
});

router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  try {
    const [deleted] = await db.delete(categories).where(eq(categories.id, id)).returning();
    if (!deleted) throw new HttpError(404, 'Category not found');
    res.status(204).send();
  } catch (err) {
    if ([PG_RESTRICT_VIOLATION, PG_FOREIGN_KEY_VIOLATION].includes(pgCode(err))) {
      // Archived tasks keep their category too, so history stays intact.
      throw new HttpError(409, 'This category still has tasks (including archived ones)');
    }
    throw err;
  }
});

export default router;
