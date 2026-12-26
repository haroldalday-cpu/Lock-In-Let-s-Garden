import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../lib/http.js';

const router = Router();

// Slows down password guessing: 10 attempts per 15 minutes.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

/** express-session uses callbacks; these wrap them so routes can `await`. */
function regenerate(req) {
  return new Promise((resolve, reject) =>
    req.session.regenerate((e) => (e ? reject(e) : resolve())),
  );
}
function save(req) {
  return new Promise((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));
}

router.post('/login', loginLimiter, async (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || password.length === 0 || password.length > 200) {
    throw new HttpError(400, 'Enter your password');
  }
  const ok = await bcrypt.compare(password, process.env.APP_PASSWORD_HASH);
  if (!ok) throw new HttpError(401, 'Wrong password');

  // A fresh session id on login prevents session fixation attacks.
  await regenerate(req);
  req.session.authenticated = true;
  await save(req);
  res.json({ authenticated: true });
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('dg.sid');
    res.json({ authenticated: false });
  });
});

router.get('/me', (req, res) => {
  res.json({ authenticated: Boolean(req.session?.authenticated) });
});

export default router;
