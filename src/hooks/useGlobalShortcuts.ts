import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { saveActiveEditorNow } from '../lib/editorBridge';

/** Focuses the search box once the library panel is visible. */
export function focusLibrarySearch(): void {
  const focus = () => {
    const input = document.getElementById('library-search');
    if (input instanceof HTMLInputElement) {
      input.focus({ preventScroll: true });
      input.select();
    }
  };
  // Two frames give a hidden single-pane list time to appear before focusing.
  requestAnimationFrame(() => requestAnimationFrame(focus));
}

/**
 * App-wide shortcuts:
 *   Ctrl/Cmd+N  new note
 *   Ctrl/Cmd+F  jump to search
 *   Ctrl/Cmd+S  save immediately (instead of the browser's "Save page" dialog)
 * Bold / italic / underline are handled natively by the editor while it has focus.
 */
export function useGlobalShortcuts(isTwoPane: boolean): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const mod = event.ctrlKey || event.metaKey;
      if (!mod || event.altKey) return;
      const key = event.key.toLowerCase();
      const state = useAppStore.getState();
      const overlayOpen = state.settingsOpen || state.importDialog !== null || state.dialog !== null;

      if (key === 's' && !event.shiftKey) {
        event.preventDefault();
        saveActiveEditorNow();
        return;
      }

      if (overlayOpen) return;

      if (key === 'n' && !event.shiftKey) {
        event.preventDefault();
        state.createNote();
        return;
      }

      if (key === 'f' && !event.shiftKey) {
        event.preventDefault();
        if (!isTwoPane) {
          state.setSidebarDrawer(false);
          state.setMobilePane('list');
        }
        focusLibrarySearch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTwoPane]);
}
