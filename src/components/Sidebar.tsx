import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Archive,
  Ellipsis,
  Folder,
  HardDrive,
  History,
  NotebookText,
  PanelLeftClose,
  Pencil,
  Pin,
  Plus,
  Settings,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { computeCounts, viewsEqual } from '../lib/selectors';
import { estimateDataSize, formatBytes } from '../lib/text';
import { tagColor } from '../lib/colors';
import { MOD_KEY } from '../lib/platform';
import {
  confirmDeleteFolder,
  confirmDeleteTag,
  promptCreateFolder,
  promptCreateTag,
  promptRenameFolder,
  promptRenameTag,
} from '../lib/uiActions';
import type { Folder as FolderType, Tag as TagType, View } from '../lib/types';
import { Logo } from './Logo';
import { Menu, type MenuItemDef } from './Menu';
import { ThemeSwitch } from './ThemeSwitch';

interface NavButtonProps {
  icon: ReactNode;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}

function NavButton({ icon, label, count, active, onClick }: NavButtonProps) {
  return (
    <button
      type="button"
      className={`nav-item${active ? ' is-active' : ''}`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      title={label}
    >
      <span className="nav-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="nav-label">{label}</span>
      {typeof count === 'number' && count > 0 && <span className="nav-count">{count}</span>}
    </button>
  );
}

function RowMenu({ ariaLabel, items, width = 190 }: { ariaLabel: string; items: MenuItemDef[]; width?: number }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn icon-btn-xs nav-row-menu"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Ellipsis size={15} />
      </button>
      <Menu
        anchorRef={buttonRef}
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        align="end"
        width={width}
        ariaLabel={ariaLabel}
      />
    </>
  );
}

function FolderRow({ folder, count, active }: { folder: FolderType; count: number; active: boolean }) {
  const setView = useAppStore((state) => state.setView);
  const target: View = { type: 'folder', id: folder.id };
  const items: MenuItemDef[] = [
    { key: 'rename', label: 'Rename', icon: <Pencil size={15} />, onSelect: () => void promptRenameFolder(folder) },
    {
      key: 'delete',
      label: 'Delete folder',
      icon: <Trash2 size={15} />,
      danger: true,
      onSelect: () => void confirmDeleteFolder(folder),
    },
  ];
  return (
    <li className="nav-row">
      <NavButton
        icon={<Folder size={17} />}
        label={folder.name}
        count={count}
        active={active}
        onClick={() => setView(target)}
      />
      <RowMenu ariaLabel={`Options for folder ${folder.name}`} items={items} />
    </li>
  );
}

function TagRow({ tag, count, active }: { tag: TagType; count: number; active: boolean }) {
  const setView = useAppStore((state) => state.setView);
  const target: View = { type: 'tag', id: tag.id };
  const items: MenuItemDef[] = [
    { key: 'rename', label: 'Rename', icon: <Pencil size={15} />, onSelect: () => void promptRenameTag(tag) },
    {
      key: 'delete',
      label: 'Delete tag',
      icon: <Trash2 size={15} />,
      danger: true,
      onSelect: () => void confirmDeleteTag(tag),
    },
  ];
  return (
    <li className="nav-row">
      <button
        type="button"
        className={`nav-item${active ? ' is-active' : ''}`}
        onClick={() => setView(target)}
        aria-current={active ? 'page' : undefined}
        title={`Tag: ${tag.name}`}
      >
        <span className="nav-icon" aria-hidden="true">
          <span className="tag-dot" style={{ background: tagColor(tag.name) }} />
        </span>
        <span className="nav-label">{tag.name}</span>
        {count > 0 && <span className="nav-count">{count}</span>}
      </button>
      <RowMenu ariaLabel={`Options for tag ${tag.name}`} items={items} />
    </li>
  );
}

/**
 * Navigation sidebar. On wide screens it sits inline and can be collapsed;
 * on smaller screens it lives inside a slide-out drawer.
 */
