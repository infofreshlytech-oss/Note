import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDownUp,
  Check,
  ChevronDown,
  Folder,
  FolderOpen,
  History,
  LayoutGrid,
  LayoutList,
  Menu as MenuIcon,
  NotebookPen,
  PanelLeftOpen,
  Pin,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  getViewMeta,
  getVisibleNotes,
  type ViewMeta,
} from '../lib/selectors';
import {
  collapseWhitespace,
  displayTitle,
  formatFullDate,
  formatListDate,
  getSearchTerms,
} from '../lib/text';
import { tagColor } from '../lib/colors';
import { MOD_KEY } from '../lib/platform';
import { WIDE_QUERY, useMediaQuery } from '../hooks/useMediaQuery';
import { confirmEmptyTrash, importBackupFromPicker } from '../lib/uiActions';
import type { Note, SortBy, Tag as TagType, View } from '../lib/types';
import { EmptyState } from './EmptyState';
import { Highlighted } from './Highlighted';
import { Menu, type MenuItemDef } from './Menu';

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'updated-desc', label: 'Recently edited' },
  { value: 'created-asc', label: 'Oldest first' },
  { value: 'title-asc', label: 'Alphabetical' },
];

function buildPreview(text: string, terms: string[]): string {
  const clean = collapseWhitespace(text);
  if (!clean) return '';
  if (terms.length === 0) return clean.length > 280 ? `${clean.slice(0, 280)}…` : clean;
  const lower = clean.toLowerCase();
  let index = -1;
  for (const term of terms) {
    const found = lower.indexOf(term);
    if (found >= 0 && (index === -1 || found < index)) index = found;
  }
  if (index === -1 || index < 90) return clean.length > 280 ? `${clean.slice(0, 280)}…` : clean;
  const start = Math.max(0, index - 60);
  const slice = clean.slice(start, start + 280);
  return `${start > 0 ? '…' : ''}${slice}${start + 280 < clean.length ? '…' : ''}`;
}

function SortMenu() {
  const sortBy = useAppStore((state) => state.settings.sortBy);
  const setSort = useAppStore((state) => state.setSort);
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const current = SORT_OPTIONS.find((option) => option.value === sortBy) ?? SORT_OPTIONS[0];

  const items: MenuItemDef[] = SORT_OPTIONS.map((option) => ({
    key: option.value,
    label: option.label,
    icon: option.value === sortBy ? <Check size={15} /> : undefined,
    onSelect: () => setSort(option.value),
  }));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="sort-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Sort notes: ${current.label}`}
        title={`Sort: ${current.label}`}
        onClick={() => setOpen((value) => !value)}
      >
        <ArrowDownUp size={14} aria-hidden="true" />
        <span className="sort-label">{current.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <Menu
        anchorRef={buttonRef}
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        align="end"
        width={200}
        ariaLabel="Sort notes"
      />
    </>
  );
}

interface NoteItemProps {
  note: Note;
  active: boolean;
  terms: string[];
  folderName: string | null;
  tags: TagType[];
  hideFolder: boolean;
  showTags: boolean;
  onOpen: (id: string) => void;
}

function NoteListItem({ note, active, terms, folderName, tags, hideFolder, showTags, onOpen }: NoteItemProps) {
  const title = displayTitle(note.title);
  const preview = buildPreview(note.plainText, terms);
  const trashed = note.trashedAt !== null;
  const date = trashed
    ? `Deleted ${formatListDate(note.trashedAt as number)}`
    : formatListDate(note.updatedAt);
  const dateTitle = trashed
    ? `Deleted ${formatFullDate(note.trashedAt as number)}`
    : `Last edited ${formatFullDate(note.updatedAt)}`;
  const visibleTags = showTags ? tags.slice(0, 2) : [];
  const extraTags = showTags ? tags.length - visibleTags.length : 0;
  const labels = (folderName && !hideFolder) || visibleTags.length > 0 || extraTags > 0;

  return (
    <li>
      <button
        type="button"
        className={`note-item${active ? ' is-active' : ''}`}
        onClick={() => onOpen(note.id)}
        aria-current={active ? 'true' : undefined}
      >
        <span className="note-item-head">
          <span className={`note-item-title${note.title.trim() ? '' : ' is-untitled'}`}>
            <Highlighted text={title} terms={terms} />
          </span>
          {note.pinned && !trashed && (
            <span className="pin-mark" title="Pinned">
              <Pin size={13} fill="currentColor" aria-hidden="true" />
              <span className="sr-only">Pinned</span>
            </span>
          )}
        </span>
        {preview && (
          <span className="note-item-preview">
            <Highlighted text={preview} terms={terms} />
          </span>
        )}
        <span className="note-item-meta">
          <span className="note-item-labels">
            {labels && folderName && !hideFolder && (
              <span className="meta-chip">
                <Folder size={11} aria-hidden="true" />
                {folderName}
              </span>
            )}
            {visibleTags.map((tag) => (
              <span key={tag.id} className="meta-chip">
                <span className="tag-dot" style={{ background: tagColor(tag.name) }} aria-hidden="true" />
                {tag.name}
              </span>
            ))}
            {extraTags > 0 && <span className="meta-more">+{extraTags}</span>}
          </span>
          <time className="note-item-date" title={dateTitle} dateTime={new Date(note.trashedAt ?? note.updatedAt).toISOString()}>
            {date}
          </time>
        </span>
      </button>
    </li>
  );
}

