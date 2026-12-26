import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set (check server/.env)');
}

// One shared connection pool, used by Drizzle and by the session store.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export const db = drizzle({ client: pool });
