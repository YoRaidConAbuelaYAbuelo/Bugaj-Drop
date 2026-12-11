import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  deleteFile,
  deleteFiles,
  fetchFiles,
  fetchMe,
  FILE_CLASSES,
  type FileItem,
} from './api';
import FileCard from './components/FileCard';
import UploadForm from './components/UploadForm';

type Tab = 'host' | 'user';

type ClassCounts = Record<string, number>;

function countByClass(files: FileItem[]): ClassCounts {
  const counts: ClassCounts = {};
  for (const c of FILE_CLASSES) counts[c] = 0;
  for (const f of files) {
    const c = (f.uploaderClass || '').trim().toUpperCase();
    if (c in counts) counts[c] += 1;
  }
  return counts;
}

interface ClassFilterProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  counts: ClassCounts;
  total: number;
  resultCount: number;
}

/** Dropdown over the fixed classes 1TP–5TP, with per-class file counts. */
function ClassFilter({ id, value, onChange, counts, total, resultCount }: ClassFilterProps) {
  const labelId = `${id}-label`;
  return (
    <div className="class-filter">
      <span className="class-filter-label" id={labelId}>
        Class
      </span>
      <span className="select-wrap">
        <select
          className="class-select"
          aria-labelledby={labelId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="all">All classes ({total})</option>
          {FILE_CLASSES.map((c) => (
            <option key={c} value={c}>
              {c} ({counts[c] || 0})
            </option>
          ))}
        </select>
        <span className="select-chevron" aria-hidden="true">
          ▾
        </span>
      </span>
      <span className="class-filter-count">
        {value === 'all'
          ? `${total} file${total === 1 ? '' : 's'} in all classes`
          : `${resultCount} file${resultCount === 1 ? '' : 's'} from class ${value}`}
      </span>
    </div>
  );
}

export default function App() {
  const [isHost, setIsHost] = useState(false);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [tab, setTab] = useState<Tab>('host');
  const [search, setSearch] = useState('');
  // 'all', or one of FILE_CLASSES. One filter per tab.
  const [hostClassFilter, setHostClassFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null);

  const notify = useCallback((msg: string, error = false) => {
    setToast({ msg, error });
    window.setTimeout(() => setToast(null), 4500);
  }, []);

  const refresh = useCallback(
    async (options?: { silent?: boolean }) => {
      try {
        const [me, list] = await Promise.all([fetchMe(), fetchFiles()]);
        setIsHost(me.isHost);
        setFiles(list);
      } catch (err) {
        // Silent (background) refreshes must not pop up error toasts.
        if (!options?.silent) {
          notify(err instanceof Error ? err.message : 'Failed to load.', true);
        }
      } finally {
        if (!options?.silent) setLoading(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Auto-refresh: poll for new/replaced files every 3 seconds (and refresh
  // immediately when returning to the tab), so e.g. the host sees a user's
  // new upload — or a replacement — without manually reloading the page.
  // Silent: no spinner, no error toasts; search/class-filter/tab stay as-is.
  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === 'visible') void refresh({ silent: true });
    };
    const id = window.setInterval(poll, 3000);
    const onFocus = () => void refresh({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  const hostFiles = useMemo(() => files.filter((f) => f.kind === 'host'), [files]);
  // Host sees every user's file; a guest only ever receives their own (by IP).
  const userFiles = useMemo(
    () => files.filter((f) => f.kind === 'user' && (isHost || f.isMine)),
    [files, isHost],
  );

  const activeTab: Tab = tab;

  const hostClassCounts = useMemo(() => countByClass(hostFiles), [hostFiles]);
  const userClassCounts = useMemo(() => countByClass(userFiles), [userFiles]);

  const allowed = (v: string): string =>
    (FILE_CLASSES as readonly string[]).includes(v) ? v : 'all';
  const hostClassActive = allowed(hostClassFilter);
  const userClassActive = allowed(classFilter);

  const visible = (activeTab === 'host' ? hostFiles : userFiles).filter((f) => {
    // Host-files class filter applies to everyone; the user-files one is host-only.
    const activeClass = activeTab === 'host' ? hostClassActive : userClassActive;
    const applyClassFilter = activeTab === 'host' || isHost;
    if (
      applyClassFilter &&
      activeClass !== 'all' &&
      (f.uploaderClass || '').trim().toUpperCase() !== activeClass
    ) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.originalName.toLowerCase().includes(q) ||
      f.uploaderName.toLowerCase().includes(q) ||
      (f.uploaderClass || '').toLowerCase().includes(q) ||
      f.note.toLowerCase().includes(q)
    );
  });

  async function onDelete(id: string) {
    const file = files.find((f) => f.id === id);
    if (!window.confirm(`Delete "${file?.originalName}"? This cannot be undone.`)) return;
    try {
      await deleteFile(id);
      notify('File deleted.');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  }

  const fileGrid = (
    <div className="grid">
      {visible.map((file) => (
        <FileCard key={file.id} file={file} isHost={isHost} onDelete={onDelete} />
      ))}
    </div>
  );
  const emptyText = search ? 'No files match your search.' : 'No files yet in this section.';

  // Search bar (and class filter, where applicable) sit at the top of the
  // files container; the container itself wraps every tab's file list.
  const filesArea = (
    <>
      <div className="files-toolbar">
        <input
          className="files-search"
          type="search"
          placeholder="Search files…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search files"
        />
        {activeTab === 'host' && (
          <ClassFilter
            id="host-class-filter"
            value={hostClassActive}
            onChange={setHostClassFilter}
            counts={hostClassCounts}
            total={hostFiles.length}
            resultCount={visible.length}
          />
        )}
        {activeTab === 'user' && isHost && (
          <ClassFilter
            id="user-class-filter"
            value={userClassActive}
            onChange={setClassFilter}
            counts={userClassCounts}
            total={userFiles.length}
            resultCount={visible.length}
          />
        )}
        {isHost && visible.length > 0 && (
          <button className="btn danger" onClick={onDeleteVisible}>
            Delete all visible ({visible.length})
          </button>
        )}
      </div>
      {visible.length === 0 ? <p className="empty">{emptyText}</p> : fileGrid}
    </>
  );

  async function onDeleteVisible() {
    if (visible.length === 0) return;
    const activeClass = activeTab === 'host' ? hostClassActive : userClassActive;
    const scope = activeTab === 'host' ? 'host files' : 'user files';
    const classText = activeClass !== 'all' ? ` in class ${activeClass}` : '';
    const searchText = search.trim() ? ` matching "${search.trim()}"` : '';
    const ok = window.confirm(
      `Delete all ${visible.length} visible ${scope}${classText}${searchText}? This cannot be undone.`,
    );
    if (!ok) return;
    try {
      const deleted = await deleteFiles(visible.map((f) => f.id));
      notify(`Deleted ${deleted} file${deleted === 1 ? '' : 's'}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  }

  return (
    <div className="app">
      <header>
        <div className="header-left">
          <div className="logo" aria-hidden="true">
            B
          </div>
          <div>
            <h1>Bugaj Drop</h1>
          </div>
        </div>
        <div className="header-right">
          <span className={`badge ${isHost ? 'host' : 'guest'}`}>
            {isHost ? 'Host mode' : 'Guest mode'}
          </span>
        </div>
      </header>

      {toast && <div className={`toast${toast.error ? ' error' : ''}`}>{toast.msg}</div>}

      <nav className="tabs" role="tablist" aria-label="File sections">
        <button
          role="tab"
          aria-selected={activeTab === 'host'}
          className={activeTab === 'host' ? 'active' : ''}
          onClick={() => setTab('host')}
        >
          Host files <span className="count">{hostFiles.length}</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'user'}
          className={activeTab === 'user' ? 'active' : ''}
          onClick={() => setTab('user')}
        >
          {isHost ? 'User uploads' : 'My files'} <span className="count">{userFiles.length}</span>
        </button>
      </nav>

      {activeTab === 'host' ? (
        <>
          {isHost && <UploadForm kind="host" onDone={refresh} notify={notify} />}
        </>
      ) : isHost ? (
        <></>
      ) : (
        <>
          <UploadForm kind="user" onDone={refresh} notify={notify} />
        </>
      )}

      <main>
        {loading ? (
          <p className="empty">Loading files…</p>
        ) : (
          <div className="storage">{filesArea}</div>
        )}
      </main>

    </div>
  );
}
