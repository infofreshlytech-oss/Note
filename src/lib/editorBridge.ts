/**
 * A tiny bridge that lets global listeners (beforeunload, Ctrl+S, page hide…)
 * flush the note that is currently open in the editor. The editor registers
 * itself on mount and unregisters on unmount.
 */
interface EditorBridge {
  /** Persists pending edits if there are any. */
  flush: () => void;
  /** Persists the current editor content immediately, even if nothing looks pending. */
  saveNow: () => void;
}

let bridge: EditorBridge | null = null;

export function setEditorBridge(next: EditorBridge | null): void {
  bridge = next;
}

export function flushActiveEditor(): void {
  bridge?.flush();
}

export function saveActiveEditorNow(): void {
  bridge?.saveNow();
}
