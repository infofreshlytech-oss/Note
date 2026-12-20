import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ChevronDown, Folder, FolderPlus, Plus, Search, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { tagColor } from '../../lib/colors';
import { assignNewTag, promptCreateFolder } from '../../lib/uiActions';
import type { Note, Tag } from '../../lib/types';
import { FloatingPanel } from '../Floating';
import { Menu, type MenuItemDef } from '../Menu';

function FolderPicker({ note }: { note: Note }) {
  const folders = useAppStore((state) => state.folders);
  const moveNoteToFolder = useAppStore((state) => state.moveNoteToFolder);
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const current = note.folderId ? (folders.find((folder) => folder.id === note.folderId) ?? null) : null;
  const sorted = useMemo(
    () => [...folders].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [folders],
  );

  const items: MenuItemDef[] = [
    {
      key: 'unfiled',
      label: 'Unfiled',
      icon: <Folder size={15} />,
      selected: note.folderId === null,
      onSelect: () => moveNoteToFolder(note.id, null),
    },
    ...sorted.map<MenuItemDef>((folder) => ({
      key: folder.id,
      label: folder.name,
      icon: <Folder size={15} />,
      selected: note.folderId === folder.id,
      onSelect: () => moveNoteToFolder(note.id, folder.id),
    })),
    { key: 'sep', separator: true },
    {
      key: 'new-folder',
      label: 'New folder…',
      icon: <FolderPlus size={15} />,
      onSelect: () => {
        void (async () => {
          const folder = await promptCreateFolder();
          if (folder) useAppStore.getState().moveNoteToFolder(note.id, folder.id);
        })();
      },
    },
  ];

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="meta-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Folder: ${current ? current.name : 'Unfiled'}. Change folder`}
        title="Move to folder"
        onClick={() => setOpen((value) => !value)}
      >
        <Folder size={15} aria-hidden="true" />
        <span className="meta-btn-label">{current ? current.name : 'Unfiled'}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <Menu
        anchorRef={buttonRef}
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        align="start"
        width={224}
        ariaLabel="Move note to folder"
      />
    </>
  );
}

function TagPicker({ note }: { note: Note }) {
  const tags = useAppStore((state) => state.tags);
  const addTagToNote = useAppStore((state) => state.addTagToNote);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const assigned = new Set(note.tagIds);
  const available = tags.filter((tag) => !assigned.has(tag.id));
  const rawQuery = query
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^#+/, '')
    .trim();
  const needle = rawQuery.toLowerCase();
  const filtered = needle ? available.filter((tag) => tag.name.toLowerCase().includes(needle)) : available;
  const alreadyExists = needle.length > 0 && tags.some((tag) => tag.name.toLowerCase() === needle);
  const canCreate = rawQuery.length > 0 && rawQuery.length <= 30 && !alreadyExists;

  const focusInput = () => {
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const assign = (tagId: string) => {
    addTagToNote(note.id, tagId);
    setQuery('');
    focusInput();
  };

  const create = () => {
    if (!canCreate) return;
    const tag = assignNewTag(note.id, rawQuery);
    if (tag) {
      setQuery('');
      focusInput();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!rawQuery) return;
    const exact = filtered.find((tag) => tag.name.toLowerCase() === needle);
    if (exact) assign(exact.id);
    else if (filtered.length === 1) assign(filtered[0].id);
    else if (canCreate) create();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="meta-btn meta-btn-add"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Add a tag"
        title="Add a tag"
        onClick={() => {
          if (open) close();
          else {
            setQuery('');
            setOpen(true);
          }
        }}
      >
        <Plus size={14} aria-hidden="true" />
        <span className="meta-btn-label">Tag</span>
      </button>
      <FloatingPanel
        anchorRef={buttonRef}
        open={open}
        onClose={close}
        align="start"
        className="picker-panel"
        ariaLabel="Add a tag"
      >
        <div className="picker-search">
          <Search size={14} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="picker-input"
            placeholder="Find or create a tag…"
            value={query}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            aria-label="Find or create a tag"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        <div className="picker-list" role="listbox" aria-label="Tags" aria-multiselectable="true">
          {filtered.map((tag: Tag) => (
            <button
              key={tag.id}
              type="button"
              role="option"
              aria-selected={false}
              className="picker-option"
              onClick={() => assign(tag.id)}
            >
              <span className="tag-dot" style={{ background: tagColor(tag.name) }} aria-hidden="true" />
              <span className="picker-option-label">{tag.name}</span>
              <Plus size={14} className="picker-option-trail" aria-hidden="true" />
            </button>
          ))}
          {canCreate && (
            <button type="button" role="option" aria-selected={false} className="picker-option is-create" onClick={create}>
              <span className="picker-create-icon" aria-hidden="true">
                <Plus size={12} />
              </span>
              <span className="picker-option-label">
                Create “{rawQuery}”
              </span>
            </button>
          )}
          {filtered.length === 0 && !canCreate && (
            <p className="picker-empty">
              {tags.length === 0
                ? 'No tags yet. Type a name above to create your first one.'
                : available.length === 0
                  ? 'Every tag is already on this note.'
                  : 'This tag is already on this note.'}
            </p>
          )}
        </div>
      </FloatingPanel>
    </>
  );
}

/** Folder selector and tag chips shown beneath the note title. */
export function NoteMetaBar({ note }: { note: Note }) {
  const tags = useAppStore((state) => state.tags);
  const removeTagFromNote = useAppStore((state) => state.removeTagFromNote);

  const noteTags = note.tagIds
    .map((tagId) => tags.find((tag) => tag.id === tagId))
    .filter((tag): tag is Tag => tag !== undefined);

  return (
    <div className="note-meta" aria-label="Folder and tags">
      <FolderPicker note={note} />
      {noteTags.length > 0 && <span className="note-meta-divider" aria-hidden="true" />}
      {noteTags.map((tag) => (
        <span
          key={tag.id}
          className="tag-chip"
          style={{ '--tag-color': tagColor(tag.name) } as CSSProperties}
        >
          <span className="tag-dot" aria-hidden="true" />
          <span className="tag-chip-name">{tag.name}</span>
          <button
            type="button"
            className="tag-chip-remove"
            aria-label={`Remove tag ${tag.name}`}
            title={`Remove tag ${tag.name}`}
            onClick={() => removeTagFromNote(note.id, tag.id)}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </span>
      ))}
      <TagPicker note={note} />
    </div>
  );
}
