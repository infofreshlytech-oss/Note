import { useAppStore } from '../store/useAppStore';
import { pickJsonFile } from './files';
import { displayTitle } from './text';
import type { Folder, Note, Tag } from './types';

/* ------------------------------ Folders ------------------------------ */

function folderNameProblem(value: string, excludeId?: string): string | null {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Enter a folder name.';
  if (clean.length > 60) return 'Folder names can be at most 60 characters.';
  const { folders } = useAppStore.getState();
  if (folders.some((folder) => folder.id !== excludeId && folder.name.toLowerCase() === clean.toLowerCase())) {
    return 'A folder with this name already exists.';
  }
  return null;
}

export async function promptCreateFolder(): Promise<Folder | null> {
  const name = await useAppStore.getState().prompt({
    title: 'New folder',
    label: 'Folder name',
    placeholder: 'e.g. Work, Ideas, Journal',
    confirmLabel: 'Create folder',
    validate: (value) => folderNameProblem(value),
  });
  if (name === null) return null;
  return useAppStore.getState().createFolder(name);
}

export async function promptRenameFolder(folder: Folder): Promise<void> {
  const name = await useAppStore.getState().prompt({
    title: 'Rename folder',
    label: 'Folder name',
    initialValue: folder.name,
    confirmLabel: 'Save changes',
    validate: (value) => folderNameProblem(value, folder.id),
  });
  if (name === null) return;
  useAppStore.getState().renameFolder(folder.id, name);
}

export async function confirmDeleteFolder(folder: Folder): Promise<void> {
  const store = useAppStore.getState();
  const count = Object.values(store.notes).filter((note) => note.folderId === folder.id).length;
  const message =
    count === 0
      ? 'No notes are filed in this folder.'
      : count === 1
        ? 'The 1 note in it will not be deleted — it will move to Unfiled.'
        : `The ${count} notes in it will not be deleted — they will move to Unfiled.`;
  const ok = await store.confirm({
    title: `Delete folder “${folder.name}”?`,
    message,
    confirmLabel: 'Delete folder',
    danger: true,
  });
  if (ok) useAppStore.getState().deleteFolder(folder.id);
}

/* -------------------------------- Tags ------------------------------- */

function cleanTagName(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^#+/, '')
    .trim();
}

function tagNameProblem(value: string, excludeId?: string): string | null {
  const clean = cleanTagName(value);
  if (!clean) return 'Enter a tag name.';
  if (clean.length > 30) return 'Tags can be at most 30 characters.';
  const { tags } = useAppStore.getState();
  if (tags.some((tag) => tag.id !== excludeId && tag.name.toLowerCase() === clean.toLowerCase())) {
    return 'That tag already exists.';
  }
  return null;
}

export async function promptCreateTag(): Promise<Tag | null> {
  const name = await useAppStore.getState().prompt({
    title: 'New tag',
    label: 'Tag name',
    placeholder: 'e.g. ideas, urgent, reading',
    confirmLabel: 'Create tag',
    validate: (value) => tagNameProblem(value),
  });
  if (name === null) return null;
  return useAppStore.getState().createTag(name);
}

export async function promptRenameTag(tag: Tag): Promise<void> {
  const name = await useAppStore.getState().prompt({
    title: 'Rename tag',
    label: 'Tag name',
    initialValue: tag.name,
    confirmLabel: 'Save changes',
    validate: (value) => tagNameProblem(value, tag.id),
  });
  if (name === null) return;
  useAppStore.getState().renameTag(tag.id, name);
}

export async function confirmDeleteTag(tag: Tag): Promise<void> {
  const store = useAppStore.getState();
  const count = Object.values(store.notes).filter((note) => note.tagIds.includes(tag.id)).length;
  const message =
    count === 0
      ? 'This tag is not used on any notes yet.'
      : count === 1
        ? 'The tag will be removed from 1 note. The note itself will not be deleted.'
        : `The tag will be removed from ${count} notes. The notes themselves will not be deleted.`;
  const ok = await store.confirm({
    title: `Delete tag “${tag.name}”?`,
    message,
    confirmLabel: 'Delete tag',
    danger: true,
  });
  if (ok) useAppStore.getState().deleteTag(tag.id);
}

/** Creates a tag if needed and assigns it to a note. */
export function assignNewTag(noteId: string, rawName: string): Tag | null {
  const store = useAppStore.getState();
  const tag = store.createTag(rawName);
  if (!tag) return null;
  store.addTagToNote(noteId, tag.id);
  return tag;
}

/* --------------------------- Trash & delete -------------------------- */

export async function confirmEmptyTrash(): Promise<void> {
  const store = useAppStore.getState();
  const count = Object.values(store.notes).filter((note) => note.trashedAt !== null).length;
  if (count === 0) return;
  const ok = await store.confirm({
    title: 'Empty Trash?',
    message:
      count === 1
        ? '1 note will be permanently deleted. This cannot be undone.'
        : `${count} notes will be permanently deleted. This cannot be undone.`,
    confirmLabel: count === 1 ? 'Delete permanently' : 'Empty Trash',
    danger: true,
  });
  if (ok) useAppStore.getState().emptyTrash();
}

export async function confirmDeleteForever(note: Note): Promise<void> {
  const store = useAppStore.getState();
  const ok = await store.confirm({
    title: `Permanently delete “${displayTitle(note.title)}”?`,
    message: "This note will be deleted for good and can't be recovered.",
    confirmLabel: 'Delete permanently',
    danger: true,
  });
  if (ok) useAppStore.getState().deleteForever(note.id);
}

/* ------------------------------- Import ------------------------------ */

/** Lets the user pick a backup file, then opens the import review dialog. */
export async function importBackupFromPicker(options?: { closeSettings?: boolean }): Promise<void> {
  const file = await pickJsonFile();
  if (!file) return;
  const store = useAppStore.getState();
  if (options?.closeSettings) store.openSettings(false);
  await store.prepareImportFile(file);
}
