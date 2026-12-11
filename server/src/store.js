import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(
  process.env.DATA_DIR || path.join(here, '..', '..', 'data'),
);
export const HOST_DIR = path.join(DATA_DIR, 'uploads', 'host');
export const USER_DIR = path.join(DATA_DIR, 'uploads', 'user');
const META_FILE = path.join(DATA_DIR, 'files.json');

let cache = null;
let writeChain = Promise.resolve();

export async function ensureDirs() {
  await fs.mkdir(HOST_DIR, { recursive: true });
  await fs.mkdir(USER_DIR, { recursive: true });
  await load();
}

async function load() {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(META_FILE, 'utf8');
    cache = JSON.parse(raw);
    if (!Array.isArray(cache)) cache = [];
  } catch {
    cache = [];
    await persistNow();
  }
  return cache;
}

async function persistNow() {
  const tmp = `${META_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(cache, null, 2));
  await fs.rename(tmp, META_FILE);
}

function persist() {
  // Serialize writes so concurrent uploads can't corrupt the JSON file.
  writeChain = writeChain.then(persistNow, persistNow);
  return writeChain;
}

export async function listFiles() {
  await load();
  return [...cache].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function addFile(meta) {
  await load();
  cache.push(meta);
  await persist();
  return meta;
}

/**
 * Add a user file, replacing (removing metadata for) any previous user
 * file from the same IP. Returns the removed records so the caller can
 * delete their bytes from disk. One user-sent file per IP, always.
 */
export async function replaceUserFileForIp(meta) {
  await load();
  const removed = cache.filter(
    (f) => f.kind === 'user' && f.uploaderIp && f.uploaderIp === meta.uploaderIp,
  );
  const removedIds = new Set(removed.map((f) => f.id));
  cache = cache.filter((f) => !removedIds.has(f.id));
  cache.push(meta);
  await persist();
  return removed;
}

export async function getFile(id) {
  await load();
  return cache.find((f) => f.id === id) || null;
}

export async function removeFile(id) {
  await load();
  const idx = cache.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const [removed] = cache.splice(idx, 1);
  await persist();
  return removed;
}

export function dirForKind(kind) {
  return kind === 'host' ? HOST_DIR : USER_DIR;
}

/**
 * Shape a file for the client. A guest only ever receives host files and
 * their own user file (matched by IP); other users' files are filtered
 * out in the route before this is called.
 */
export function toPublic(file, isHost, requestIp) {
  const isMine =
    file.kind === 'user' && !!requestIp && file.uploaderIp === requestIp;
  return {
    id: file.id,
    kind: file.kind,
    originalName: file.originalName,
    size: file.size,
    mime: file.mime || '',
    uploaderName: file.kind === 'host' ? 'Host' : file.uploaderName,
    uploaderClass: file.uploaderClass || file.class || null,
    note: file.note || '',
    createdAt: file.createdAt,
    canDownload: file.kind === 'host' || isHost,
    isMine,
  };
}
