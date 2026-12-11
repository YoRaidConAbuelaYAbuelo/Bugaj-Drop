import { useRef, useState } from 'react';
import { FILE_CLASSES, uploadFile } from '../api';

const MAX_MB = 200;

interface Props {
  kind: 'host' | 'user';
  onDone: () => void | Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

/**
 * Host upload: the file + a class (1TP–5TP) + an optional short note.
 * User upload: the file + your name + your class (1TP–5TP).
 */
export default function UploadForm({ kind, onDone, notify }: Props) {
  const [name, setName] = useState('');
  const [klass, setKlass] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isUser = kind === 'user';

  const classSelect = (
    <span className="select-wrap form-select-wrap">
      <select
        className="class-select form-select"
        value={klass}
        onChange={(e) => setKlass(e.target.value)}
        required
        aria-label="Class"
      >
        <option value="" disabled>
          Choose class…
        </option>
        {FILE_CLASSES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <span className="select-chevron" aria-hidden="true">
        ▾
      </span>
    </span>
  );

  function pickFile(f: File | null) {
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) {
      notify(`"${f.name}" is too large. Max size is ${MAX_MB} MB.`, true);
      return;
    }
    setFile(f);
    setProgress(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return notify('Choose a file first.', true);
    if (!klass) return notify('Please choose a class.', true);
    if (isUser && !name.trim()) return notify('Your name is required.', true);

    const form = new FormData();
    form.append('file', file);
    form.append('uploaderClass', klass);
    if (isUser) {
      form.append('uploaderName', name.trim());
    } else if (note.trim()) {
      form.append('note', note.trim());
    }

    setProgress(0);
    try {
      const uploadedName = file.name;
      await uploadFile(kind, form, setProgress);
      setFile(null);
      setName('');
      setKlass('');
      setNote('');
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
      // Refresh the page data (file lists) before confirming, so the new
      // file is already visible when the success message appears.
      await onDone();
      notify(
        isUser
          ? `File "${uploadedName}" sent to the host. Sending another will replace it.`
          : `Uploaded "${uploadedName}".`,
      );
    } catch (err) {
      setProgress(null);
      notify(err instanceof Error ? err.message : 'Upload failed.', true);
    }
  }

  return (
    <form className="upload-form" onSubmit={submit}>
      <div className="upload-layout">
        <div className="dropzone-col">
          <div
            className={`dropzone${dragOver ? ' over' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              pickFile(e.dataTransfer.files?.[0] ?? null);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              hidden
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            {file ? (
              <>
                <strong>{file.name}</strong>
                <span> {(file.size / 1024 / 1024).toFixed(2)} MB — click to change</span>
              </>
            ) : (
              <>
                <span className="dz-icon" aria-hidden="true">
                  ⬆
                </span>
                <span>Drop a file here or click to choose · max {MAX_MB} MB</span>
              </>
            )}
          </div>

          {progress !== null && (
            <div className="progress" role="progressbar" aria-valuenow={progress}>
              <div style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>

        <div className="fields-col">
          {isUser ? (
            <div className="row">
              <label>
                Your name *
                <span className="note-wrap">
                  <span className="note-icon name-icon" aria-hidden="true">
                    Aa
                  </span>
                  <input
                    className="note-input name-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Karol K."
                    required
                  />
                </span>
              </label>
              <label>
                Class *{classSelect}
              </label>
            </div>
          ) : (
            <div className="row">
              <label className="note-field">
                Short note
                <span className="note-wrap">
                  <span className="note-icon" aria-hidden="true">
                    ✎
                  </span>
                  <input
                    className="note-input"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Homework for Friday"
                    maxLength={200}
                  />
                </span>
              </label>
              <label>
                Class *{classSelect}
              </label>
            </div>
          )}

          <button className="btn primary upload-btn" type="submit" disabled={progress !== null}>
            {progress !== null ? `Uploading… ${progress}%` : isUser ? 'Send to host' : 'Upload'}
          </button>
        </div>
      </div>
    </form>
  );
}
