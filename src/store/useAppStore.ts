import { create } from 'zustand';
import { storage } from '../lib/db';
import { uid } from '../lib/id';
import { DEFAULT_SETTINGS, clampFontSize, mirrorBootAppearance, sanitizeSettings } from '../lib/appearance';
import { MAX_BACKUP_BYTES, buildImportPlan, type ImportPlan } from '../lib/backup';
import { EMPTY_DOC, cloneDoc, isValidDoc, plainTextFromDoc } from '../lib/text';
import { createWelcomeNote } from '../lib/welcome';
import { resolveViewForNote } from '../lib/selectors';
import type {
  Folder,
  Note,
  SaveStatus,
  Settings,
  SortBy,
  Tag,
  View,
  ViewMode,
} from '../lib/types';

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export interface ToastOptions {
  tone?: 'default' | 'success' | 'danger';
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'default' | 'success' | 'danger';
  actionLabel?: string;
  onAction?: () => void;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface PromptOptions {
  title: string;
  message?: string;
  label: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  maxLength?: number;
  validate?: (value: string) => string | null;
}

export type DialogState =
  | ({
      kind: 'confirm';
      token: number;
      confirmLabel: string;
      cancelLabel: string;
    } & ConfirmOptions & { resolve: (value: boolean) => void })
  | ({
      kind: 'prompt';
      token: number;
      confirmLabel: string;
      cancelLabel: string;
      maxLength: number;
    } & PromptOptions & { resolve: (value: string | null) => void });

export type ImportDialogState =
  | { fileName: string; error: string; plan?: undefined }
  | { fileName: string; plan: ImportPlan; error?: undefined };

export interface ContentPatch {
  title: string;
  content: Note['content'];
  plainText: string;
}

export interface AppStore {
  /* Data */
  status: 'loading' | 'ready' | 'error';
  loadError: string | null;
  notes: Record<string, Note>;
  folders: Folder[];
  tags: Tag[];
  settings: Settings;

  /* Navigation / UI */
  view: View;
  selectedNoteId: string | null;
  searchQuery: string;
  mobilePane: 'list' | 'editor';
  sidebarDrawerOpen: boolean;

  /* Status */
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  online: boolean;

  /* Overlays */
  settingsOpen: boolean;
  importDialog: ImportDialogState | null;
  dialog: DialogState | null;
  toasts: ToastItem[];

  /* Lifecycle */
  init: () => Promise<void>;
  setOnline: (online: boolean) => void;

  /* Notes */
  createNote: (options?: { folderId?: string | null; tagIds?: string[] }) => string;
  updateNoteContent: (id: string, patch: ContentPatch) => void;
  markSaving: () => void;
  togglePin: (id: string) => void;
  setArchived: (id: string, archived: boolean) => void;
  trashNote: (id: string) => void;
  restoreNote: (id: string) => void;
  deleteForever: (id: string) => void;
  emptyTrash: () => void;
  duplicateNote: (id: string) => string | null;
  moveNoteToFolder: (id: string, folderId: string | null) => void;
  addTagToNote: (id: string, tagId: string) => void;
  removeTagFromNote: (id: string, tagId: string) => void;

  /* Folders & tags */
  createFolder: (name: string) => Folder | null;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  createTag: (name: string) => Tag | null;
  renameTag: (id: string, name: string) => void;
  deleteTag: (id: string) => void;

  /* Settings */
  updateSettings: (patch: Partial<Settings>) => void;
  setSort: (sortBy: SortBy) => void;
  setViewMode: (viewMode: ViewMode) => void;
  toggleSidebarCollapsed: () => void;

  /* Navigation */
  setView: (view: View) => void;
  selectNote: (id: string | null) => void;
  setSearch: (query: string) => void;
  setMobilePane: (pane: 'list' | 'editor') => void;
  setSidebarDrawer: (open: boolean) => void;
  openSettings: (open: boolean) => void;

  /* Toasts & dialogs */
  toast: (message: string, options?: ToastOptions) => void;
  dismissToast: (id: string) => void;
  runToastAction: (id: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
  resolveDialog: (value: boolean | string | null) => void;

  /* Backup import */
  prepareImportFile: (file: File) => Promise<void>;
  confirmImport: () => void;
  cancelImport: () => void;
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

let saveSequence = 0;
let initStarted = false;
let dialogSequence = 0;

function reportPersistError(error: unknown): void {
  console.error('[notepad] Failed to write to local storage:', error);
  useAppStore
    .getState()
    .toast("Couldn't save to this device. Your browser storage may be full or unavailable.", { tone: 'danger' });
}

function persist(promise: Promise<unknown>): void {
  promise.catch(reportPersistError);
}

function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function normalizeStoredNote(raw: unknown): Note | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<Note>;
  if (typeof item.id !== 'string' || item.id.length === 0) return null;
  const now = Date.now();
  const content = isValidDoc(item.content) ? item.content : cloneDoc(EMPTY_DOC);
  return {
    id: item.id,
    title: typeof item.title === 'string' ? item.title : '',
    content,
    plainText: typeof item.plainText === 'string' ? item.plainText : plainTextFromDoc(content),
    folderId: typeof item.folderId === 'string' ? item.folderId : null,
    tagIds: Array.isArray(item.tagIds)
      ? Array.from(new Set(item.tagIds.filter((tagId): tagId is string => typeof tagId === 'string')))
      : [],
    pinned: item.pinned === true,
    archived: item.archived === true,
    trashedAt: typeof item.trashedAt === 'number' && Number.isFinite(item.trashedAt) ? item.trashedAt : null,
    createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : now,
    updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : now,
  };
}

function normalizeFolder(raw: unknown): Folder | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<Folder>;
  const name = typeof item.name === 'string' ? cleanName(item.name) : '';
  if (typeof item.id !== 'string' || !item.id || !name) return null;
  return { id: item.id, name, createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now() };
}

function normalizeTag(raw: unknown): Tag | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<Tag>;
  const name = typeof item.name === 'string' ? cleanName(item.name) : '';
  if (typeof item.id !== 'string' || !item.id || !name) return null;
  return { id: item.id, name, createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now() };
}

