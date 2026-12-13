/**
 * Sign-in gate for the quote desk. Runs before any file is served (Vercel Routing
 * Middleware, see ../proxy.js), so nothing of the app, including the bank details
 * and signature inside it, reaches a browser that has not signed in.
 *
 * Web-standard APIs only (Request, Response, crypto.subtle), so the same code runs
 * on Vercel, in the local test server and in unit tests.
 *
 * Configuration comes from environment variables, never from the code:
 *   NP_LOGIN_EMAIL          the one email address that may sign in
 *   NP_LOGIN_PASSWORD_HASH  pbkdf2$sha256$<iterations>$<salt b64url>$<hash b64url> (npm run auth:hash)
 *   NP_SESSION_SECRET       a long random string used to sign the session cookie
 */

export const COOKIE = 'np_session';
export const SESSION_DAYS = 90;
export const AUTH_PREFIX = '/__auth/';

/** Files that are safe to serve before signing in (the login page uses them). */
const PUBLIC = [
  /^\/fonts\//,
  /^\/icons\//,
  /^\/favicon\.(svg|png)$/,
  /^\/brand\/mark\.svg$/,
  /^\/robots\.txt$/,
  /^\/manifest\.webmanifest$/,
];

export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

const enc = new TextEncoder();

/* ---------------- encoding helpers ---------------- */

