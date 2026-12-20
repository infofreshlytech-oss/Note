import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Folder, Note, Tag } from './types';

/**
 * Thin persistence layer over IndexedDB.
 *
 * Stores are intentionally simple (one record per note / folder / tag) so that
 * documents stay small, writes are O(1) and future schema migrations are easy.
 * The database name is never versioned with a suffix: app updates keep the
 * same database and only bump `DB_VERSION` when the schema itself changes.
 */
const DB_NAME = 'notepad';
const DB_VERSION = 1;

interface NotepadDB extends DBSchema {
  notes: { key: string; value: Note };
  folders: { key: string; value: Folder };
  tags: { key: string; value: Tag };
  settings: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<NotepadDB>> | null = null;

function open(): Promise<IDBPDatabase<NotepadDB>> {
  if (!dbPromise) {
    dbPromise = openDB<NotepadDB>(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains('notes')) {
          database.createObjectStore('notes', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('folders')) {
          database.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('tags')) {
          database.createObjectStore('tags', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('settings')) {
          database.createObjectStore('settings');
        }
      },
      blocking() {
        // Another tab wants to upgrade the schema: release our connection so it can proceed.
        void dbPromise
          ?.then((database) => database.close())
          .catch(() => undefined);
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((error: unknown) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

export interface LoadedData {
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
  settings: unknown;
  meta: unknown;
}

export const storage = {
  async loadAll(): Promise<LoadedData> {
    const database = await open();
    const tx = database.transaction(['notes', 'folders', 'tags', 'settings'], 'readonly');
    const notesRequest = tx.objectStore('notes').getAll();
    const foldersRequest = tx.objectStore('folders').getAll();
    const tagsRequest = tx.objectStore('tags').getAll();
    const settingsRequest = tx.objectStore('settings').get('settings');
    const metaRequest = tx.objectStore('settings').get('meta');
    const [notes, folders, tags, settings, meta] = await Promise.all([
      notesRequest,
      foldersRequest,
      tagsRequest,
      settingsRequest,
      metaRequest,
    ]);
    await tx.done;
    return {
      notes: notes ?? [],
      folders: folders ?? [],
      tags: tags ?? [],
      settings: settings ?? null,
      meta: meta ?? null,
    };
  },

  async putNote(note: Note): Promise<void> {
    const database = await open();
    await database.put('notes', note);
  },

  async putNotes(notes: Note[]): Promise<void> {
    if (notes.length === 0) return;
    const database = await open();
    const tx = database.transaction('notes', 'readwrite');
    await Promise.all([...notes.map((note) => tx.store.put(note)), tx.done]);
  },

  async deleteNote(id: string): Promise<void> {
    const database = await open();
    await database.delete('notes', id);
  },

  async deleteNotes(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const database = await open();
    const tx = database.transaction('notes', 'readwrite');
    await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
  },

  async putFolder(folder: Folder): Promise<void> {
    const database = await open();
    await database.put('folders', folder);
  },

  async putFolders(folders: Folder[]): Promise<void> {
    if (folders.length === 0) return;
    const database = await open();
    const tx = database.transaction('folders', 'readwrite');
    await Promise.all([...folders.map((folder) => tx.store.put(folder)), tx.done]);
  },

  async deleteFolder(id: string): Promise<void> {
    const database = await open();
    await database.delete('folders', id);
  },

  async putTag(tag: Tag): Promise<void> {
    const database = await open();
    await database.put('tags', tag);
  },

  async putTags(tags: Tag[]): Promise<void> {
    if (tags.length === 0) return;
    const database = await open();
    const tx = database.transaction('tags', 'readwrite');
    await Promise.all([...tags.map((tag) => tx.store.put(tag)), tx.done]);
  },

  async deleteTag(id: string): Promise<void> {
    const database = await open();
    await database.delete('tags', id);
  },

  async putSetting(key: 'settings' | 'meta', value: unknown): Promise<void> {
    const database = await open();
    await database.put('settings', value, key);
  },

  /** Asks the browser not to evict our data when storage runs low (best effort). */
  async requestPersistence(): Promise<void> {
    try {
      if (navigator.storage?.persist) {
        await navigator.storage.persist();
      }
    } catch {
      // Not supported or denied — data still persists for normal usage.
    }
  },
};
