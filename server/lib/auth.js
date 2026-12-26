// Single-user login: one bcrypt-hashed password (APP_PASSWORD_HASH) and a session cookie.
// Sessions are stored in Postgres (table "session"), so logins survive server restarts.

import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from '../db/index.js';

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

export function checkAuthConfig() {
  const missing = ['APP_PASSWORD_HASH', 'SESSION_SECRET'].filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing ${missing.join(' and ')} in the environment. ` +
        'Run `npm run hash-password` in server/ and paste its output into server/.env.',
    );
  }
}

export function sessionMiddleware({ production }) {
  const PgStore = connectPgSimple(session);
  return session({
    store: new PgStore({ pool, createTableIfMissing: true }),
    name: 'dg.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false, // no cookie until you log in
    rolling: true, // every visit pushes the expiry 30 days out
    cookie: {
      httpOnly: true, // page JavaScript can't read the cookie
      sameSite: 'lax',
      secure: production, // HTTPS only when deployed
      maxAge: THIRTY_DAYS,
    },
  });
}

export function requireAuth(req, res, next) {
  if (req.session?.authenticated) return next();
  res.status(401).json({ error: 'Please log in' });
}