export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(str) {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Compare two byte arrays in time that does not depend on where they differ. */
export function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

const escapeHtml = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/* ---------------- password hashing (PBKDF2-SHA256) ---------------- */

export const PBKDF2_ITERATIONS = 210000;

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(
  password,
  iterations = PBKDF2_ITERATIONS,
  salt = crypto.getRandomValues(new Uint8Array(16)),
) {
  const h = await pbkdf2(password, salt, iterations);
  return `pbkdf2$sha256$${iterations}$${b64url(salt)}$${b64url(h)}`;
}

export async function verifyPassword(password, stored) {
  const m = /^pbkdf2\$sha256\$(\d+)\$([\w-]+)\$([\w-]+)$/.exec(String(stored || ''));
  if (!m) return false;
  const iterations = Number(m[1]);
  if (!(iterations >= 10000 && iterations <= 5000000)) return false;
  const h = await pbkdf2(String(password ?? ''), fromB64url(m[2]), iterations);
  return sameBytes(h, fromB64url(m[3]));
}

/* ---------------- session cookie (HMAC-SHA256) ---------------- */

async function hmac(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/**
 * The signature covers the expiry, the email and the stored password hash, so
 * changing the email, the password or the secret signs everyone out.
 */
const payload = (cfg, exp) => `v1|${exp}|${cfg.email}|${cfg.passwordHash}`;

export async function makeSession(cfg, now = Date.now()) {
  const exp = Math.floor(now / 1000) + SESSION_DAYS * 86400;
  return `${exp}.${b64url(await hmac(cfg.secret, payload(cfg, exp)))}`;
}

export async function verifySession(cfg, value, now = Date.now()) {
  const m = /^(\d{9,12})\.([\w-]{20,})$/.exec(String(value || ''));
  if (!m) return false;
  const exp = Number(m[1]);
  if (exp * 1000 <= now) return false;
  let sig;
  try {
    sig = fromB64url(m[2]);
  } catch {
    return false;
  }
  return sameBytes(await hmac(cfg.secret, payload(cfg, exp)), sig);
}

export function readCookie(request, name = COOKIE) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function cookieHeader(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

/* ---------------- configuration ---------------- */

/** Returns null when sign-in is not configured. */
export function authConfig(env) {
  const email = String(env?.NP_LOGIN_EMAIL || '')
    .trim()
    .toLowerCase();
  const passwordHash = String(env?.NP_LOGIN_PASSWORD_HASH || '').trim();
  const secret = String(env?.NP_SESSION_SECRET || '');
  if (!email || !passwordHash.startsWith('pbkdf2$') || secret.length < 32) return null;
  return { email, passwordHash, secret };
}

/** Only same-site paths, never back into /__auth/. */
export function safeNext(value) {
  const v = String(value || '');
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || v.startsWith(AUTH_PREFIX)) return '/';
  // eslint-disable-next-line no-control-regex -- refuse control characters in the path
  if (v.length > 512 || /[\u0000-\u001f]/.test(v)) return '/';
  return v;
}

export const isPublic = (path) => PUBLIC.some((re) => re.test(path));

/* ---------------- responses ---------------- */

function html(body, status = 200, extra = {}) {
  return new Response(body, {
    status,
    headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8', ...extra },
  });
}

function plain(text, status, extra = {}) {
  return new Response(text, {
    status,
    headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', ...extra },
  });
}

function redirect(location, extra = {}) {
  return new Response(null, { status: 303, headers: { ...SECURITY_HEADERS, Location: location, ...extra } });
}

export function loginPage({ next = '/', error = '', email = '', notConfigured = false } = {}) {
  const err = error ? `<p class="err" role="alert" id="err">${escapeHtml(error)}</p>` : '';
  const form = notConfigured
    ? `<p class="err" role="alert">Sign-in is not set up on this deployment yet. The owner needs to add NP_LOGIN_EMAIL, NP_LOGIN_PASSWORD_HASH and NP_SESSION_SECRET in the Vercel project settings, then redeploy.</p>`
    : `<form method="post" action="/__auth/login" novalidate>
      <input type="hidden" name="next" value="${escapeHtml(safeNext(next))}">
      ${err}
      <label for="email">Email</label>
      <input id="email" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${escapeHtml(email)}"${error ? ' aria-describedby="err"' : ''}>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required${error ? ' aria-describedby="err"' : ''}>
      <button type="submit">Sign in</button>
    </form>`;
  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#1A1A2E">
<meta name="color-scheme" content="light dark">
<title>Sign in · Neon Print quote desk</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(/fonts/inter-latin-wght-normal.woff2) format("woff2")}
:root{color-scheme:light dark;--navy:#1a1a2e;--gold:#c4a35a;--gold-ink:#9c7a2e;--page:#fafaf7;--card:#fff;--ink:#1a1a2e;--soft:#62627a;--line:#cfc7b4;--bad:#a3242f;--bad-bg:#f6e1e2}
@media (prefers-color-scheme:dark){:root{--page:#11111d;--card:#171728;--ink:#f1eee6;--soft:#a7a6b8;--line:#3d3d5e;--gold:#d4b46a;--gold-ink:#d4b46a;--bad:#ff8f97;--bad-bg:#3a1a20}}
*{box-sizing:border-box}
html{background:var(--navy)}
body{margin:0;min-height:100dvh;display:flex;flex-direction:column;background:var(--page);color:var(--ink);font:15px/1.5 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
header{display:flex;align-items:center;gap:10px;min-height:59px;padding:env(safe-area-inset-top,0) max(16px,env(safe-area-inset-right,0)) 0 max(16px,env(safe-area-inset-left,0));background:var(--navy);border-bottom:3px solid #c4a35a;color:#fafaf7}
header img{width:36px;height:36px;border-radius:50%}
header b{display:block;font-size:17px;font-weight:750;letter-spacing:-.02em;line-height:1.15}
header span{display:block;font-size:13px;font-weight:500;color:#c4a35a;line-height:1.15}
main{flex:1;display:flex;align-items:flex-start;justify-content:center;padding:32px max(16px,env(safe-area-inset-right,0)) calc(32px + env(safe-area-inset-bottom,0)) max(16px,env(safe-area-inset-left,0))}
.card{width:100%;max-width:420px;padding:28px 20px 24px;border-radius:14px;background:var(--card);border:1px solid var(--line);border-top:3px solid var(--gold)}
@media (min-width:480px){main{align-items:center}.card{padding:32px 32px 28px}}
.mark{display:block;width:64px;height:64px;margin:0 auto 16px;border-radius:50%}
h1{margin:0;text-align:center;font-size:24px;font-weight:800;letter-spacing:-.02em;line-height:1.15}
.lead{margin:8px 0 24px;text-align:center;color:var(--soft)}
form{display:grid;gap:6px}
label{margin-top:10px;font-weight:600}
input{display:block;width:100%;min-height:48px;padding:11px 14px;border:1.5px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);font:inherit;font-size:17px}
input:focus-visible{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px var(--gold)}
button{margin-top:20px;min-height:52px;border:0;border-radius:10px;background:var(--navy);color:#fafaf7;font:inherit;font-size:17px;font-weight:700;cursor:pointer}
button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
@media (prefers-color-scheme:dark){button{background:var(--gold);color:#1a1a2e}}
.err{margin:0 0 4px;padding:12px 14px;border-radius:10px;background:var(--bad-bg);color:var(--ink);border-left:3px solid var(--bad);font-weight:600}
.foot{margin:20px 0 0;text-align:center;font-size:13px;color:var(--soft)}
</style>
</head>
<body>
<header><img src="/brand/mark.svg" width="36" height="36" alt=""><div><b>Neon Print</b><span>a product of Neon Visuals</span></div></header>
<main>
  <div class="card">
    <img class="mark" src="/brand/mark.svg" width="64" height="64" alt="">
    <h1>Sign in to the quote desk</h1>
    <p class="lead">For the Neon Visuals team only.</p>
    ${form}
    <p class="foot">Signed in, it keeps working offline on this device.</p>
  </div>
</main>
</body>
</html>`;
}

/* ---------------- the gate ---------------- */

const NEXT = Symbol('next');
export const CONTINUE = NEXT;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function readForm(request) {
  const type = request.headers.get('content-type') || '';
  if (!type.includes('application/x-www-form-urlencoded')) return null;
  const text = await request.text();
  if (text.length > 4096) return null;
  return new URLSearchParams(text);
}

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null')
    return !request.headers.get('sec-fetch-site') || request.headers.get('sec-fetch-site') === 'same-origin';
  return origin === new URL(request.url).origin;
}

const wantsPage = (request) =>
  (request.method === 'GET' || request.method === 'HEAD') &&
  (request.headers.get('sec-fetch-mode') === 'navigate' || (request.headers.get('accept') || '').includes('text/html'));

/**
 * Decide what to do with a request.
 * Returns CONTINUE to serve the site normally, or a Response.
 * `cfg` is the result of authConfig(env); null means sign-in is not configured
 * and every protected request gets a "not set up" answer (fail closed).
 */
export async function handle(request, cfg, { failDelayMs = 350 } = {}) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (isPublic(path)) return CONTINUE;

  if (!cfg) {
    if (path.startsWith(AUTH_PREFIX) || wantsPage(request)) return html(loginPage({ notConfigured: true }), 503);
    return plain('Sign-in is not set up.', 503);
  }

  const signedIn = await verifySession(cfg, readCookie(request));

  if (path === '/__auth/check') {
    // 200 either way: browsers log every 401 as a console error.
    return new Response(JSON.stringify({ signedIn }), {
      status: 200,
      headers: { ...SECURITY_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  if (path === '/__auth/logout') {
    return redirect('/__auth/login', { 'Set-Cookie': cookieHeader(request, '', 0), 'Clear-Site-Data': '"cache"' });
  }

  if (path === '/__auth/login') {
    if (request.method === 'POST') {
      if (!sameOrigin(request)) return plain('Forbidden', 403);
      const form = await readForm(request);
      const next = safeNext(form?.get('next'));
      const email = String(form?.get('email') || '').trim();
      const password = String(form?.get('password') || '');
      const okEmail = sameBytes(enc.encode(email.toLowerCase()), enc.encode(cfg.email));
      // Always run the slow hash, so a wrong email takes as long as a wrong password.
      const okPassword = await verifyPassword(password, cfg.passwordHash);
      if (okEmail && okPassword) {
        return redirect(next, { 'Set-Cookie': cookieHeader(request, await makeSession(cfg), SESSION_DAYS * 86400) });
      }
      if (failDelayMs) await sleep(failDelayMs);
      // 200, not 401: the page is a normal form again, and a 401 document logs a console error.
      return html(loginPage({ next, email, error: 'That email and password do not match. Check them and try again.' }));
    }
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return plain('Method not allowed', 405, { Allow: 'GET, POST' });
    if (signedIn) return redirect(safeNext(url.searchParams.get('next')));
    return html(loginPage({ next: url.searchParams.get('next') || '/' }));
  }

  if (path.startsWith(AUTH_PREFIX)) return plain('Not found', 404);

  if (signedIn) return CONTINUE;

  if (wantsPage(request)) return redirect(`/__auth/login?next=${encodeURIComponent(safeNext(path + url.search))}`);
  return plain('Sign in first.', 401);
}
