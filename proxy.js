// Vercel Routing Middleware (wired up by "proxy" in vercel.json).
// Every request for the app passes through the sign-in gate in auth/core.js first.
import { next } from '@vercel/functions';
import { authConfig, CONTINUE, handle } from './auth/core.js';

export default async function proxy(request) {
  const result = await handle(request, authConfig(process.env));
  return result === CONTINUE ? next() : result;
}
