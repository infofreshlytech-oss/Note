import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Pin,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { setEditorBridge } from '../../lib/editorBridge';
import { getTextStats, formatEdited, formatNumber, plainTextFromDoc } from '../../lib/text';
import { confirmDeleteForever } from '../../lib/uiActions';
import { MOD_KEY } from '../../lib/platform';
import type { Note } from '../../lib/types';
import { EditorToolbar } from './EditorToolbar';
import { NoteMetaBar } from './NoteMeta';
import { NoteMenu } from './NoteMenu';
import { SaveIndicator } from './SaveIndicator';

const SAVE_DELAY = 600;

/**
 * Moves the caret to the start or end of the note. TipTap's `focus` command
 * waits for the next animation frame before focusing the DOM, which lets the
 * first characters typed right after pressing Enter land in the title field.
 * Focusing the editor synchronously first closes that gap; the command then
 * places the caret and scrolls it into view.
 */
function focusEditorAt(editor: Editor, position: 'start' | 'end'): void {
  if (editor.isDestroyed) return;
  if (!editor.view.hasFocus()) editor.view.dom.focus({ preventScroll: true });
  editor.commands.focus(position);
}

/** Opens links only when the user holds Ctrl/Cmd and clicks them. */
function handleEditorClick(event: MouseEvent): boolean {
  const target = event.target instanceof HTMLElement ? event.target : null;
  const anchor = target?.closest<HTMLAnchorElement>('a[href]');
  if (!anchor) return false;
  const href = anchor.getAttribute('href') ?? '';
  if ((event.metaKey || event.ctrlKey) && /^(https?:|mailto:|tel:)/i.test(href)) {
    event.preventDefault();
    window.open(href, '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}

/**
 * The editable note surface: header actions, title, folder/tags, formatting
 * toolbar, TipTap editor and save status. Mounted with `key={note.id}` so
 * each note gets a fresh editor instance and undo history.
 */
export function NoteEditor({ note }: { note: Note }) {
  const readOnly = note.trashedAt !== null;
  const noteId = note.id;

  const [title, setTitle] = useState(note.title);
  const [counts, setCounts] = useState(() => getTextStats(note.plainText));

  const titleRef = useRef(note.title);
  const titleElRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const timerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);

  const togglePin = useAppStore((state) => state.togglePin);
  const setArchived = useAppStore((state) => state.setArchived);
  const restoreNote = useAppStore((state) => state.restoreNote);
  const setMobilePane = useAppStore((state) => state.setMobilePane);

  /* ------------------------------ Saving ------------------------------ */

  const doSave = useCallback(
    (force = false) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (!force && !dirtyRef.current) return;
      const editor = editorRef.current;
      if (!editor || editor.isDestroyed) return;
      const store = useAppStore.getState();
      const existing = store.notes[noteId];
      if (!existing || existing.trashedAt !== null) return;
      dirtyRef.current = false;
      const content = editor.getJSON();
      store.updateNoteContent(noteId, {
        title: titleRef.current.replace(/[\r\n]+/g, ' ').trim(),
        content,
        plainText: plainTextFromDoc(content),
      });
    },
    [noteId],
  );

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    useAppStore.getState().markSaving();
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      doSave();
    }, SAVE_DELAY);
  }, [doSave]);

  // Flush pending edits when the note is closed, switched, or the page is hidden.
  useEffect(() => {
    setEditorBridge({
      flush: () => doSave(),
      saveNow: () => doSave(true),
    });
    return () => {
      setEditorBridge(null);
      doSave();
    };
  }, [doSave]);

  /* ------------------------------ Editor ------------------------------ */

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: 'Start writing…' }),
    ],
    content: note.content,
    editable: !readOnly,
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: 'tiptap',
        'aria-label': 'Note content',
        spellcheck: 'true',
      },
      handleClick: (_view, _pos, event) => handleEditorClick(event),
    },
    onUpdate: ({ editor: current }) => {
      setCounts(getTextStats(current.getText()));
      scheduleSave();
    },
  });

  useEffect(() => {
    editorRef.current = editor;
    // `useEditor` creates the instance after the first render, so refresh the
    // counts from the live document once it exists.
    if (editor && !editor.isDestroyed) setCounts(getTextStats(editor.getText()));
    return () => {
      editorRef.current = null;
    };
  }, [editor]);

  useEffect(() => {
    // `false` keeps this in sync without emitting an update, which would
    // otherwise schedule a save (and bump `updatedAt`) every time a note opens.
    editor.setEditable(!readOnly, false);
  }, [editor, readOnly]);

  /* ------------------------------ Title ------------------------------- */

  const resizeTitle = useCallback(() => {
    const element = titleElRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, []);

  useLayoutEffect(() => {
    resizeTitle();
  }, [title, resizeTitle]);

  useEffect(() => {
    window.addEventListener('resize', resizeTitle);
    let cancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) resizeTitle();
      });
    }
    return () => {
      cancelled = true;
      window.removeEventListener('resize', resizeTitle);
    };
  }, [resizeTitle]);

  // A brand-new, completely empty note starts ready to type in.
  useEffect(() => {
    if (!readOnly && note.title === '' && note.plainText === '' && titleElRef.current) {
      titleElRef.current.focus({ preventScroll: true });
    }
    // Only on mount; the component is keyed by note id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    titleRef.current = value;
    if (!readOnly) scheduleSave();
  };

  /* ------------------------------ Render ------------------------------ */

  const wordLabel = counts.words === 1 ? '1 word' : `${formatNumber(counts.words)} words`;
  const charLabel = counts.characters === 1 ? '1 character' : `${formatNumber(counts.characters)} characters`;

  return (
    <div className={`editor-pane${readOnly ? ' is-readonly' : ''}`} data-note-id={note.id}>
      <header className="editor-topbar">
        <button
          type="button"
          className="icon-btn editor-back"
          onClick={() => setMobilePane('list')}
          aria-label="Back to notes"
          title="Back to notes"
        >
          <ArrowLeft size={19} />
        </button>

        <div className="editor-topbar-status">
          {readOnly ? (
            <span className="pill pill-trash">
              <Trash2 size={13} aria-hidden="true" />
              In Trash
            </span>
          ) : note.archived ? (
            <span className="pill pill-archive">
              <Archive size={13} aria-hidden="true" />
              Archived
            </span>
          ) : null}
        </div>

        <div className="editor-topbar-actions">
          {readOnly ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm editor-restore-btn"
                onClick={() => restoreNote(note.id)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Restore</span>
              </button>
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                aria-label="Delete permanently"
                title="Delete permanently"
                onClick={() => void confirmDeleteForever(note)}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span className="editor-delete-label">Delete permanently</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`icon-btn${note.pinned ? ' is-active' : ''}`}
                aria-pressed={note.pinned}
                aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                title={note.pinned ? 'Unpin note' : 'Pin note'}
                onClick={() => togglePin(note.id)}
              >
                <Pin size={18} fill={note.pinned ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className={`icon-btn${note.archived ? ' is-active' : ''}`}
                aria-label={note.archived ? 'Restore from archive' : 'Archive note'}
                title={note.archived ? 'Restore from archive' : 'Archive note'}
                onClick={() => setArchived(note.id, !note.archived)}
              >
                {note.archived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
              </button>
              <NoteMenu note={note} />
            </>
          )}
        </div>
      </header>

      <div className="editor-scroll">
        <div className="editor-page">
          <textarea
            ref={titleElRef}
            className="note-title"
            rows={1}
            value={title}
            readOnly={readOnly}
            placeholder="Untitled Note"
            aria-label="Note title"
            autoComplete="off"
            spellCheck
            onChange={(event) => handleTitleChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (editor) {
                  focusEditorAt(editor, 'start');
                }
              }
            }}
          />

          {!readOnly && <NoteMetaBar note={note} />}

          {!readOnly && (
            <div className="toolbar-sticky">
              <EditorToolbar editor={editor} />
            </div>
          )}

          <EditorContent
            editor={editor}
            className="editor-content"
            onMouseDown={(event) => {
              // Clicking the empty space below the note puts the cursor at the end.
              if (event.target === event.currentTarget && !readOnly && editor) {
                event.preventDefault();
                focusEditorAt(editor, 'end');
              }
            }}
          />
        </div>
      </div>

      <footer className="editor-foot">
        {readOnly ? (
          <span className="editor-foot-note">This note is in Trash. Restore it to make changes.</span>
        ) : (
          <span className="editor-stats">
            {wordLabel} · {charLabel}
          </span>
        )}
        <span className="editor-foot-right">
          {!readOnly && <SaveIndicator />}
          {!readOnly && (
            <span className="editor-edited" title={`Last edited ${new Date(note.updatedAt).toLocaleString()}`}>
              Edited {formatEdited(note.updatedAt)}
            </span>
          )}
          {!readOnly && (
            <kbd className="kbd editor-save-kbd" aria-hidden="true">
              {MOD_KEY} S
            </kbd>
          )}
        </span>
      </footer>
    </div>
  );
}
