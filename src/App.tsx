import { useCallback, useEffect, useRef } from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';
import { useAppStore } from './store/useAppStore';
import { applyAppearance } from './lib/appearance';
import { getVisibleNotes } from './lib/selectors';
import { flushActiveEditor } from './lib/editorBridge';
import { TWO_PANE_QUERY, WIDE_QUERY, useMediaQuery } from './hooks/useMediaQuery';
import { useFocusTrap } from './hooks/useFocusTrap';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { Sidebar } from './components/Sidebar';
import { Library } from './components/Library';
import { EditorPane } from './components/editor/EditorPane';
import { DialogHost } from './components/DialogHost';
import { Toasts } from './components/Toasts';
import { SettingsModal } from './components/SettingsModal';
import { ImportDialog } from './components/ImportDialog';
import { Logo } from './components/Logo';

function Splash() {
  return (
    <div className="splash" role="status" aria-live="polite">
      <div className="splash-brand">
        <Logo size={44} />
        <span className="splash-name">Notepad</span>
      </div>
      <span className="splash-loader" aria-hidden="true" />
      <span className="sr-only">Opening your notes…</span>
    </div>
  );
}

function FatalError({ message }: { message: string | null }) {
  return (
    <div className="fatal" role="alert">
      <div className="fatal-card">
        <div className="empty-icon is-danger" aria-hidden="true">
          <TriangleAlert size={26} />
        </div>
        <h1 className="fatal-title">Couldn’t open your notes</h1>
        <p className="fatal-text">
          Notepad keeps your notes in this browser’s local storage, and it looks like storage is unavailable or
          blocked right now. Private browsing windows and strict cookie settings can cause this.
        </p>
        {message && <p className="fatal-detail">Details: {message}</p>}
        <button type="button" className="btn btn-primary" onClick={() => void useAppStore.getState().init()}>
          <RotateCcw size={16} aria-hidden="true" />
          Try again
        </button>
      </div>
    </div>
  );
}

function Workspace() {
  const isWide = useMediaQuery(WIDE_QUERY);
  const isTwoPane = useMediaQuery(TWO_PANE_QUERY);
  const drawerOpen = useAppStore((state) => state.sidebarDrawerOpen);
  const sidebarCollapsed = useAppStore((state) => state.settings.sidebarCollapsed);
  const mobilePane = useAppStore((state) => state.mobilePane);
  const settings = useAppStore((state) => state.settings);
  const notes = useAppStore((state) => state.notes);
  const view = useAppStore((state) => state.view);
  const searchQuery = useAppStore((state) => state.searchQuery);
  const selectedNoteId = useAppStore((state) => state.selectedNoteId);

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeDrawer = useCallback(() => useAppStore.getState().setSidebarDrawer(false), []);
  const drawerVisible = !isWide && drawerOpen;
  useFocusTrap(drawerRef, drawerVisible, closeDrawer);

  useGlobalShortcuts(isTwoPane);

  // Theme + editor typography (also reacts to OS theme changes in "system" mode).
  useEffect(() => {
    applyAppearance(settings);
  }, [settings]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyAppearance(useAppStore.getState().settings);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Online / offline indicator.
  useEffect(() => {
    const goOnline = () => useAppStore.getState().setOnline(true);
    const goOffline = () => useAppStore.getState().setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Never lose the last few keystrokes when the tab is hidden or closed.
  useEffect(() => {
    const flush = () => flushActiveEditor();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushActiveEditor();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    window.addEventListener('blur', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('blur', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // The drawer is only for small screens.
  useEffect(() => {
    if (isWide && drawerOpen) useAppStore.getState().setSidebarDrawer(false);
  }, [isWide, drawerOpen]);

  // Keep the open note in sync with what is visible in the library.
  useEffect(() => {
    const visible = getVisibleNotes({ notes, view, query: searchQuery, sortBy: settings.sortBy });
    const stillVisible = selectedNoteId !== null && visible.some((note) => note.id === selectedNoteId);

    if (isTwoPane) {
      if (stillVisible) return;
      const nextId = visible[0]?.id ?? null;
      if (nextId !== selectedNoteId) useAppStore.setState({ selectedNoteId: nextId });
      return;
    }

    // Single-pane layout: if the open note disappeared, return to the list.
    if (selectedNoteId !== null && !stillVisible) {
      useAppStore.setState({ selectedNoteId: null, mobilePane: 'list' });
    } else if (selectedNoteId === null && mobilePane === 'editor') {
      useAppStore.setState({ mobilePane: 'list' });
    }
  }, [notes, view, searchQuery, settings.sortBy, selectedNoteId, isTwoPane, mobilePane]);

  const layout = isWide ? 'wide' : isTwoPane ? 'medium' : 'narrow';

  return (
    <div
      className="app"
      data-layout={layout}
      data-pane={mobilePane}
      data-sidebar={sidebarCollapsed ? 'collapsed' : 'open'}
    >
      {isWide && !sidebarCollapsed && (
        <div className="sidebar-slot">
          <Sidebar isInline />
        </div>
      )}
      <Library />
      <EditorPane />

      {drawerVisible && (
        <div className="drawer-layer">
          <div className="drawer-backdrop" aria-hidden="true" onMouseDown={closeDrawer} />
          <div
            ref={drawerRef}
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            tabIndex={-1}
          >
            <Sidebar isInline={false} />
          </div>
        </div>
      )}

      <SettingsModal />
      <ImportDialog />
      <DialogHost />
      <Toasts />
    </div>
  );
}

export default function App() {
  const status = useAppStore((state) => state.status);
  const loadError = useAppStore((state) => state.loadError);

  if (status === 'loading') return <Splash />;
  if (status === 'error') return <FatalError message={loadError} />;
  return <Workspace />;
}
