import { NotebookPen, Plus } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { NoteEditor } from './NoteEditor';

/** Right-hand pane: the open note, or a calm placeholder when nothing is selected. */
export function EditorPane() {
  const note = useAppStore((state) => (state.selectedNoteId ? state.notes[state.selectedNoteId] : undefined));
  const createNote = useAppStore((state) => state.createNote);

  return (
    <section className="editor-slot" aria-label="Editor">
      {note ? (
        <NoteEditor key={note.id} note={note} />
      ) : (
        <div className="editor-empty">
          <div className="empty-state empty-lg">
            <div className="empty-icon" aria-hidden="true">
              <NotebookPen size={26} />
            </div>
            <h2 className="empty-title">Nothing open</h2>
            <p className="empty-text">
              Choose a note from the list to read or keep writing — or start a fresh page.
            </p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => createNote()}>
                <Plus size={16} aria-hidden="true" />
                New note
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