/* -------------------------------------------------------------------------- */
/*                                   Store                                    */
/* -------------------------------------------------------------------------- */

export const useAppStore = create<AppStore>()((set, get) => ({
  status: 'loading',
  loadError: null,
  notes: {},
  folders: [],
  tags: [],
  settings: { ...DEFAULT_SETTINGS },

  view: { type: 'all' },
  selectedNoteId: null,
  searchQuery: '',
  mobilePane: 'list',
  sidebarDrawerOpen: false,

  saveStatus: 'idle',
  lastSavedAt: null,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,

  settingsOpen: false,
  importDialog: null,
  dialog: null,
  toasts: [],

  /* ----------------------------- Lifecycle ----------------------------- */

  init: async () => {
    if (initStarted) return;
    initStarted = true;
    set({ status: 'loading', loadError: null });
    try {
      const data = await storage.loadAll();

      const notes: Record<string, Note> = {};
      for (const raw of data.notes) {
        const note = normalizeStoredNote(raw);
        if (note) notes[note.id] = note;
      }
      const folders = data.folders
        .map(normalizeFolder)
        .filter((folder): folder is Folder => folder !== null);
      let tags = data.tags.map(normalizeTag).filter((tag): tag is Tag => tag !== null);

      // Drop references to folders or tags that no longer exist.
      const folderIds = new Set(folders.map((folder) => folder.id));
      const tagIds = new Set(tags.map((tag) => tag.id));
      for (const note of Object.values(notes)) {
        if (note.folderId && !folderIds.has(note.folderId)) note.folderId = null;
        if (note.tagIds.some((tagId) => !tagIds.has(tagId))) {
          note.tagIds = note.tagIds.filter((tagId) => tagIds.has(tagId));
        }
      }

      const meta = data.meta && typeof data.meta === 'object' ? (data.meta as { seeded?: boolean }) : {};
      if (!meta.seeded) {
        // First run: add the welcome note (unless notes already exist from an older install).
        if (data.notes.length === 0) {
          const welcome = createWelcomeNote();
          notes[welcome.id] = welcome;
          await storage.putNote(welcome);
        }
        await storage.putSetting('meta', { seeded: true });
      }

      const settings = sanitizeSettings(data.settings);
      tags = tags.sort((a, b) => a.name.localeCompare(b.name));

      set({
        status: 'ready',
        notes,
        folders,
        tags,
        settings,
        saveStatus: 'idle',
        lastSavedAt: null,
        online: navigator.onLine,
      });
      mirrorBootAppearance(settings);
      void storage.requestPersistence();
    } catch (error) {
      initStarted = false;
      console.error('[notepad] Failed to open local storage:', error);
      set({
        status: 'error',
        loadError: error instanceof Error ? error.message : 'Unknown storage error',
      });
    }
  },

  setOnline: (online) => {
    if (get().online !== online) set({ online });
  },

  /* ------------------------------- Notes ------------------------------- */

  createNote: (options) => {
    const state = get();
    const now = Date.now();
    let folderId = options?.folderId;
    let tagIds = options?.tagIds;
    if (folderId === undefined) folderId = state.view.type === 'folder' ? state.view.id : null;
    if (tagIds === undefined) tagIds = state.view.type === 'tag' ? [state.view.id] : [];
    if (folderId && !state.folders.some((folder) => folder.id === folderId)) folderId = null;
    tagIds = tagIds.filter((tagId) => state.tags.some((tag) => tag.id === tagId));

    const note: Note = {
      id: uid(),
      title: '',
      content: cloneDoc(EMPTY_DOC),
      plainText: '',
      folderId,
      tagIds,
      pinned: false,
      archived: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const view = resolveViewForNote(note, state.view);
    set({
      notes: { ...state.notes, [note.id]: note },
      view,
      searchQuery: '',
      selectedNoteId: note.id,
      mobilePane: 'editor',
      sidebarDrawerOpen: false,
      saveStatus: 'idle',
    });
    persist(storage.putNote(note));
    return note.id;
  },

  markSaving: () => {
    if (get().saveStatus !== 'saving') set({ saveStatus: 'saving' });
  },

  updateNoteContent: (id, patch) => {
    const state = get();
    const previous = state.notes[id];
    if (!previous) return;
    const next: Note = {
      ...previous,
      title: patch.title,
      content: patch.content,
      plainText: patch.plainText,
      updatedAt: Date.now(),
    };
    set({ notes: { ...state.notes, [id]: next }, saveStatus: 'saving' });
    const sequence = ++saveSequence;
    storage
      .putNote(next)
      .then(() => {
        if (sequence === saveSequence) {
          set({ saveStatus: 'saved', lastSavedAt: Date.now() });
        }
      })
      .catch((error: unknown) => {
        console.error('[notepad] Failed to save note:', error);
        if (sequence === saveSequence) set({ saveStatus: 'error' });
      });
  },

  togglePin: (id) => {
    const state = get();
    const note = state.notes[id];
    if (!note || note.trashedAt) return;
    const next: Note = { ...note, pinned: !note.pinned };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
  },

  setArchived: (id, archived) => {
    const state = get();
    const note = state.notes[id];
    if (!note || note.trashedAt || note.archived === archived) return;
    const next: Note = { ...note, archived };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
    get().toast(archived ? 'Note archived' : 'Note restored from archive', {
      actionLabel: 'Undo',
      onAction: () => {
        const current = get();
        const existing = current.notes[id];
        if (!existing) return;
        const reverted: Note = { ...existing, archived: !archived };
        set({
          notes: { ...current.notes, [id]: reverted },
          view: resolveViewForNote(reverted, current.view),
          selectedNoteId: id,
        });
        persist(storage.putNote(reverted));
      },
    });
  },

  trashNote: (id) => {
    const state = get();
    const note = state.notes[id];
    if (!note || note.trashedAt) return;
    const next: Note = { ...note, trashedAt: Date.now() };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
    get().toast('Note moved to Trash', {
      actionLabel: 'Undo',
      onAction: () => {
        const current = get();
        const existing = current.notes[id];
        if (!existing || !existing.trashedAt) return;
        const restored: Note = { ...existing, trashedAt: null };
        set({
          notes: { ...current.notes, [id]: restored },
          view: resolveViewForNote(restored, current.view),
          selectedNoteId: id,
        });
        persist(storage.putNote(restored));
      },
    });
  },

  restoreNote: (id) => {
    const state = get();
    const note = state.notes[id];
    if (!note || !note.trashedAt) return;
    const next: Note = { ...note, trashedAt: null };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
    get().toast('Note restored');
  },

  deleteForever: (id) => {
    const state = get();
    if (!state.notes[id]) return;
    const notes = { ...state.notes };
    delete notes[id];
    set({
      notes,
      selectedNoteId: state.selectedNoteId === id ? null : state.selectedNoteId,
    });
    persist(storage.deleteNote(id));
    get().toast('Note permanently deleted');
  },

  emptyTrash: () => {
    const state = get();
    const ids = Object.values(state.notes)
      .filter((note) => note.trashedAt !== null)
      .map((note) => note.id);
    if (ids.length === 0) return;
    const notes = { ...state.notes };
    for (const id of ids) delete notes[id];
    set({
      notes,
      selectedNoteId: state.selectedNoteId && ids.includes(state.selectedNoteId) ? null : state.selectedNoteId,
    });
    persist(storage.deleteNotes(ids));
    get().toast(ids.length === 1 ? '1 note permanently deleted' : `${ids.length} notes permanently deleted`);
  },

  duplicateNote: (id) => {
    const state = get();
    const source = state.notes[id];
    if (!source || source.trashedAt) return null;
    const now = Date.now();
    const copy: Note = {
      id: uid(),
      title: source.title,
      content: cloneDoc(source.content),
      plainText: source.plainText,
      folderId: source.folderId,
      tagIds: [...source.tagIds],
      pinned: false,
      archived: source.archived,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const view = resolveViewForNote(copy, state.view);
    set({
      notes: { ...state.notes, [copy.id]: copy },
      view,
      searchQuery: '',
      selectedNoteId: copy.id,
      mobilePane: 'editor',
      sidebarDrawerOpen: false,
      saveStatus: 'idle',
    });
    persist(storage.putNote(copy));
    get().toast('Note duplicated');
    return copy.id;
  },

  moveNoteToFolder: (id, folderId) => {
    const state = get();
    const note = state.notes[id];
    if (!note) return;
    const targetId = folderId && state.folders.some((folder) => folder.id === folderId) ? folderId : null;
    if (note.folderId === targetId) return;
    const previousFolder = note.folderId;
    const next: Note = { ...note, folderId: targetId };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
    const folder = state.folders.find((item) => item.id === targetId);
    get().toast(folder ? `Moved to “${folder.name}”` : 'Moved to Unfiled', {
      actionLabel: 'Undo',
      onAction: () => {
        const current = get();
        const existing = current.notes[id];
        if (!existing) return;
        const reverted: Note = { ...existing, folderId: previousFolder };
        set({
          notes: { ...current.notes, [id]: reverted },
          view: resolveViewForNote(reverted, current.view),
          selectedNoteId: id,
        });
        persist(storage.putNote(reverted));
      },
    });
  },

  addTagToNote: (id, tagId) => {
    const state = get();
    const note = state.notes[id];
    if (!note || note.tagIds.includes(tagId) || !state.tags.some((tag) => tag.id === tagId)) return;
    const next: Note = { ...note, tagIds: [...note.tagIds, tagId] };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
  },

  removeTagFromNote: (id, tagId) => {
    const state = get();
    const note = state.notes[id];
    if (!note || !note.tagIds.includes(tagId)) return;
    const next: Note = { ...note, tagIds: note.tagIds.filter((item) => item !== tagId) };
    set({ notes: { ...state.notes, [id]: next } });
    persist(storage.putNote(next));
  },

  /* --------------------------- Folders & tags -------------------------- */

  createFolder: (name) => {
    const state = get();
    const clean = cleanName(name);
    if (!clean) return null;
    const existing = state.folders.find((folder) => sameName(folder.name, clean));
    if (existing) return existing;
    const folder: Folder = { id: uid(), name: clean, createdAt: Date.now() };
    set({ folders: [...state.folders, folder] });
    persist(storage.putFolder(folder));
    return folder;
  },

  renameFolder: (id, name) => {
    const state = get();
    const folder = state.folders.find((item) => item.id === id);
    const clean = cleanName(name);
    if (!folder || !clean || folder.name === clean) return;
    if (state.folders.some((item) => item.id !== id && sameName(item.name, clean))) return;
    const next: Folder = { ...folder, name: clean };
    set({ folders: state.folders.map((item) => (item.id === id ? next : item)) });
    persist(storage.putFolder(next));
  },

  deleteFolder: (id) => {
    const state = get();
    const folder = state.folders.find((item) => item.id === id);
    if (!folder) return;
    const notes = { ...state.notes };
    const affected = new Set<string>();
    const changed: Note[] = [];
    for (const note of Object.values(state.notes)) {
      if (note.folderId === id) {
        const next: Note = { ...note, folderId: null };
        notes[note.id] = next;
        affected.add(note.id);
        changed.push(next);
      }
    }
    set({
      notes,
      folders: state.folders.filter((item) => item.id !== id),
      view: state.view.type === 'folder' && state.view.id === id ? { type: 'all' } : state.view,
    });
    persist(Promise.all([storage.putNotes(changed), storage.deleteFolder(id)]));
    get().toast(`Folder “${folder.name}” deleted`, {
      actionLabel: 'Undo',
      onAction: () => {
        const current = get();
        if (current.folders.some((item) => item.id === folder.id)) return;
        const restoredNotes = { ...current.notes };
        const updated: Note[] = [];
        for (const noteId of affected) {
          const note = restoredNotes[noteId];
          if (note && note.folderId === null) {
            const next: Note = { ...note, folderId: folder.id };
            restoredNotes[noteId] = next;
            updated.push(next);
          }
        }
        set({ folders: [...current.folders, folder], notes: restoredNotes });
        persist(Promise.all([storage.putFolder(folder), storage.putNotes(updated)]));
      },
    });
  },

  createTag: (name) => {
    const state = get();
    const clean = cleanName(name).replace(/^#+/, '').trim();
    if (!clean) return null;
    const existing = state.tags.find((tag) => sameName(tag.name, clean));
    if (existing) return existing;
    const tag: Tag = { id: uid(), name: clean, createdAt: Date.now() };
    set({ tags: [...state.tags, tag].sort((a, b) => a.name.localeCompare(b.name)) });
    persist(storage.putTag(tag));
    return tag;
  },

  renameTag: (id, name) => {
    const state = get();
    const tag = state.tags.find((item) => item.id === id);
    const clean = cleanName(name).replace(/^#+/, '').trim();
    if (!tag || !clean || tag.name === clean) return;
    if (state.tags.some((item) => item.id !== id && sameName(item.name, clean))) return;
    const next: Tag = { ...tag, name: clean };
    set({ tags: state.tags.map((item) => (item.id === id ? next : item)).sort((a, b) => a.name.localeCompare(b.name)) });
    persist(storage.putTag(next));
  },

  deleteTag: (id) => {
    const state = get();
    const tag = state.tags.find((item) => item.id === id);
    if (!tag) return;
    const notes = { ...state.notes };
    const affected = new Set<string>();
    const changed: Note[] = [];
    for (const note of Object.values(state.notes)) {
      if (note.tagIds.includes(id)) {
        const next: Note = { ...note, tagIds: note.tagIds.filter((tagId) => tagId !== id) };
        notes[note.id] = next;
        affected.add(note.id);
        changed.push(next);
      }
    }
    set({
      notes,
      tags: state.tags.filter((item) => item.id !== id),
      view: state.view.type === 'tag' && state.view.id === id ? { type: 'all' } : state.view,
    });
    persist(Promise.all([storage.putNotes(changed), storage.deleteTag(id)]));
    get().toast(`Tag “${tag.name}” deleted`, {
      actionLabel: 'Undo',
      onAction: () => {
        const current = get();
        if (current.tags.some((item) => item.id === tag.id)) return;
        const restoredNotes = { ...current.notes };
        const updated: Note[] = [];
        for (const noteId of affected) {
          const note = restoredNotes[noteId];
          if (note && !note.tagIds.includes(tag.id)) {
            const next: Note = { ...note, tagIds: [...note.tagIds, tag.id] };
            restoredNotes[noteId] = next;
            updated.push(next);
          }
        }
        set({
          tags: [...current.tags, tag].sort((a, b) => a.name.localeCompare(b.name)),
          notes: restoredNotes,
        });
        persist(Promise.all([storage.putTag(tag), storage.putNotes(updated)]));
      },
    });
  },

  /* ------------------------------ Settings ----------------------------- */

  updateSettings: (patch) => {
    const previous = get().settings;
    const settings: Settings = {
      ...previous,
      ...patch,
      fontSize: patch.fontSize !== undefined ? clampFontSize(patch.fontSize) : previous.fontSize,
    };
    set({ settings });
    mirrorBootAppearance(settings);
    persist(storage.putSetting('settings', settings));
  },

  setSort: (sortBy) => get().updateSettings({ sortBy }),

  setViewMode: (viewMode) => get().updateSettings({ viewMode }),

  toggleSidebarCollapsed: () => get().updateSettings({ sidebarCollapsed: !get().settings.sidebarCollapsed }),

  /* ----------------------------- Navigation ---------------------------- */

  setView: (view) => {
    set({ view, searchQuery: '', sidebarDrawerOpen: false, mobilePane: 'list' });
  },

  selectNote: (id) => {
    set({ selectedNoteId: id, mobilePane: id ? 'editor' : 'list' });
  },

  setSearch: (query) => set({ searchQuery: query }),

  setMobilePane: (pane) => set({ mobilePane: pane }),

  setSidebarDrawer: (open) => set({ sidebarDrawerOpen: open }),

  openSettings: (open) => set({ settingsOpen: open }),

  /* --------------------------- Toasts & dialogs ------------------------ */

  toast: (message, options) => {
    const id = uid();
    const item: ToastItem = {
      id,
      message,
      tone: options?.tone ?? 'default',
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
    };
    set((state) => ({ toasts: [...state.toasts.slice(-2), item] }));
    const duration = options?.duration ?? (options?.actionLabel ? 7000 : 4200);
    window.setTimeout(() => get().dismissToast(id), duration);
  },

  dismissToast: (id) => {
    const state = get();
    if (!state.toasts.some((item) => item.id === id)) return;
    set({ toasts: state.toasts.filter((item) => item.id !== id) });
  },

  runToastAction: (id) => {
    const state = get();
    const item = state.toasts.find((toast) => toast.id === id);
    if (!item) return;
    set({ toasts: state.toasts.filter((toast) => toast.id !== id) });
    item.onAction?.();
  },

  confirm: (options) =>
    new Promise<boolean>((resolve) => {
      set({
        dialog: {
          kind: 'confirm',
          token: ++dialogSequence,
          title: options.title,
          message: options.message,
          confirmLabel: options.confirmLabel ?? 'Confirm',
          cancelLabel: options.cancelLabel ?? 'Cancel',
          danger: options.danger,
          resolve,
        },
      });
    }),

  prompt: (options) =>
    new Promise<string | null>((resolve) => {
      set({
        dialog: {
          kind: 'prompt',
          token: ++dialogSequence,
          title: options.title,
          message: options.message,
          label: options.label,
          initialValue: options.initialValue ?? '',
          placeholder: options.placeholder,
          confirmLabel: options.confirmLabel ?? 'Save',
          cancelLabel: 'Cancel',
          maxLength: options.maxLength ?? 60,
          validate: options.validate,
          resolve,
        },
      });
    }),

  resolveDialog: (value) => {
    const dialog = get().dialog;
    if (!dialog) return;
    set({ dialog: null });
    if (dialog.kind === 'confirm') {
      dialog.resolve(typeof value === 'boolean' ? value : false);
    } else {
      dialog.resolve(typeof value === 'string' ? value : null);
    }
  },

  /* ------------------------------- Import ------------------------------ */

  prepareImportFile: async (file) => {
    if (file.size > MAX_BACKUP_BYTES) {
      set({
        importDialog: {
          fileName: file.name,
          error: 'This file is larger than 30 MB, which is too big for a Notepad backup.',
        },
      });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      set({ importDialog: { fileName: file.name, error: "The file couldn't be read. Please try again." } });
      return;
    }
    const current = get();
    const result = buildImportPlan(text, {
      notes: Object.values(current.notes),
      folders: current.folders,
      tags: current.tags,
    });
    if (!result.ok) {
      set({ importDialog: { fileName: file.name, error: result.error } });
      return;
    }
    set({ importDialog: { fileName: file.name, plan: { ...result.plan, fileName: file.name } } });
  },

  confirmImport: () => {
    const state = get();
    const plan = state.importDialog?.plan;
    if (!plan) return;

    const notes = { ...state.notes };
    for (const note of plan.notes) notes[note.id] = note;
    const folders = [...state.folders, ...plan.folders];
    const tags = [...state.tags, ...plan.tags].sort((a, b) => a.name.localeCompare(b.name));

    if (plan.notes.length === 0) {
      set({ importDialog: null });
      return;
    }

    set({
      notes,
      folders,
      tags,
      importDialog: null,
      view: { type: 'all' },
      searchQuery: '',
      selectedNoteId: plan.notes[0].id,
      mobilePane: 'list',
      sidebarDrawerOpen: false,
      saveStatus: 'idle',
    });
    persist(Promise.all([storage.putNotes(plan.notes), storage.putFolders(plan.folders), storage.putTags(plan.tags)]));

    const { added, duplicates, invalid } = plan.stats;
    const extras: string[] = [];
    if (duplicates > 0) extras.push(`${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped`);
    if (invalid > 0) extras.push(`${invalid} unreadable item${invalid === 1 ? '' : 's'} skipped`);
    get().toast(
      `Imported ${added} note${added === 1 ? '' : 's'}${extras.length ? ` · ${extras.join(' · ')}` : ''}`,
      { tone: 'success', duration: 6000 },
    );
  },

  cancelImport: () => set({ importDialog: null }),
}));
