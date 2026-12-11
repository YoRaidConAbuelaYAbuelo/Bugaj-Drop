import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { dirForKind } from './store.js';

export const MAX_FILE_MB = Number(process.env.MAX_FILE_MB || 200);
const maxBytes = MAX_FILE_MB * 1024 * 1024;

export function safeBaseName(name) {
  const base = path.basename(name || 'file').replace(/[^\w.\- ]+/g, '_').trim();
  return base.slice(0, 180) || 'file';
}

function makeUpload(kind) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, dirForKind(kind)),
      filename: (_req, file, cb) =>
        cb(null, `${crypto.randomUUID()}-${safeBaseName(file.originalname)}`),
    }),
    limits: { fileSize: maxBytes, files: 1 },
  }).single('file');
}

export const uploadHostFile = makeUpload('host');
export const uploadUserFile = makeUpload('user');

/** Wrap multer so upload errors become JSON with the right status code. */
export function runUpload(middleware) {
  return (req, res, next) => {
    middleware(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: `File is too large. Max size is ${MAX_FILE_MB} MB.` });
      }
      return res.status(400).json({ error: err.message || 'Upload failed.' });
    });
  };
}
