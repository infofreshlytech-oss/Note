import type { Folder, Note, Tag } from './types';
import { uid } from './id';
import { cloneDoc, displayTitle, isValidDoc, plainTextFromDoc, sanitizeFilename } from './text';

export const BACKUP_APP = 'notepad';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 30 * 1024 * 1024;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validTimestamp(value: unknown, fallback: number): number {
  return isFiniteNumber(value) && value > 0 ? value : fallback;
}

function normalizeName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Identity of a note used to detect duplicates when the same backup is imported twice. */
export function noteSignature(note: Pick<Note, 'title' | 'content' | 'createdAt'>): string {
  return `${note.createdAt}\u0000${note.title.trim()}\u0000${JSON.stringify(note.content)}`;
}

export function createBackup(data: { notes: Note[]; folders: Folder[]; tags: Tag[] }): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    notes: data.notes,
    folders: data.folders,
    tags: data.tags,
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export function backupFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `notepad-backup-${y}-${m}-${d}.json`;
}

export function noteExportFileName(note: Note, extension: 'md' | 'txt'): string {
  return `${sanitizeFilename(displayTitle(note.title))}.${extension}`;
}

export interface ImportStats {
  total: number;
  valid: number;
  added: number;
  duplicates: number;
  invalid: number;
  newFolders: number;
  newTags: number;
}

export interface ImportPlan {
  fileName: string;
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
  stats: ImportStats;
}

export type ImportPlanResult = { ok: true; plan: Omit<ImportPlan, 'fileName'> } | { ok: false; error: string };

/**
 * Validates a backup file and builds a non-destructive import plan.
 *
 * - Imported notes always receive fresh ids, so existing notes are never overwritten.
 * - Notes that already exist (same creation time, title and content) are skipped.
 * - Folders and tags are matched to existing ones by name (case-insensitive) or created.
 */
export function buildImportPlan(
  text: string,
  existing: { notes: Note[]; folders: Folder[]; tags: Tag[] },
): ImportPlanResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't valid JSON. Choose a backup file exported from Notepad." };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "This file doesn't look like a Notepad backup." };
  }
  if (raw.app !== BACKUP_APP) {
    return {
      ok: false,
      error: "This isn't a Notepad backup. Choose a .json file created with Settings → Export backup.",
    };
  }
  const version = Number(raw.version);
  if (!Number.isFinite(version) || version < 1) {
    return { ok: false, error: 'The backup is missing a valid version number.' };
  }
  if (version > BACKUP_VERSION) {
    return {
      ok: false,
      error: 'This backup was created by a newer version of Notepad. Update the app, then try again.',
    };
  }
  if (!Array.isArray(raw.notes)) {
    return { ok: false, error: 'The backup is missing its list of notes and may be corrupted.' };
  }

  const now = Date.now();
  const rawFolders: unknown[] = Array.isArray(raw.folders) ? raw.folders : [];
  const rawTags: unknown[] = Array.isArray(raw.tags) ? raw.tags : [];

  /* ----------------------------- Folders ----------------------------- */
  const folderNameById = new Map<string, string>();
  const folderIdByName = new Map<string, string>();
  const createdFolders: Folder[] = [];
  for (const folder of existing.folders) {
    folderIdByName.set(folder.name.trim().toLowerCase(), folder.id);
  }
  for (const item of rawFolders) {
    if (!isRecord(item) || typeof item.name !== 'string') continue;
    const name = normalizeName(item.name);
    if (!name) continue;
    const key = name.toLowerCase();
    if (typeof item.id === 'string') folderNameById.set(item.id, key);
    if (!folderIdByName.has(key)) {
      const folder: Folder = { id: uid(), name, createdAt: validTimestamp(item.createdAt, now) };
      folderIdByName.set(key, folder.id);
      createdFolders.push(folder);
    }
  }

  /* ------------------------------- Tags ------------------------------- */
  const tagNameById = new Map<string, string>();
  const tagIdByName = new Map<string, string>();
  const createdTags: Tag[] = [];
  for (const tag of existing.tags) {
    tagIdByName.set(tag.name.trim().toLowerCase(), tag.id);
  }
  for (const item of rawTags) {
    if (!isRecord(item) || typeof item.name !== 'string') continue;
    const name = normalizeName(item.name);
    if (!name) continue;
    const key = name.toLowerCase();
    if (typeof item.id === 'string') tagNameById.set(item.id, key);
    if (!tagIdByName.has(key)) {
      const tag: Tag = { id: uid(), name, createdAt: validTimestamp(item.createdAt, now) };
      tagIdByName.set(key, tag.id);
      createdTags.push(tag);
    }
  }

  /* ------------------------------- Notes ------------------------------ */
  const knownSignatures = new Set(existing.notes.map((note) => noteSignature(note)));
  const batchSignatures = new Set<string>();
  const prepared: Note[] = [];
  let invalid = 0;
  let duplicates = 0;
  let valid = 0;

  for (const item of raw.notes) {
    if (!isRecord(item) || !isValidDoc(item.content)) {
      invalid++;
      continue;
    }
    valid++;
    const content = cloneDoc(item.content);
    const title =
      typeof item.title === 'string' ? item.title.replace(/[\r\n]+/g, ' ').trim().slice(0, 500) : '';
    const createdAt = validTimestamp(item.createdAt, now);
    const updatedAt = Math.max(validTimestamp(item.updatedAt, createdAt), createdAt);
    const trashedAt = isFiniteNumber(item.trashedAt) && item.trashedAt > 0 ? item.trashedAt : null;

    const folderKey = typeof item.folderId === 'string' ? folderNameById.get(item.folderId) : undefined;
    const folderId = folderKey ? (folderIdByName.get(folderKey) ?? null) : null;

    const rawTagIds: unknown[] = Array.isArray(item.tagIds) ? item.tagIds : [];
    const tagIds: string[] = [];
    for (const rawTagId of rawTagIds) {
      if (typeof rawTagId !== 'string') continue;
      const key = tagNameById.get(rawTagId);
      const mapped = key ? tagIdByName.get(key) : undefined;
      if (mapped && !tagIds.includes(mapped)) tagIds.push(mapped);
    }

    const note: Note = {
      id: uid(),
      title,
      content,
      plainText: plainTextFromDoc(content),
      folderId,
      tagIds,
      pinned: item.pinned === true,
      archived: item.archived === true,
      trashedAt,
      createdAt,
      updatedAt,
    };

    const signature = noteSignature(note);
    if (knownSignatures.has(signature) || batchSignatures.has(signature)) {
      duplicates++;
      continue;
    }
    batchSignatures.add(signature);
    prepared.push(note);
  }

  if (valid === 0) {
    return { ok: false, error: 'No notes in this backup could be read. The file may be damaged.' };
  }

  // Only keep folders and tags that the imported notes actually use.
  const usedFolderIds = new Set(prepared.map((note) => note.folderId).filter((id): id is string => id !== null));
  const usedTagIds = new Set(prepared.flatMap((note) => note.tagIds));
  const folders = createdFolders.filter((folder) => usedFolderIds.has(folder.id));
  const tags = createdTags.filter((tag) => usedTagIds.has(tag.id));

  return {
    ok: true,
    plan: {
      notes: prepared,
      folders,
      tags,
      stats: {
        total: raw.notes.length,
        valid,
        added: prepared.length,
        duplicates,
        invalid,
        newFolders: folders.length,
        newTags: tags.length,
      },
    },
  };
}
