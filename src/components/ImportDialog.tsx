import {
  CircleCheck,
  Copy,
  FileText,
  FileWarning,
  FolderPlus,
  ShieldCheck,
  Tag as TagIcon,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { displayTitle, formatEdited } from '../lib/text';
import { Modal } from './Modal';

/** Review step for importing a backup. Nothing is written until the user confirms. */
export function ImportDialog() {
  const dialog = useAppStore((state) => state.importDialog);
  const confirmImport = useAppStore((state) => state.confirmImport);
  const cancelImport = useAppStore((state) => state.cancelImport);

  if (!dialog) return null;

  /* ------------------------------- Error ------------------------------- */
  if (dialog.error !== undefined) {
    return (
      <Modal
        open
        onClose={cancelImport}
        title="Couldn’t import that file"
        description={dialog.fileName}
        size="sm"
        icon={
          <span className="dialog-badge is-danger" aria-hidden="true">
            <TriangleAlert size={18} />
          </span>
        }
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={cancelImport}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                cancelImport();
                useAppStore.getState().openSettings(true);
              }}
            >
              Back to Settings
            </button>
          </>
        }
      >
        <div className="notice notice-danger" role="alert">
          <p>{dialog.error}</p>
        </div>
        <p className="import-hint">
          Nothing in your library was changed. To create a valid backup, open Settings → Export backup.
        </p>
      </Modal>
    );
  }

  /* ------------------------------- Plan -------------------------------- */
  const { plan } = dialog;
  const { stats, notes, folders, tags } = plan;

  return (
    <Modal
      open
      onClose={cancelImport}
      title="Import backup"
      description={dialog.fileName}
      size="md"
      icon={
        <span className="dialog-badge" aria-hidden="true">
          <Upload size={18} />
        </span>
      }
      footer={
        <>
          <span className="import-foot-note">
            <ShieldCheck size={14} aria-hidden="true" />
            Existing notes are never overwritten.
          </span>
          <span className="grow" />
          <button type="button" className="btn btn-secondary" onClick={cancelImport}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={confirmImport} disabled={stats.added === 0}>
            {stats.added === 0
              ? 'Nothing new to add'
              : `Add ${stats.added} ${stats.added === 1 ? 'note' : 'notes'}`}
          </button>
        </>
      }
    >
      <div className="import-stats">
        <div className={`import-stat${stats.added > 0 ? ' is-good' : ''}`}>
          <span className="import-stat-icon" aria-hidden="true">
            <FileText size={16} />
          </span>
          <span className="import-stat-value">{stats.added}</span>
          <span className="import-stat-label">
            {stats.added === 1 ? 'note will be added' : 'notes will be added'}
          </span>
        </div>
        <div className="import-stat">
          <span className="import-stat-icon" aria-hidden="true">
            <Copy size={16} />
          </span>
          <span className="import-stat-value">{stats.duplicates}</span>
          <span className="import-stat-label">
            {stats.duplicates === 1 ? 'duplicate skipped' : 'duplicates skipped'}
          </span>
        </div>
        <div className={`import-stat${stats.invalid > 0 ? ' is-warn' : ''}`}>
          <span className="import-stat-icon" aria-hidden="true">
            <FileWarning size={16} />
          </span>
          <span className="import-stat-value">{stats.invalid}</span>
          <span className="import-stat-label">
            {stats.invalid === 1 ? 'unreadable item skipped' : 'unreadable items skipped'}
          </span>
        </div>
      </div>

      {(stats.newFolders > 0 || stats.newTags > 0) && (
        <div className="import-new">
          {stats.newFolders > 0 && (
            <span className="import-new-chip">
              <FolderPlus size={14} aria-hidden="true" />
              {stats.newFolders} new {stats.newFolders === 1 ? 'folder' : 'folders'}
            </span>
          )}
          {stats.newTags > 0 && (
            <span className="import-new-chip">
              <TagIcon size={14} aria-hidden="true" />
              {stats.newTags} new {stats.newTags === 1 ? 'tag' : 'tags'}
            </span>
          )}
        </div>
      )}

      {notes.length > 0 ? (
        <>
          <div className="import-list-head">
            <span>Notes to add</span>
            <span>
              {notes.length > 8 ? `Showing 8 of ${notes.length}` : `${notes.length} total`}
            </span>
          </div>
          <ul className="import-list">
            {notes.slice(0, 8).map((note) => (
              <li key={note.id} className="import-item">
                <span className={`import-item-icon${note.trashedAt !== null ? ' is-trash' : ''}`} aria-hidden="true">
                  <FileText size={15} />
                </span>
                <span className="import-item-text">
                  <span className={`import-item-title${note.title.trim() ? '' : ' is-untitled'}`}>
                    {displayTitle(note.title)}
                  </span>
                  <span className="import-item-meta">
                    Edited {formatEdited(note.updatedAt)}
                    {note.trashedAt !== null ? ' · in Trash' : ''}
                    {note.archived ? ' · archived' : ''}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {notes.length > 8 && (
            <p className="import-more">…and {notes.length - 8} more {notes.length - 8 === 1 ? 'note' : 'notes'}.</p>
          )}
          <p className="import-summary-line">
            <CircleCheck size={15} aria-hidden="true" />
            {folders.length + tags.length > 0
              ? 'Folders and tags are matched to yours by name, and new ones are created only if needed.'
              : 'Folders and tags are matched to yours by name.'}
          </p>
        </>
      ) : (
        <div className="notice notice-neutral" role="status">
          <p>
            Nothing new to import — {stats.duplicates === 1 ? 'the only note in this backup is' : 'every note in this backup is'}{' '}
            already in your library.
            {stats.invalid > 0 ? ' Some unreadable items were skipped.' : ''}
          </p>
        </div>
      )}
    </Modal>
  );
}
