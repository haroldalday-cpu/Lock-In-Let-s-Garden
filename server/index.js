import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from './db/index.js';
import { ensureSeedData } from './db/seed.js';
import { errorHandler, notFound } from './lib/http.js';
import categoriesRouter from './routes/categories.js';
import tasksRouter from './routes/tasks.js';
import todayRouter from './routes/today.js';
import logsRouter from './routes/logs.js';
import historyRouter from './routes/history.js';
import settingsRouter from './routes/settings.js';

const PORT = process.env.PORT || 3000;

const app = express();

app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy' });
});

app.use('/api/categories', categoriesRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/today', todayRouter);
app.use('/api/logs', logsRouter);
app.use('/api/history', historyRouter);
app.use('/api/settings', settingsRouter);

app.use('/api', notFound);
app.use(errorHandler);

// Bring the database up to date before accepting requests.
await migrate(db, { migrationsFolder: fileURLToPath(new URL('./db/migrations', import.meta.url)) });
await ensureSeedData();

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
