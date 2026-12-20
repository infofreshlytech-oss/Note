import { useAppStore } from '../store/useAppStore';
import { backupFileName, createBackup, noteExportFileName, serializeBackup } from './backup';
import { copyText, downloadFile } from './files';
import { displayTitle, noteToMarkdown, noteToTxt } from './text';
import type { Note } from './types';

/** Downloads a single note as Markdown or plain text. */
export function exportNote(note: Note, format: 'md' | 'txt'): void {
  const filename = noteExportFileName(note, format);
  if (format === 'md') {
    downloadFile(filename, noteToMarkdown(note), 'text/markdown;charset=utf-8');
  } else {
    downloadFile(filename, noteToTxt(note), 'text/plain;charset=utf-8');
  }
  useAppStore.getState().toast(`Exported “${filename}”`, { tone: 'success' });
}

/** Copies a note's title and text to the clipboard. */
export async function copyNoteAsText(note: Note): Promise<void> {
  const store = useAppStore.getState();
  const body = note.plainText.trim();
  const text = body ? `${displayTitle(note.title)}\n\n${body}` : displayTitle(note.title);
  const ok = await copyText(text);
  store.toast(ok ? 'Note copied to clipboard' : "Couldn't copy — your browser blocked clipboard access.", {
    tone: ok ? 'success' : 'danger',
  });
}

/** Downloads a JSON backup containing every note, folder and tag. */
export function exportAllNotes(): void {
  const store = useAppStore.getState();
  const backup = createBackup({
    notes: Object.values(store.notes),
    folders: store.folders,
    tags: store.tags,
  });
  const filename = backupFileName();
  downloadFile(filename, serializeBackup(backup), 'application/json;charset=utf-8');
  store.toast(`Backup exported · ${filename}`, { tone: 'success' });
}
