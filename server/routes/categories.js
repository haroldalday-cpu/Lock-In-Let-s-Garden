import { Router } from 'express';
import { db } from '../db/index.js';
import { categories } from '../db/schema.js';

const router = Router();

router.get('/', async (req, res) => {
  const rows = await db.select().from(categories).orderBy(categories.id);
  res.json(rows);
});

export default router;
