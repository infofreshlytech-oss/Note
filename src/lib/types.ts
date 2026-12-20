import type { JSONContent } from '@tiptap/react';

/** A single note as it is stored in IndexedDB. */
export interface Note {
  id: string;
  title: string;
  /** TipTap / ProseMirror document. */
  content: JSONContent;
  /** Plain-text projection of the document, used for search, previews and export. */
  plainText: string;
  folderId: string | null;
  tagIds: string[];
  pinned: boolean;
  archived: boolean;
  /** Timestamp of when the note was moved to Trash, or null when it is active. */
  trashedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
}

export interface Tag {
  id: string;
  name: string;
  createdAt: number;
}

export type ThemePref = 'light' | 'dark' | 'system';
export type SortBy = 'updated-desc' | 'created-asc' | 'title-asc';
export type ViewMode = 'list' | 'grid';
export type EditorFont = 'serif' | 'sans';

export interface Settings {
  theme: ThemePref;
  /** Editor body size in pixels. */
  fontSize: number;
  editorFont: EditorFont;
  sortBy: SortBy;
  viewMode: ViewMode;
  sidebarCollapsed: boolean;
}

export type View =
  | { type: 'all' }
  | { type: 'pinned' }
  | { type: 'recent' }
  | { type: 'folder'; id: string }
  | { type: 'tag'; id: string }
  | { type: 'archive' }
  | { type: 'trash' };

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
