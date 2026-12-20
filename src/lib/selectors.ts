import type { Folder, Note, SortBy, Tag, View } from './types';
import { displayTitle, getSearchTerms } from './text';
import { tagColor } from './colors';

export const RECENT_LIMIT = 20;

export function viewsEqual(a: View, b: View): boolean {
  if (a.type !== b.type) return false;
  if ((a.type === 'folder' || a.type === 'tag') && (b.type === 'folder' || b.type === 'tag')) {
    return a.id === b.id;
  }
  return true;
}

export interface Counts {
  all: number;
  pinned: number;
  archive: number;
  trash: number;
  folders: Record<string, number>;
  tags: Record<string, number>;
}

/** Sidebar counters for active (non-archived, non-trashed) notes. */
export function computeCounts(notes: Record<string, Note>): Counts {
  const counts: Counts = { all: 0, pinned: 0, archive: 0, trash: 0, folders: {}, tags: {} };
  for (const note of Object.values(notes)) {
    if (note.trashedAt) {
      counts.trash++;
      continue;
    }
    if (note.archived) {
      counts.archive++;
      continue;
    }
    counts.all++;
    if (note.pinned) counts.pinned++;
    if (note.folderId) counts.folders[note.folderId] = (counts.folders[note.folderId] ?? 0) + 1;
    for (const tagId of note.tagIds) counts.tags[tagId] = (counts.tags[tagId] ?? 0) + 1;
  }
  return counts;
}

export function compareNotes(a: Note, b: Note, sortBy: SortBy): number {
  switch (sortBy) {
    case 'created-asc':
      return a.createdAt - b.createdAt || a.updatedAt - b.updatedAt;
    case 'title-asc':
      return (
        displayTitle(a.title).localeCompare(displayTitle(b.title), undefined, {
          sensitivity: 'base',
          numeric: true,
        }) || b.updatedAt - a.updatedAt
      );
    case 'updated-desc':
    default:
      return b.updatedAt - a.updatedAt || b.createdAt - a.createdAt;
  }
}

export interface VisibleNotesArgs {
  notes: Record<string, Note>;
  view: View;
  query: string;
  sortBy: SortBy;
}

/**
 * Produces the notes shown in the library for the active view, search query and sort order.
 * Pinned notes are grouped at the top in regular views (All, folders, tags).
 */
export function getVisibleNotes({ notes, view, query, sortBy }: VisibleNotesArgs): Note[] {
  const all = Object.values(notes);
  let list: Note[];

  switch (view.type) {
    case 'all':
      list = all.filter((note) => !note.trashedAt && !note.archived);
      break;
    case 'pinned':
      list = all.filter((note) => !note.trashedAt && !note.archived && note.pinned);
      break;
    case 'recent':
      list = all
        .filter((note) => !note.trashedAt && !note.archived)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, RECENT_LIMIT);
      break;
    case 'folder':
      list = all.filter((note) => !note.trashedAt && !note.archived && note.folderId === view.id);
      break;
    case 'tag':
      list = all.filter((note) => !note.trashedAt && !note.archived && note.tagIds.includes(view.id));
      break;
    case 'archive':
      list = all.filter((note) => !note.trashedAt && note.archived);
      break;
    case 'trash':
      list = all.filter((note) => note.trashedAt !== null);
      break;
    default:
      list = [];
  }

  const terms = getSearchTerms(query);
  if (terms.length > 0) {
    list = list.filter((note) => {
      const haystack = `${note.title}\n${note.plainText}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }

  const groupPinned = view.type !== 'archive' && view.type !== 'trash' && view.type !== 'recent';
  return list.sort((a, b) => {
    if (groupPinned && a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return compareNotes(a, b, sortBy) || b.updatedAt - a.updatedAt;
  });
}

export interface ViewMeta {
  title: string;
  kind: View['type'];
  /** Colour dot for tag views. */
  color?: string;
}

export function getViewMeta(view: View, folders: Folder[], tags: Tag[]): ViewMeta {
  switch (view.type) {
    case 'all':
      return { title: 'All Notes', kind: 'all' };
    case 'pinned':
      return { title: 'Pinned', kind: 'pinned' };
    case 'recent':
      return { title: 'Recently Edited', kind: 'recent' };
    case 'archive':
      return { title: 'Archive', kind: 'archive' };
    case 'trash':
      return { title: 'Trash', kind: 'trash' };
    case 'folder': {
      const folder = folders.find((item) => item.id === view.id);
      return { title: folder?.name ?? 'Folder', kind: 'folder' };
    }
    case 'tag': {
      const tag = tags.find((item) => item.id === view.id);
      return { title: tag?.name ?? 'Tag', kind: 'tag', color: tagColor(tag?.name ?? '') };
    }
  }
}

/**
 * Picks a view in which a freshly created (or duplicated) note is visible,
 * falling back to "All Notes" when the current view would hide it.
 */
export function resolveViewForNote(note: Note, view: View): View {
  if (note.archived) return view.type === 'archive' ? view : { type: 'archive' };
  switch (view.type) {
    case 'all':
    case 'recent':
      return view;
    case 'folder':
      return note.folderId === view.id ? view : note.folderId ? { type: 'folder', id: note.folderId } : { type: 'all' };
    case 'tag':
      return view.id && note.tagIds.includes(view.id)
        ? view
        : { type: 'all' };
    case 'pinned':
      return note.pinned ? view : { type: 'all' };
    default:
      return { type: 'all' };
  }
}
