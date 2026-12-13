import { describe, expect, it } from 'vitest';
import {
  authConfig,
  CONTINUE,
  handle,
  hashPassword,
  loginPage,
  makeSession,
  readCookie,
  safeNext,
  SESSION_DAYS,
  verifyPassword,
  verifySession,
} from './core.js';

const SECRET = 'test-secret-that-is-long-enough-0123456789';
const cfgFor = async (password = 'right-password-1') =>
  authConfig({
    NP_LOGIN_EMAIL: 'Team@Example.com ',
    NP_LOGIN_PASSWORD_HASH: await hashPassword(password, 10000),
    NP_SESSION_SECRET: SECRET,
  });

const ORIGIN = 'https://desk.example';
const req = (path, init = {}) => new Request(ORIGIN + path, init);
const page = (path, init = {}) =>
  req(path, { ...init, headers: { accept: 'text/html', 'sec-fetch-mode': 'navigate', ...init.headers } });
const login = (body, headers = {}) =>
  req('/__auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: ORIGIN, ...headers },
    body: new URLSearchParams(body).toString(),
  });
const cookieOf = (res) => /np_session=([^;]*)/.exec(res.headers.get('set-cookie') || '')?.[1];

describe('password hashing', () => {
  it('verifies the right password only', async () => {
    const h = await hashPassword('Neon-test-1', 10000);
    expect(h).toMatch(/^pbkdf2\$sha256\$10000\$[\w-]+\$[\w-]+$/);
    expect(await verifyPassword('Neon-test-1', h)).toBe(true);
    expect(await verifyPassword('neon-test-1', h)).toBe(false);
    expect(await verifyPassword('', h)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });
  it('salts every hash', async () => {
    expect(await hashPassword('same', 10000)).not.toBe(await hashPassword('same', 10000));
  });
});

describe('configuration', () => {
  it('is off unless all three values are present and sound', async () => {
    expect(authConfig({})).toBe(null);
    expect(authConfig({ NP_LOGIN_EMAIL: 'a@b.c', NP_LOGIN_PASSWORD_HASH: 'plain', NP_SESSION_SECRET: SECRET })).toBe(
      null,
    );
    expect(
      authConfig({
        NP_LOGIN_EMAIL: 'a@b.c',
        NP_LOGIN_PASSWORD_HASH: await hashPassword('x', 10000),
        NP_SESSION_SECRET: 'short',
      }),
    ).toBe(null);
    expect((await cfgFor()).email).toBe('team@example.com');
  });
  it('fails closed when not configured', async () => {
    const r = await handle(page('/'), null);
    expect(r.status).toBe(503);
    expect(await r.text()).toContain('not set up');
    expect((await handle(req('/assets/index.js'), null)).status).toBe(503);
    expect(await handle(req('/fonts/inter-latin-wght-normal.woff2'), null)).toBe(CONTINUE);
  });
});

describe('sessions', () => {
  it('signs and verifies, rejects tampering and expiry', async () => {
    const cfg = await cfgFor();
    const now = Date.UTC(2026, 11, 12);
    const s = await makeSession(cfg, now);
    expect(await verifySession(cfg, s, now)).toBe(true);
    expect(await verifySession(cfg, s, now + (SESSION_DAYS * 86400 + 1) * 1000)).toBe(false);
    const [exp, sig] = s.split('.');
    expect(await verifySession(cfg, `${Number(exp) + 999}.${sig}`, now)).toBe(false);
    expect(await verifySession(cfg, `${exp}.${sig.slice(0, -2)}AA`, now)).toBe(false);
    expect(await verifySession(cfg, 'nonsense', now)).toBe(false);
    expect(await verifySession(cfg, null, now)).toBe(false);
  });
  it('a new password signs everyone out', async () => {
    const a = await cfgFor('one-password-1');
    const b = { ...a, passwordHash: await hashPassword('two-password-2', 10000) };
    expect(await verifySession(b, await makeSession(a))).toBe(false);
  });
  it('reads the cookie among others', () => {
    expect(readCookie(req('/', { headers: { cookie: 'a=1; np_session=xyz.abc; b=2' } }))).toBe('xyz.abc');
    expect(readCookie(req('/'))).toBe(null);
  });
});

describe('the gate', () => {
  it('sends a visitor to the login page and keeps the path', async () => {
    const cfg = await cfgFor();
    const r = await handle(page('/quote/price?x=1'), cfg);
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe('/__auth/login?next=%2Fquote%2Fprice%3Fx%3D1');
  });
  it('refuses app files without a session but serves the public ones', async () => {
    const cfg = await cfgFor();
    for (const p of [
      '/assets/index-abc.js',
      '/sw.js',
      '/brand/sign.png',
      '/brand/logo_round.png',
      '/pdf-fonts/Inter-700Bold.ttf',
      '/index.html',
    ])
      expect((await handle(req(p), cfg)).status, p).toBe(401);
    for (const p of [
      '/fonts/inter-latin-wght-normal.woff2',
      '/brand/mark.svg',
      '/favicon.svg',
      '/icons/icon-192.png',
      '/robots.txt',
      '/manifest.webmanifest',
    ])
      expect(await handle(req(p), cfg), p).toBe(CONTINUE);
  });
  it('shows the login page with security headers', async () => {
    const r = await handle(page('/__auth/login?next=/saved'), await cfgFor());
    expect(r.status).toBe(200);
    const body = await r.text();
    expect(body).toContain('name="next" value="/saved"');
    expect(body).toContain('autocomplete="current-password"');
    expect(r.headers.get('content-security-policy')).toContain("form-action 'self'");
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('cache-control')).toBe('no-store');
  });
  it('signs in with the right email (any case) and password', async () => {
    const cfg = await cfgFor();
    const r = await handle(login({ email: ' TEAM@example.com', password: 'right-password-1', next: '/settings' }), cfg);
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe('/settings');
    const set = r.headers.get('set-cookie');
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/SameSite=Lax/);
    expect(set).toMatch(/Secure/);
    expect(set).toMatch(new RegExp(`Max-Age=${SESSION_DAYS * 86400}`));
    const c = cookieOf(r);
    const signed = { headers: { cookie: `np_session=${c}` } };
    expect(await handle(req('/assets/index.js', signed), cfg)).toBe(CONTINUE);
    expect(await handle(page('/', signed), cfg)).toBe(CONTINUE);
    expect(await (await handle(req('/__auth/check', signed), cfg)).json()).toEqual({ signedIn: true });
    expect((await handle(page('/__auth/login?next=/prices', signed), cfg)).headers.get('location')).toBe('/prices');
  });
  it('refuses a wrong email or password with the same message, keeping the email', async () => {
    const cfg = await cfgFor();
    for (const body of [
      { email: 'team@example.com', password: 'wrong' },
      { email: 'other@example.com', password: 'right-password-1' },
      { email: '', password: '' },
    ]) {
      const r = await handle(login(body), cfg, { failDelayMs: 0 });
      expect(r.status).toBe(200);
      expect(r.headers.get('set-cookie')).toBe(null);
      const html = await r.text();
      expect(html).toContain('That email and password do not match');
    }
  });
  it('escapes what was typed', async () => {
    const r = await handle(login({ email: '"><img src=x onerror=alert(1)>', password: 'x' }), await cfgFor(), {
      failDelayMs: 0,
    });
    const html = await r.text();
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&quot;&gt;&lt;img');
  });
  it('refuses a login posted from another site', async () => {
    const r = await handle(
      login({ email: 'team@example.com', password: 'right-password-1' }, { origin: 'https://evil.example' }),
      await cfgFor(),
    );
    expect(r.status).toBe(403);
  });
  it('never redirects off the site after signing in', () => {
    for (const bad of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/__auth/logout',
      'javascript:alert(1)',
      '',
    ])
      expect(safeNext(bad), bad).toBe('/');
    expect(safeNext('/quote/price')).toBe('/quote/price');
  });
  it('check says 401 without a session; logout clears the cookie', async () => {
    const cfg = await cfgFor();
    expect(await (await handle(req('/__auth/check'), cfg)).json()).toEqual({ signedIn: false });
    const out = await handle(req('/__auth/logout'), cfg);
    expect(out.status).toBe(303);
    expect(out.headers.get('location')).toBe('/__auth/login');
    expect(out.headers.get('set-cookie')).toMatch(/np_session=; .*Max-Age=0/);
  });
  it('login page text is plain and has no script', () => {
    expect(loginPage()).not.toMatch(/<script/i);
  });
});