export function Sidebar({ isInline }: { isInline: boolean }) {
  const folders = useAppStore((state) => state.folders);
  const tags = useAppStore((state) => state.tags);
  const notes = useAppStore((state) => state.notes);
  const view = useAppStore((state) => state.view);
  const setView = useAppStore((state) => state.setView);
  const createNote = useAppStore((state) => state.createNote);
  const setSidebarDrawer = useAppStore((state) => state.setSidebarDrawer);
  const toggleSidebarCollapsed = useAppStore((state) => state.toggleSidebarCollapsed);
  const openSettings = useAppStore((state) => state.openSettings);

  const counts = useMemo(() => computeCounts(notes), [notes]);
  const sortedFolders = useMemo(
    () => [...folders].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [folders],
  );
  const sortedTags = useMemo(
    () => [...tags].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [tags],
  );
  const totalNotes = Object.keys(notes).length;
  const dataSize = useMemo(() => estimateDataSize({ notes, folders, tags }), [notes, folders, tags]);

  return (
    <aside className="sidebar" aria-label="Sidebar">
      <div className="sidebar-head">
        <div className="brand">
          <Logo size={28} />
          <span className="brand-name">Notepad</span>
        </div>
        <button
          type="button"
          className="icon-btn sidebar-collapse"
          onClick={() => (isInline ? toggleSidebarCollapsed() : setSidebarDrawer(false))}
          aria-label={isInline ? 'Collapse sidebar' : 'Close navigation'}
          title={isInline ? 'Collapse sidebar' : 'Close'}
        >
          {isInline ? <PanelLeftClose size={18} /> : <X size={18} />}
        </button>
      </div>

      <div className="sidebar-action">
        <button type="button" className="btn btn-primary btn-new-note" onClick={() => createNote()}>
          <Plus size={17} aria-hidden="true" />
          <span>New note</span>
          <kbd className="kbd kbd-on-accent">{MOD_KEY} N</kbd>
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Views, folders and tags">
        <div className="nav-group">
          <NavButton
            icon={<NotebookText size={17} />}
            label="All Notes"
            count={counts.all}
            active={viewsEqual(view, { type: 'all' })}
            onClick={() => setView({ type: 'all' })}
          />
          <NavButton
            icon={<Pin size={17} />}
            label="Pinned"
            count={counts.pinned}
            active={viewsEqual(view, { type: 'pinned' })}
            onClick={() => setView({ type: 'pinned' })}
          />
          <NavButton
            icon={<History size={17} />}
            label="Recently edited"
            active={viewsEqual(view, { type: 'recent' })}
            onClick={() => setView({ type: 'recent' })}
          />
        </div>

        <section className="nav-section" aria-label="Folders">
          <div className="nav-heading">
            <span className="nav-heading-label">
              <Folder size={12} aria-hidden="true" />
              Folders
            </span>
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              aria-label="New folder"
              title="New folder"
              onClick={() => void promptCreateFolder()}
            >
              <Plus size={15} />
            </button>
          </div>
          {sortedFolders.length === 0 ? (
            <p className="nav-empty">No folders yet</p>
          ) : (
            <ul className="nav-rows">
              {sortedFolders.map((folder) => (
                <FolderRow
                  key={folder.id}
                  folder={folder}
                  count={counts.folders[folder.id] ?? 0}
                  active={view.type === 'folder' && view.id === folder.id}
                />
              ))}
            </ul>
          )}
        </section>

        <section className="nav-section" aria-label="Tags">
          <div className="nav-heading">
            <span className="nav-heading-label">
              <Tags size={12} aria-hidden="true" />
              Tags
            </span>
            <button
              type="button"
              className="icon-btn icon-btn-xs"
              aria-label="New tag"
              title="New tag"
              onClick={() => void promptCreateTag()}
            >
              <Plus size={15} />
            </button>
          </div>
          {sortedTags.length === 0 ? (
            <p className="nav-empty">No tags yet</p>
          ) : (
            <ul className="nav-rows">
              {sortedTags.map((tag) => (
                <TagRow
                  key={tag.id}
                  tag={tag}
                  count={counts.tags[tag.id] ?? 0}
                  active={view.type === 'tag' && view.id === tag.id}
                />
              ))}
            </ul>
          )}
        </section>

        <div className="nav-group nav-group-end">
          <NavButton
            icon={<Archive size={17} />}
            label="Archive"
            count={counts.archive}
            active={viewsEqual(view, { type: 'archive' })}
            onClick={() => setView({ type: 'archive' })}
          />
          <NavButton
            icon={<Trash2 size={17} />}
            label="Trash"
            count={counts.trash}
            active={viewsEqual(view, { type: 'trash' })}
            onClick={() => setView({ type: 'trash' })}
          />
        </div>
      </nav>

      <div className="sidebar-foot">
        <div className="storage-card" title="Your notes are stored in this browser using IndexedDB.">
          <HardDrive size={16} aria-hidden="true" />
          <div className="storage-info">
            <span className="storage-title">On this device</span>
            <span className="storage-detail">
              {totalNotes} {totalNotes === 1 ? 'note' : 'notes'} · {formatBytes(dataSize)}
            </span>
          </div>
        </div>
        <ThemeSwitch />
        <button
          type="button"
          className="nav-item sidebar-settings"
          aria-haspopup="dialog"
          onClick={() => {
            setSidebarDrawer(false);
            openSettings(true);
          }}
        >
          <span className="nav-icon" aria-hidden="true">
            <Settings size={17} />
          </span>
          <span className="nav-label">Settings</span>
        </button>
      </div>
    </aside>
  );
}
