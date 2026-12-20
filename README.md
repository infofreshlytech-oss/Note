# Notepad

A calm, private, offline-first personal notepad. Write and organise notes in the browser — everything is stored on your device in IndexedDB, with no accounts, no servers and no tracking.

## Run it

Requires Node.js 20+.

```bash
npm install
npm run dev        # start the dev server
npm run build      # type-check and build the production bundle into dist/
npm run preview    # serve the production build locally
```

The production build is a Progressive Web App: after the first visit it loads and works offline from the service-worker cache.

## Features

- **Writing** — rich text via TipTap: headings, bold / italic / underline / strikethrough, bulleted, numbered and task lists, quotes, dividers, links and undo / redo.
- **Autosave** — edits are written to IndexedDB as you type (and flushed on Ctrl/Cmd+S, tab hide, close or note switch). The footer shows `Saving…`, `Saved` or `Offline · saved locally`.
- **Organising** — folders, colour-coded tags, pin, archive and Trash (read-only until restored; permanent deletes and "Empty Trash" ask for confirmation). Folder and tag deletions are undoable.
- **Find** — full-text search with live highlighting, sorting (recently edited, oldest first, alphabetical) and list / grid views.
- **Settings** — light, dark and system themes; editor text size (14–24 px) and serif / sans-serif typeface; storage readout and keyboard shortcut reference.
- **Export & import** — export an individual note as Markdown or plain text, copy it as text, or export everything (including Trash) as one JSON backup. Importing a backup previews what will be added and never overwrites existing notes; exact duplicates are skipped.
- **Responsive** — three panes on desktop, two panes with a navigation drawer on tablets, single-pane navigation on phones, with touch-sized controls and keyboard-accessible menus and dialogs.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + N` | New note |
| `Ctrl/Cmd + F` | Search notes |
| `Ctrl/Cmd + S` | Save now |
| `Ctrl/Cmd + B` / `I` / `U` | Bold / italic / underline |
| `Ctrl/Cmd + Shift + S` | Strikethrough |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` | Undo / redo |
| `Esc` | Close the active menu, popover, drawer or dialog, or clear the search |

`Ctrl/Cmd + N` and `Ctrl/Cmd + F` may be reserved by some browsers (for example Chrome's new-window and find shortcuts); the in-app buttons and shortcuts shown in Settings always work.

## Your data

- Notes live only in this browser (IndexedDB database `notepad`), so clearing site data or using a different browser / device starts fresh. Use **Settings → Export backup** regularly.
- The browser is asked for persistent storage, but it can still be evicted under disk pressure; the Settings dialog shows whether storage is persistent or best-effort.
- Import accepts **Notepad JSON backups only** — not Markdown, text files or exports from other apps.

## Project structure

```
src/
  components/        UI: sidebar, library, editor, toolbar, settings, dialogs, toasts
  hooks/             media queries, focus trap, global shortcuts
  lib/               types, IndexedDB layer, backup format, text/export helpers, UI actions
  store/             Zustand store (notes, folders, tags, settings, dialogs, toasts)
  styles/            plain CSS with custom properties (tokens, base, shell, sidebar, library, editor, overlays)
  assets/fonts/      bundled Inter and Newsreader variable fonts
public/              icons, manifest, robots.txt
scripts/             icon generator (sharp)
```

## Tech

React 19, TypeScript, Vite, Zustand, TipTap, `idb`, `vite-plugin-pwa` (Workbox), `lucide-react`, plain CSS with custom properties, and locally bundled fonts — no UI framework and no runtime network requests.