function NoteGridCard({ note, active, terms, folderName, tags, hideFolder, showTags, onOpen }: NoteItemProps) {
  const title = displayTitle(note.title);
  const preview = buildPreview(note.plainText, terms);
  const trashed = note.trashedAt !== null;
  const date = trashed
    ? `Deleted ${formatListDate(note.trashedAt as number)}`
    : formatListDate(note.updatedAt);
  const dateTitle = trashed
    ? `Deleted ${formatFullDate(note.trashedAt as number)}`
    : `Last edited ${formatFullDate(note.updatedAt)}`;
  const firstTag = showTags ? tags[0] : undefined;
  const extraTags = showTags ? tags.length - 1 : 0;

  return (
    <div className="note-card-cell" role="listitem">
      <button
        type="button"
        className={`note-card${active ? ' is-active' : ''}`}
        onClick={() => onOpen(note.id)}
        aria-current={active ? 'true' : undefined}
      >
        <span className="note-card-head">
          <span className={`note-card-title${note.title.trim() ? '' : ' is-untitled'}`}>
            <Highlighted text={title} terms={terms} />
          </span>
          {note.pinned && !trashed && (
            <span className="pin-mark" title="Pinned">
              <Pin size={13} fill="currentColor" aria-hidden="true" />
              <span className="sr-only">Pinned</span>
            </span>
          )}
        </span>
        <span className="note-card-preview">
          {preview ? <Highlighted text={preview} terms={terms} /> : <span className="is-placeholder">No additional text</span>}
        </span>
        <span className="note-card-foot">
          {folderName && !hideFolder ? (
            <span className="meta-chip">
              <Folder size={11} aria-hidden="true" />
              {folderName}
            </span>
          ) : firstTag ? (
            <span className="meta-chip">
              <span className="tag-dot" style={{ background: tagColor(firstTag.name) }} aria-hidden="true" />
              {firstTag.name}
            </span>
          ) : (
            <span />
          )}
          {extraTags > 0 && <span className="meta-more">+{extraTags}</span>}
          <time className="note-card-date" title={dateTitle} dateTime={new Date(note.trashedAt ?? note.updatedAt).toISOString()}>
            {date}
          </time>
        </span>
      </button>
    </div>
  );
}

function ViewIcon({ meta }: { meta: ViewMeta }) {
  switch (meta.kind) {
    case 'all':
      return <NotebookPen size={17} aria-hidden="true" />;
    case 'pinned':
      return <Pin size={17} aria-hidden="true" />;
    case 'recent':
      return <History size={17} aria-hidden="true" />;
    case 'folder':
      return <FolderOpen size={17} aria-hidden="true" />;
    case 'tag':
      return <Tag size={17} aria-hidden="true" style={{ color: meta.color }} />;
    case 'archive':
      return <Archive size={17} aria-hidden="true" />;
    case 'trash':
      return <Trash2 size={17} aria-hidden="true" />;
    default:
      return null;
  }
}

interface LibraryEmptyProps {
  view: View;
  meta: ViewMeta;
  query: string;
  onClearSearch: () => void;
  onNewNote: () => void;
}

