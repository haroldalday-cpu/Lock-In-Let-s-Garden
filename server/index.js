import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from './db/index.js';
import { ensureSeedData } from './db/seed.js';
import { checkAuthConfig, requireAuth, sessionMiddleware } from './lib/auth.js';
import { errorHandler, notFound } from './lib/http.js';
import authRouter from './routes/auth.js';
import categoriesRouter from './routes/categories.js';
import tasksRouter from './routes/tasks.js';
import todayRouter from './routes/today.js';
import logsRouter from './routes/logs.js';
import historyRouter from './routes/history.js';
import settingsRouter from './routes/settings.js';

const PORT = process.env.PORT || 3000;
const production = process.env.NODE_ENV === 'production';

checkAuthConfig();

const app = express();

// Deployed, requests arrive through proxies (Vercel → Render). This lets Express see the
// original HTTPS connection, which secure cookies and the login rate limiter rely on.
if (production) app.set('trust proxy', 1);

app.use(express.json());
app.use(sessionMiddleware({ production }));

// Public routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy' });
});
app.use('/api/auth', authRouter);

// Everything below needs a logged-in session.
app.use('/api', requireAuth);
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
