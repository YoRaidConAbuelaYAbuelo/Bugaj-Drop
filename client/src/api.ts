/** The only classes a file can belong to. Keep in sync with server/src/classes.js */
export const FILE_CLASSES = ['1TP', '2TP', '3TP', '4TP', '5TP'] as const;
export type FileClass = (typeof FILE_CLASSES)[number];

export interface FileItem {
  id: string;
  kind: 'host' | 'user';
  originalName: string;
  size: number;
  mime: string;
  uploaderName: string;
  uploaderClass: string | null;
  note: string;
  createdAt: string;
  canDownload: boolean;
  /** True when this user file was sent from the requester's IP. */
  isMine: boolean;
}

export function downloadUrl(id: string): string {
  return `/api/files/${id}/download`;
}

export async function fetchMe(): Promise<{ isHost: boolean }> {
  const res = await fetch('/api/me', { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not reach the server.');
  return res.json();
}

export async function fetchFiles(): Promise<FileItem[]> {
  const res = await fetch('/api/files', { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load files.');
  return res.json();
}

/** Bulk-delete the given files (host only). Returns how many were deleted. */
export async function deleteFiles(ids: string[]): Promise<number> {
  const res = await fetch('/api/files', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Delete failed.');
  }
  const data = await res.json().catch(() => ({ deleted: 0 }));
  return data.deleted ?? 0;
}

export async function deleteFile(id: string): Promise<void> {
  const res = await fetch(`/api/files/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Delete failed.');
  }
}

/** Upload with progress (fetch can't report upload progress). */
export function uploadFile(
  kind: 'host' | 'user',
  form: FormData,
  onProgress: (pct: number) => void,
): Promise<FileItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/files/${kind}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new Error('Upload failed — network error.'));
    xhr.onload = () => {
      let data: { error?: string } & FileItem;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = {} as never;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as FileItem);
      else reject(new Error(data.error || `Upload failed (${xhr.status}).`));
    };
    xhr.send(form);
  });
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = units[0];
  for (let i = 1; i < units.length && value >= 1024; i++) {
    value /= 1024;
    unit = units[i];
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${unit}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fileGlyph(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'].includes(ext)) return 'IMG';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'ZIP';
  if (['pdf'].includes(ext)) return 'PDF';
  if (['mp3', 'wav', 'flac', 'ogg'].includes(ext)) return 'MP3';
  if (['mp4', 'mov', 'mkv', 'webm'].includes(ext)) return 'VID';
  if (['doc', 'docx', 'txt', 'md', 'odt'].includes(ext)) return 'DOC';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'XLS';
  return 'FILE';
}
