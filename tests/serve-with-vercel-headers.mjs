// Serves dist/ like Vercel would: the headers and the SPA rewrite from vercel.json.
// A broken Content-Security-Policy fails the end-to-end tests here before it fails in production.
// When NP_LOGIN_EMAIL, NP_LOGIN_PASSWORD_HASH and NP_SESSION_SECRET are set, every request first
// passes through the same sign-in gate as proxy.js on Vercel; without them sign-in is off (local use).
// Usage: node tests/serve-with-vercel-headers.mjs [--port 4173]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib, { brotliCompressSync, gzipSync } from 'node:zlib';
import { authConfig, CONTINUE, handle } from '../auth/core.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist');
const cfg = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const argPort = process.argv.indexOf('--port');
const port = Number(argPort > 0 ? process.argv[argPort + 1] : process.env.PORT || 4173);

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

// vercel.json sources here are simple path patterns: "/", "/x/(.*)", "/(.*)".
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toRe = (src) => new RegExp('^' + src.split('(.*)').map(esc).join('(.*)') + '$');
const headerRules = (cfg.headers || []).map((r) => ({ re: toRe(r.source), headers: r.headers }));
const rewrites = (cfg.rewrites || []).map((r) => ({ re: toRe(r.source), dest: r.destination }));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = /^(text\/|application\/(json|manifest\+json)|image\/svg\+xml|font\/ttf)/;
const zcache = new Map();
function compressed(file, enc) {
  const mtime = statSync(file).mtimeMs;
  const key = `${enc}:${file}`;
  const hit = zcache.get(key);
  if (hit && hit.mtime === mtime) return hit.buf;
  const raw = readFileSync(file);
  const buf =
    enc === 'br'
      ? brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } })
      : gzipSync(raw, { level: 9 });
  zcache.set(key, { mtime, buf });
  return buf;
}

const fileFor = (p) => {
  const f = normalize(join(dist, decodeURIComponent(p)));
  if (!f.startsWith(dist)) return null;
  try {
    return statSync(f).isFile() ? f : null;
  } catch {
    return null;
  }
};

const auth = authConfig(process.env);

/** Run the sign-in gate on a Node request. Returns true when it already answered. */
async function gate(req, res) {
  if (!auth) {
    // Locally without credentials the gate is off; the app's session check still gets an answer.
    if ((req.url || '').startsWith('/__auth/check')) {
      res.setHeader('Content-Type', 'application/json');
      res.end('{"signedIn":true}');
      return true;
    }
    return false;
  }
  const chunks = [];
  if (req.method === 'POST') for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const request = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
  const out = await handle(request, auth, { failDelayMs: 0 });
  if (out === CONTINUE) return false;
  res.statusCode = out.status;
  out.headers.forEach((v, k) => {
    if (k !== 'set-cookie') res.setHeader(k, v);
  });
  const cookies = out.headers.getSetCookie();
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.end(Buffer.from(await out.arrayBuffer()));
  return true;
}

const server = createServer(async (req, res) => {
  if (await gate(req, res)) return;
  const url = new URL(req.url || '/', 'http://localhost');
  const path = url.pathname;
  for (const r of headerRules) if (r.re.test(path)) for (const h of r.headers) res.setHeader(h.key, h.value);
  let file = fileFor(path === '/' ? '/index.html' : path);
  if (!file) {
    const rw = rewrites.find((r) => r.re.test(path));
    if (rw) file = fileFor(rw.dest);
  }
  if (!file) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }
  const type = TYPES[extname(file)] || 'application/octet-stream';
  res.setHeader('Content-Type', type);
  // Compress text like Vercel does (brotli, else gzip).
  const accept = String(req.headers['accept-encoding'] || '');
  const enc = COMPRESSIBLE.test(type) ? (/\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null) : null;
  if (enc) {
    res.setHeader('Content-Encoding', enc);
    res.setHeader('Vary', 'Accept-Encoding');
    if (req.method === 'HEAD') return res.end();
    return res.end(compressed(file, enc));
  }
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
});

server.listen(port, '127.0.0.1', () =>
  console.log(`Serving dist with vercel.json headers on http://127.0.0.1:${port}${auth ? ' (sign-in on)' : ''}`),
);