function LibraryEmpty({ view, meta, query, onClearSearch, onNewNote }: LibraryEmptyProps) {
  const trimmed = query.trim();
  if (trimmed) {
    return (
      <EmptyState
        icon={<Search size={24} />}
        title={`No notes match “${trimmed}”`}
        text="Try different words, or clear the search to see everything in this view."
        actions={
          <button type="button" className="btn btn-secondary" onClick={onClearSearch}>
            Clear search
          </button>
        }
      />
    );
  }

  const newNoteButton = (
    <button type="button" className="btn btn-primary" onClick={onNewNote}>
      <Plus size={16} aria-hidden="true" /> New note
    </button>
  );

  switch (view.type) {
    case 'all':
      return (
        <EmptyState
          icon={<NotebookPen size={24} />}
          title="No notes yet"
          text="Start with a blank note. Everything you write is saved automatically on this device."
          actions={
            <>
              {newNoteButton}
              <button type="button" className="btn btn-secondary" onClick={() => void importBackupFromPicker()}>
                Import backup
              </button>
            </>
          }
        />
      );
    case 'pinned':
      return (
        <EmptyState
          icon={<Pin size={24} />}
          title="No pinned notes"
          text="Pin a note to keep it at the top of your list for quick access."
        />
      );
    case 'recent':
      return (
        <EmptyState
          icon={<History size={24} />}
          title="Nothing here yet"
          text="Notes you create or edit will show up here, newest first."
        />
      );
    case 'folder':
      return (
        <EmptyState
          icon={<FolderOpen size={24} />}
          title="This folder is empty"
          text={`Notes you file under “${meta.title}” will appear here.`}
          actions={newNoteButton}
        />
      );
    case 'tag':
      return (
        <EmptyState
          icon={<Tag size={24} />}
          title={`No notes tagged “${meta.title}”`}
          text="Add this tag to a note with the tag control below its title, and it will show up here."
          actions={newNoteButton}
        />
      );
    case 'archive':
      return (
        <EmptyState
          icon={<Archive size={24} />}
          title="No archived notes"
          text="Archive notes you want to keep but hide from your main list. They stay searchable here."
        />
      );
    case 'trash':
      return (
        <EmptyState
          icon={<Trash2 size={24} />}
          title="Trash is empty"
          text="Deleted notes appear here first, so you can restore them if you change your mind."
        />
      );
    default:
      return null;
  }
}

