import { useRef, useState } from 'react';
import { Copy, Ellipsis, FileDown, FileText, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { flushActiveEditor } from '../../lib/editorBridge';
import { copyNoteAsText, exportNote } from '../../lib/exportActions';
import type { Note } from '../../lib/types';
import { Menu, type MenuItemDef } from '../Menu';

/** The "more options" menu in the editor header. */
export function NoteMenu({ note }: { note: Note }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const trashed = note.trashedAt !== null;

  // Always export / copy / duplicate the very latest content, including edits
  // that are still waiting for the autosave debounce.
  const latestNote = (): Note => {
    flushActiveEditor();
    return useAppStore.getState().notes[note.id] ?? note;
  };

  const items: MenuItemDef[] = [];

  if (!trashed) {
    items.push({
      key: 'duplicate',
      label: 'Duplicate note',
      icon: <Copy size={15} />,
      onSelect: () => {
        flushActiveEditor();
        useAppStore.getState().duplicateNote(note.id);
      },
    });
  }

  items.push(
    {
      key: 'export-md',
      label: 'Export as Markdown',
      icon: <FileDown size={15} />,
      onSelect: () => exportNote(latestNote(), 'md'),
    },
    {
      key: 'export-txt',
      label: 'Export as plain text',
      icon: <FileText size={15} />,
      onSelect: () => exportNote(latestNote(), 'txt'),
    },
    {
      key: 'copy-text',
      label: 'Copy as text',
      icon: <Copy size={15} />,
      onSelect: () => void copyNoteAsText(latestNote()),
    },
  );

  if (!trashed) {
    items.push(
      { key: 'sep', separator: true },
      {
        key: 'trash',
        label: 'Move to Trash',
        icon: <Trash2 size={15} />,
        danger: true,
        onSelect: () => {
          flushActiveEditor();
          useAppStore.getState().trashNote(note.id);
        },
      },
    );
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn"
        aria-label="More options"
        title="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Ellipsis size={18} />
      </button>
      <Menu
        anchorRef={buttonRef}
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        align="end"
        width={238}
        ariaLabel="Note options"
      />
    </>
  );
}
