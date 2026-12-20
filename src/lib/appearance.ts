import type { EditorFont, Settings, ThemePref } from './types';

export const FONT_SIZE_MIN = 14;
export const FONT_SIZE_MAX = 24;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  fontSize: 18,
  editorFont: 'serif',
  sortBy: 'updated-desc',
  viewMode: 'list',
  sidebarCollapsed: false,
};

/** localStorage key used to paint the correct theme before the app boots. */
export const BOOT_STORAGE_KEY = 'notepad:boot';

export function clampFontSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SETTINGS.fontSize;
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(value)));
}

function isTheme(value: unknown): value is ThemePref {
  return value === 'light' || value === 'dark' || value === 'system';
}

function isEditorFont(value: unknown): value is EditorFont {
  return value === 'serif' || value === 'sans';
}

export function sanitizeSettings(raw: unknown): Settings {
  const input = raw && typeof raw === 'object' ? (raw as Partial<Settings>) : {};
  return {
    theme: isTheme(input.theme) ? input.theme : DEFAULT_SETTINGS.theme,
    fontSize: typeof input.fontSize === 'number' ? clampFontSize(input.fontSize) : DEFAULT_SETTINGS.fontSize,
    editorFont: isEditorFont(input.editorFont) ? input.editorFont : DEFAULT_SETTINGS.editorFont,
    sortBy:
      input.sortBy === 'updated-desc' || input.sortBy === 'created-asc' || input.sortBy === 'title-asc'
        ? input.sortBy
        : DEFAULT_SETTINGS.sortBy,
    viewMode: input.viewMode === 'grid' || input.viewMode === 'list' ? input.viewMode : DEFAULT_SETTINGS.viewMode,
    sidebarCollapsed: typeof input.sidebarCollapsed === 'boolean' ? input.sidebarCollapsed : DEFAULT_SETTINGS.sidebarCollapsed,
  };
}

export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(pref: ThemePref): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemPrefersDark() ? 'dark' : 'light';
}

/** Stores the handful of appearance values the inline boot script needs. */
export function mirrorBootAppearance(settings: Settings): void {
  try {
    localStorage.setItem(
      BOOT_STORAGE_KEY,
      JSON.stringify({ theme: settings.theme, fontSize: settings.fontSize, editorFont: settings.editorFont }),
    );
  } catch {
    // Storage can be unavailable (private mode / full quota). The app still works.
  }
}

/** Applies theme and editor typography to the document root. */
export function applyAppearance(settings: Settings): void {
  const root = document.documentElement;
  const resolved = resolveTheme(settings.theme);
  root.dataset.theme = resolved;
  root.dataset.themePref = settings.theme;
  root.dataset.editorFont = settings.editorFont;
  root.style.setProperty('--editor-font-size', `${clampFontSize(settings.fontSize)}px`);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#171715' : '#ECE8E0');
  }
}
