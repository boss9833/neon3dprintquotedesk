// Makes the values for the three sign-in environment variables.
//   npm run auth:hash                 asks for the email and password
//   npm run auth:hash -- --write      also writes them to .env.local (git-ignored)
// Paste the printed lines into Vercel → Project → Settings → Environment Variables.
import { writeFileSync } from 'node:fs';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { b64url, hashPassword } from '../auth/core.js';

const rl = createInterface({ input: stdin, output: stdout, terminal: true });
const email = (process.env.NP_LOGIN_EMAIL || (await rl.question('Email: '))).trim().toLowerCase();
const password = process.env.NP_NEW_PASSWORD || (await rl.question('Password (shown while typing): '));
rl.close();
if (!email || password.length < 8) {
  console.error('Need an email and a password of at least 8 characters.');
  process.exit(1);
}
const lines = [
  `NP_LOGIN_EMAIL=${email}`,
  `NP_LOGIN_PASSWORD_HASH=${await hashPassword(password)}`,
  `NP_SESSION_SECRET=${b64url(crypto.getRandomValues(new Uint8Array(32)))}`,
];
if (process.argv.includes('--write')) {
  writeFileSync('.env.local', lines.join('\n') + '\n', { mode: 0o600 });
  console.log('Wrote .env.local (not committed). Copy its three lines into Vercel.');
} else {
  console.log(lines.join('\n'));
}
