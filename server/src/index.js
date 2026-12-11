import './env.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { attachHost } from './host.js';
import { ensureDirs } from './store.js';
import { filesRouter } from './routes/files.js';

const PORT = Number(process.env.PORT || 2137);
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, '..', '..', 'client', 'dist');

const app = express();
app.disable('x-powered-by');
// Do NOT trust proxy headers: host detection must use the real socket IP.
app.set('trust proxy', false);

app.use(express.json({ limit: '1mb' }));
app.use(attachHost);
// API responses must never be cached, so the UI always shows fresh data
// (e.g. a just-uploaded file appears immediately after upload).
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/me', (req, res) => res.json({ isHost: req.isHost }));
app.use('/api/files', filesRouter());
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// Uploaded files must only ever be served through the permission-checked
// download route — never guessable by URL.
app.use(['/uploads', '/data'], (_req, res) => res.status(404).json({ error: 'Not found.' }));

if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { index: false }));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
} else {
  app.get('*', (_req, res) =>
    res
      .status(200)
      .type('text/plain')
      .send('API is running on :2137. Build the client with: npm run build'),
  );
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error.' });
});

await ensureDirs();
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  File Portal running:`);
  console.log(`    On this machine:  http://localhost:${PORT}`);
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family === 'IPv4' && !a.internal) {
        console.log(`    On your network:  http://${a.address}:${PORT}`);
      }
    }
  }
  console.log(`\n  Host mode is active only on localhost.`);
  console.log(`  Keep this on your local network — do not expose it to the internet.\n`);
});
