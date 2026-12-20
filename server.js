import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const modules = path.join(here, 'node_modules');
const PORT = Number(process.env.PORT) || 3000;

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODEL_NAME = /^[a-z0-9][a-z0-9.\-]*$/i;
const PLACEHOLDER_KEYS = new Set(['', 'your_key_here', 'MY_GEMINI_API_KEY']);

function cleanKey(raw) {
  if (typeof raw !== 'string') return '';
  const key = raw.trim().replace(/^['"]|['"]$/g, '').trim();
  return PLACEHOLDER_KEYS.has(key) ? '' : key;
}

// A key typed into the Settings page wins over the one in .env
function pickKey(req) {
  return cleanKey(req.headers['x-goog-api-key']) || cleanKey(process.env.GEMINI_API_KEY);
}

// Small in-memory limiter so the proxy can't be used to burn through your quota
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = Number(process.env.RATE_LIMIT_PER_MIN) || 120;
const hits = new Map();

function rateLimit(req, res, next) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    return res.status(429).json({ error: { message: 'Too many requests, slow down.' } });
  }
  recent.push(now);
  hits.set(ip, recent);
  next();
}

async function callGemini(req, res, endpoint, body, stream = false) {
  const key = pickKey(req);
  if (!key) {
    return res.status(401).json({
      error: { message: 'No Gemini API key found. Add one in Settings or put GEMINI_API_KEY in .env and restart the server.' }
    });
  }

  const abort = new AbortController();
  res.on('close', () => abort.abort());

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: abort.signal
    });

    const retryAfter = upstream.headers.get('retry-after');
    if (retryAfter) res.setHeader('Retry-After', retryAfter);

    if (stream && upstream.ok && upstream.body) {
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      Readable.fromWeb(upstream.body).pipe(res);
      return;
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    res.send(await upstream.text());
  } catch (err) {
    if (abort.signal.aborted) return;
    const message = err instanceof Error ? err.message : 'Could not reach the Gemini API';
    if (!res.headersSent) res.status(502).json({ error: { message } });
    else res.end();
  }
}

function modelFrom(body, fallback) {
  const model = typeof body?.model === 'string' ? body.model : fallback;
  return MODEL_NAME.test(model) ? model : null;
}

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use('/api', rateLimit);

app.get('/api/gemini/status', (_req, res) => {
  res.json({ hasServerKey: Boolean(cleanKey(process.env.GEMINI_API_KEY)) });
});

app.post('/api/gemini/generate', (req, res) => {
  const { model: _ignored, ...payload } = req.body ?? {};
  const model = modelFrom(req.body, 'gemini-3.5-flash-lite');
  if (!model) return res.status(400).json({ error: { message: 'Invalid model name' } });
  return callGemini(req, res, `${GEMINI_BASE}/${model}:generateContent`, payload);
});

app.post('/api/gemini/stream', (req, res) => {
  const { model: _ignored, ...payload } = req.body ?? {};
  const model = modelFrom(req.body, 'gemini-3.5-flash-lite');
  if (!model) return res.status(400).json({ error: { message: 'Invalid model name' } });
  return callGemini(req, res, `${GEMINI_BASE}/${model}:streamGenerateContent?alt=sse`, payload, true);
});

app.post('/api/gemini/embed', (req, res) => {
  const model = modelFrom(req.body, 'gemini-embedding-001');
  if (!model) return res.status(400).json({ error: { message: 'Invalid model name' } });
  const method = req.body?.method === 'batchEmbedContents' ? 'batchEmbedContents' : 'embedContent';
  return callGemini(req, res, `${GEMINI_BASE}/${model}:${method}`, req.body?.payload ?? {});
});

// Only these folders are public. The project root (.env, server.js) is not.
const staticOptions = {
  setHeaders(res, file) {
    if (file.endsWith('.mjs')) res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
  }
};

app.get('/', (_req, res) => res.sendFile(path.join(here, 'index.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(here, 'index.html')));
app.get('/app.html', (_req, res) => res.sendFile(path.join(here, 'app.html')));
app.use('/css', express.static(path.join(here, 'css'), staticOptions));
app.use('/js', express.static(path.join(here, 'js'), staticOptions));
app.use('/assets', express.static(path.join(here, 'assets'), staticOptions));

// Browser libraries, loaded through the import map in app.html (no bundler needed)
app.use('/vendor/idb', express.static(path.join(modules, 'idb', 'build'), staticOptions));
app.use('/vendor/pdfjs', express.static(path.join(modules, 'pdfjs-dist', 'build'), staticOptions));
app.use('/vendor/cmaps', express.static(path.join(modules, 'pdfjs-dist', 'cmaps'), staticOptions));

// Malformed JSON bodies and anything else thrown above
app.use((err, _req, res, _next) => {
  res.status(400).json({ error: { message: err.message } });
});

const server = app.listen(PORT, () => {
  console.log(`PageTalk running at http://localhost:${PORT}`);
  if (!cleanKey(process.env.GEMINI_API_KEY)) {
    console.log('No GEMINI_API_KEY in .env, you can still paste a key in Settings.');
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the other process or set PORT in .env.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
