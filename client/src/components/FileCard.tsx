import { downloadUrl, fileGlyph, formatDate, formatSize, type FileItem } from '../api';

interface Props {
  file: FileItem;
  isHost: boolean;
  onDelete: (id: string) => void;
}

export default function FileCard({ file, isHost, onDelete }: Props) {
  return (
    <article className="card">
      <div className="card-top">
        <span className={`glyph g-${fileGlyph(file.originalName).toLowerCase()}`} aria-hidden="true">
          {fileGlyph(file.originalName)}
        </span>
        <div className="card-meta">
          {file.kind === 'user' ? (
            <>
              <h3 title={file.uploaderName}>{file.uploaderName}</h3>
              <p>
                {formatSize(file.size)} · {formatDate(file.createdAt)}
              </p>
              <p>
                {file.originalName}
                {file.uploaderClass ? ` · class ${file.uploaderClass}` : ''}
                {file.isMine && !isHost && <span className="mine-badge">My file</span>}
              </p>
            </>
          ) : (
            <>
              <h3 title={file.originalName}>{file.originalName}</h3>
              <p>
                {formatSize(file.size)} · {formatDate(file.createdAt)}
              </p>
              {file.uploaderClass && (
                <p>
                  Class <strong>{file.uploaderClass}</strong>
                </p>
              )}
            </>
          )}
          {file.note && <p className="note">“{file.note}”</p>}
        </div>
      </div>

      <div className="card-actions">
        {file.canDownload ? (
          <a className="btn download" href={downloadUrl(file.id)} download={file.originalName}>
            ↓ Download
          </a>
        ) : (
          <button className="btn download locked" disabled title="Only the host can download files from users">
            🔒 Host only
          </button>
        )}
        {isHost && (
          <button className="btn danger" onClick={() => onDelete(file.id)} title="Delete this file">
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
