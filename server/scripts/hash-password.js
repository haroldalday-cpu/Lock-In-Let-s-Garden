// Usage (in server/):  npm run hash-password
// Asks for the password you want to log in with, then prints the two lines to put in .env
// (and later in Render's environment settings). The password itself is never stored.

import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import bcrypt from 'bcryptjs';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Password to log in with (min 8 characters): ');
rl.close();

if (password.length < 8) {
  console.error('Too short: use at least 8 characters.');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
const secret = randomBytes(32).toString('hex');

console.log('\nAdd these lines to server/.env (the quotes matter, since the hash contains $):\n');
console.log(`APP_PASSWORD_HASH='${hash}'`);
console.log(`SESSION_SECRET=${secret}`);
console.log('\nOn Render, paste the values without the quotes.');
