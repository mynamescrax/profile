const http = require('http');
const fs = require('fs/promises');
const path = require('path');

const VIEWS_FILE = path.join(__dirname, 'views.json');
const DAY_MS = 24 * 60 * 60 * 1000;
const { createHmac, randomBytes } = require('crypto');
const seen = new Map();
let salt = randomBytes(32).toString('hex');
let count = 0;
let writing = Promise.resolve();

async function loadCount() {
  let raw;
  try {
    raw = await fs.readFile(VIEWS_FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return;
    throw err;
  }
  const state = JSON.parse(raw);
  if (!Number.isSafeInteger(state.count) || state.count < 0) throw Error('Invalid view count');
  count = state.count;
  if (state.seen === undefined && state.salt === undefined) return; // legacy file
  if (!Array.isArray(state.seen) || !/^[a-f0-9]{64}$/.test(state.salt)) throw Error('Invalid visitor state');
  salt = state.salt;
  for (const [id, ts] of state.seen) {
    if (!/^[a-f0-9]{64}$/.test(id) || !Number.isSafeInteger(ts)) throw Error('Invalid visitor record');
    if (Date.now() - ts < DAY_MS) seen.set(id, ts);
  }
}

// Serialize the deduplication check and commit together, including on restart.
async function recordView(id) {
  const now = Date.now();
  if (now - (seen.get(id) || 0) < DAY_MS) return count;
  for (const [key, ts] of seen) {
    if (now - ts >= DAY_MS) seen.delete(key);
  }
  const tmp = `${VIEWS_FILE}.${process.pid}.tmp`;
  const state = { count: count + 1, salt, seen: [...seen, [id, now]] };
  await fs.writeFile(tmp, JSON.stringify(state), { mode: 0o600 });
  await fs.rename(tmp, VIEWS_FILE);
  seen.set(id, now);
  return ++count;
}

// Caddy terminates TLS and proxies to loopback, so the real address is the one
// it forwards: Cloudflare's edge-supplied client IP when the peer is a CF edge,
// otherwise the direct peer. The socket address here is always 127.0.0.1.
function clientIP(req) {
  // Caddy forwards the Cloudflare-supplied client address as X-Real-IP. Fall
  // back to the head of X-Forwarded-For, then the peer, so a missing or empty
  // header can never collapse every visitor onto 127.0.0.1.
  const forwarded = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const raw = (req.headers['x-real-ip'] || '').trim() || forwarded || req.socket.remoteAddress || '';
  let ip = raw.replace(/^::ffff:/, '').replace(/%.*$/, '').toLowerCase().trim() || 'unknown';
  if (ip === '::1') ip = '127.0.0.1';
  return ip;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/views') {
    const id = createHmac('sha256', salt).update(clientIP(req)).digest('hex');
    writing = writing.then(() => recordView(id)).then(
      total => send(res, 200, { count: total }),
      err => {
        console.error('views: save failed', err.code);
        send(res, 503, { error: 'Counter unavailable' });
      }
    );
    return;
  }

  send(res, 404, {});
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => writing.finally(() => process.exit(0)));
  });
}

loadCount().then(() => {
  server.listen(3001, '127.0.0.1', () => {
    console.log(`Views server on :3001 (${count} views)`);
  });
}).catch(err => {
  console.error('views: cannot load views.json', err.code || err.name);
  process.exitCode = 1;
});