/** Middle panel: search, sorting and the list / grid of notes for the active view. */
export function Library() {
  const notes = useAppStore((state) => state.notes);
  const folders = useAppStore((state) => state.folders);
  const tags = useAppStore((state) => state.tags);
  const view = useAppStore((state) => state.view);
  const searchQuery = useAppStore((state) => state.searchQuery);
  const selectedNoteId = useAppStore((state) => state.selectedNoteId);
  const sortBy = useAppStore((state) => state.settings.sortBy);
  const viewMode = useAppStore((state) => state.settings.viewMode);
  const sidebarCollapsed = useAppStore((state) => state.settings.sidebarCollapsed);
  const setSearch = useAppStore((state) => state.setSearch);
  const setViewMode = useAppStore((state) => state.setViewMode);
  const selectNote = useAppStore((state) => state.selectNote);
  const createNote = useAppStore((state) => state.createNote);
  const toggleSidebarCollapsed = useAppStore((state) => state.toggleSidebarCollapsed);
  const setSidebarDrawer = useAppStore((state) => state.setSidebarDrawer);
  const isWide = useMediaQuery(WIDE_QUERY);
  const searchRef = useRef<HTMLInputElement>(null);

  const visible = useMemo(
    () => getVisibleNotes({ notes, view, query: searchQuery, sortBy }),
    [notes, view, searchQuery, sortBy],
  );
  const meta = useMemo(() => getViewMeta(view, folders, tags), [view, folders, tags]);
  const terms = useMemo(() => getSearchTerms(searchQuery), [searchQuery]);
  const folderNames = useMemo(() => new Map(folders.map((folder) => [folder.id, folder.name])), [folders]);
  const tagMap = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

  const showToggle = !isWide || sidebarCollapsed;
  const isSearching = searchQuery.trim().length > 0;
  const countLabel = isSearching
    ? `${visible.length} ${visible.length === 1 ? 'result' : 'results'}`
    : `${visible.length} ${visible.length === 1 ? 'note' : 'notes'}`;
  const placeholder = meta.kind === 'all' ? 'Search all notes…' : `Search in ${meta.title}…`;
  const newNoteContext =
    view.type === 'folder' ? { folderId: view.id } : view.type === 'tag' ? { tagIds: [view.id] } : undefined;

  const openNote = (id: string) => selectNote(id);

  const itemProps = (note: Note): NoteItemProps => ({
    note,
    active: note.id === selectedNoteId,
    terms,
    folderName: note.folderId ? (folderNames.get(note.folderId) ?? null) : null,
    tags: note.tagIds.map((tagId) => tagMap.get(tagId)).filter((tag): tag is TagType => tag !== undefined),
    hideFolder: view.type === 'folder',
    showTags: view.type !== 'tag',
    onOpen: openNote,
  });

  return (
    <section className="library-panel" aria-label="Notes list">
      <header className="library-head">
        <div className="library-top">
          {showToggle && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => (isWide ? toggleSidebarCollapsed() : setSidebarDrawer(true))}
              aria-label={isWide ? 'Show sidebar' : 'Open navigation'}
              title={isWide ? 'Show sidebar' : 'Menu'}
            >
              {isWide ? <PanelLeftOpen size={18} /> : <MenuIcon size={19} />}
            </button>
          )}
          <h1 className="library-title" title={meta.title}>
            <span className="library-title-icon" aria-hidden="true">
              <ViewIcon meta={meta} />
            </span>
            <span className="library-title-text">{meta.title}</span>
          </h1>
          <div className="library-top-actions">
            <button
              type="button"
              className="icon-btn icon-btn-accent"
              onClick={() => createNote(newNoteContext)}
              aria-label="New note"
              title={`New note (${MOD_KEY} N)`}
            >
              <Plus size={18} />
            </button>
            <div className="view-toggle" role="group" aria-label="Layout">
              <button
                type="button"
                className={`icon-btn icon-btn-sm${viewMode === 'list' ? ' is-active' : ''}`}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                title="List view"
                onClick={() => setViewMode('list')}
              >
                <LayoutList size={17} />
              </button>
              <button
                type="button"
                className={`icon-btn icon-btn-sm${viewMode === 'grid' ? ' is-active' : ''}`}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                title="Grid view"
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="search-field">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            ref={searchRef}
            id="library-search"
            type="text"
            role="searchbox"
            className="search-input"
            placeholder={placeholder}
            aria-label={placeholder}
            value={searchQuery}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && searchQuery) {
                event.preventDefault();
                event.stopPropagation();
                setSearch('');
              } else if (event.key === 'Enter' && visible.length > 0) {
                event.preventDefault();
                openNote(visible[0].id);
              }
            }}
          />
          {isSearching ? (
            <button
              type="button"
              className="icon-btn icon-btn-xs search-clear"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                setSearch('');
                searchRef.current?.focus();
              }}
            >
              <X size={15} />
            </button>
          ) : (
            <kbd className="kbd search-kbd" aria-hidden="true">
              {MOD_KEY} F
            </kbd>
          )}
        </div>

        <div className="library-sub">
          <span className="library-count" aria-live="polite">
            {countLabel}
          </span>
          <div className="library-sub-actions">
            {view.type === 'trash' && visible.length > 0 && (
              <button type="button" className="text-btn is-danger" onClick={() => void confirmEmptyTrash()}>
                <Trash2 size={14} aria-hidden="true" />
                Empty trash
              </button>
            )}
            <SortMenu />
          </div>
        </div>
      </header>

      <div className={`library-body${viewMode === 'grid' && visible.length > 0 ? ' is-grid' : ''}`}>
        {visible.length === 0 ? (
          <LibraryEmpty
            view={view}
            meta={meta}
            query={searchQuery}
            onClearSearch={() => {
              setSearch('');
              searchRef.current?.focus();
            }}
            onNewNote={() => createNote(newNoteContext)}
          />
        ) : viewMode === 'grid' ? (
          <div className="notes-grid" role="list" aria-label={meta.title}>
            {visible.map((note) => (
              <NoteGridCard key={note.id} {...itemProps(note)} />
            ))}
          </div>
        ) : (
          <ul className="notes-list" aria-label={meta.title}>
            {visible.map((note) => (
              <NoteListItem key={note.id} {...itemProps(note)} />
            ))}
          </ul>
        )}
      </div>

      {view.type === 'trash' && visible.length > 0 && (
        <footer className="library-footnote">
          <Trash2 size={13} aria-hidden="true" />
          Notes stay in Trash until you delete them permanently.
        </footer>
      )}
    </section>
  );
}
