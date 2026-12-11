import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { normalizeClass } from '../classes.js';
import { requireHost } from '../host.js';
import {
  addFile,
  dirForKind,
  getFile,
  listFiles,
  removeFile,
  replaceUserFileForIp,
  toPublic,
} from '../store.js';
import { runUpload, safeBaseName, uploadHostFile, uploadUserFile } from '../upload.js';

async function unlinkQuiet(filePath) {
  try {
    await fs.unlink(filePath);
  } catch {
    /* already gone */
  }
}

function cleanText(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

function handleUpload(kind) {
  return async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file received. Choose a file first.' });
    }

    let uploaderName = 'Host';
    // Both user and host uploads must pick one of the fixed classes.
    const uploaderClass = normalizeClass(req.body?.uploaderClass);
    // Only host uploads carry a (short, optional) note.
    const note = kind === 'host' ? cleanText(req.body?.note, 200) : '';

    if (!uploaderClass) {
      await unlinkQuiet(req.file.path);
      return res.status(400).json({ error: 'Please choose a class (1TP, 2TP, 3TP, 4TP or 5TP).' });
    }

    if (kind === 'user') {
      uploaderName = cleanText(req.body?.uploaderName, 80);
      if (!uploaderName) {
        await unlinkQuiet(req.file.path);
        return res.status(400).json({ error: 'Your name is required.' });
      }
    }

    const meta = {
      id: crypto.randomUUID(),
      kind,
      originalName: safeBaseName(req.file.originalname),
      storedName: path.basename(req.file.path),
      size: req.file.size,
      mime: req.file.mimetype || '',
      uploaderName,
      uploaderClass,
      // A user is identified by IP: one sent file per IP. A new valid
      // upload from that IP replaces (overrides) their previous file.
      uploaderIp: kind === 'user' ? req.requestIp : null,
      note,
      createdAt: new Date().toISOString(),
    };

    if (kind === 'user') {
      const removed = await replaceUserFileForIp(meta);
      for (const old of removed) {
        await unlinkQuiet(path.join(dirForKind(old.kind), old.storedName));
      }
    } else {
      await addFile(meta);
    }
    return res.status(201).json(toPublic(meta, req.isHost, req.requestIp));
  };
}

export function filesRouter() {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const files = await listFiles();
      // Host sees everything. A guest receives host files plus only their
      // own sent file (same IP) — other users' files are never sent to them.
      const visible = _req.isHost
        ? files
        : files.filter(
            (f) => f.kind === 'host' || (f.uploaderIp && f.uploaderIp === _req.requestIp),
          );
      res.json(visible.map((f) => toPublic(f, _req.isHost, _req.requestIp)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/host', requireHost, runUpload(uploadHostFile), handleUpload('host'));
  router.post('/user', runUpload(uploadUserFile), handleUpload('user'));

  // Bulk delete: removes exactly the given ids (the host UI sends the
  // currently visible/filtered files). Host only.
  router.delete('/', requireHost, async (req, res, next) => {
    try {
      const ids = Array.isArray(req.body?.ids)
        ? req.body.ids.filter((id) => typeof id === 'string')
        : [];
      if (ids.length === 0) {
        return res.status(400).json({ error: 'No file ids provided.' });
      }
      let deleted = 0;
      for (const id of ids) {
        const removed = await removeFile(id);
        if (removed) {
          deleted += 1;
          await unlinkQuiet(path.join(dirForKind(removed.kind), removed.storedName));
        }
      }
      return res.json({ ok: true, deleted });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/:id/download', async (req, res, next) => {
    try {
      const file = await getFile(req.params.id);
      if (!file) return res.status(404).json({ error: 'File not found.' });
      if (file.kind === 'user' && !req.isHost) {
        return res
          .status(403)
          .json({ error: 'User files can be downloaded by the host only.' });
      }
      const fullPath = path.join(dirForKind(file.kind), file.storedName);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.download(fullPath, file.originalName);
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', requireHost, async (req, res, next) => {
    try {
      const removed = await removeFile(req.params.id);
      if (!removed) return res.status(404).json({ error: 'File not found.' });
      await unlinkQuiet(path.join(dirForKind(removed.kind), removed.storedName));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
