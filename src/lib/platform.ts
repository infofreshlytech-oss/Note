/** Platform helpers for showing the right shortcut labels. */
export const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

export const MOD_KEY = isMac ? '⌘' : 'Ctrl';
export const SHIFT_KEY = isMac ? '⇧' : 'Shift';
export const ALT_KEY = isMac ? '⌥' : 'Alt';
export const ENTER_KEY = isMac ? '↵' : 'Enter';
