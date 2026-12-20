import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ALargeSmall,
  Download,
  HardDrive,
  Keyboard,
  Palette,
  ShieldCheck,
  Type,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { FONT_SIZE_MAX, FONT_SIZE_MIN } from '../lib/appearance';
import { estimateDataSize, formatBytes, formatNumber } from '../lib/text';
import { exportAllNotes } from '../lib/exportActions';
import { importBackupFromPicker } from '../lib/uiActions';
import { MOD_KEY, SHIFT_KEY } from '../lib/platform';
import type { EditorFont } from '../lib/types';
import { Modal } from './Modal';
import { ThemeSwitch } from './ThemeSwitch';

const APP_VERSION = '1.0.0';

const FONT_OPTIONS: { value: EditorFont; label: string; family: string }[] = [
  { value: 'serif', label: 'Serif', family: 'var(--font-serif)' },
  { value: 'sans', label: 'Sans serif', family: 'var(--font-sans)' },
];

/** Each shortcut is a list of alternative key combinations. */
const SHORTCUTS: { label: string; combos: string[][] }[] = [
  { label: 'New note', combos: [[MOD_KEY, 'N']] },
  { label: 'Search notes', combos: [[MOD_KEY, 'F']] },
  { label: 'Save right now', combos: [[MOD_KEY, 'S']] },
  { label: 'Bold', combos: [[MOD_KEY, 'B']] },
  { label: 'Italic', combos: [[MOD_KEY, 'I']] },
  { label: 'Underline', combos: [[MOD_KEY, 'U']] },
  { label: 'Strikethrough', combos: [[MOD_KEY, SHIFT_KEY, 'S']] },
  {
    label: 'Undo / Redo',
    combos: [
      [MOD_KEY, 'Z'],
      [MOD_KEY, SHIFT_KEY, 'Z'],
    ],
  },
  { label: 'Open a link in the editor', combos: [[MOD_KEY, 'Click']] },
  { label: 'Close a dialog, menu or panel', combos: [['Esc']] },
];

function SettingsSection({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-section">
      <header className="settings-section-head">
        <span className="settings-section-icon" aria-hidden="true">
          {icon}
        </span>
        <div>
          <h3 className="settings-section-title">{title}</h3>
          {description && <p className="settings-section-desc">{description}</p>}
        </div>
      </header>
      <div className="settings-section-body">{children}</div>
    </section>
  );
}

/** Preferences, data tools and shortcut reference. */
export function SettingsModal() {
  const open = useAppStore((state) => state.settingsOpen);
  const openSettings = useAppStore((state) => state.openSettings);
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const notes = useAppStore((state) => state.notes);
  const folders = useAppStore((state) => state.folders);
  const tags = useAppStore((state) => state.tags);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  // Re-check persistence each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    if (navigator.storage?.persisted) {
      navigator.storage
        .persisted()
        .then((value) => {
          if (!cancelled) setPersisted(value);
        })
        .catch(() => {
          if (!cancelled) setPersisted(null);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [open]);

  const stats = useMemo(() => {
    const all = Object.values(notes);
    const trashed = all.filter((note) => note.trashedAt !== null).length;
    return {
      total: all.length,
      trashed,
      size: estimateDataSize({ notes, folders, tags }),
    };
  }, [notes, folders, tags]);

  const close = () => openSettings(false);

  return (
    <Modal
      open={open}
      onClose={close}
      title="Settings"
      description="Make Notepad comfortable to read and keep your notes safe."
      size="lg"
      icon={
        <span className="dialog-badge" aria-hidden="true">
          <Palette size={18} />
        </span>
      }
      footer={
        <button type="button" className="btn btn-primary" onClick={close}>
          Done
        </button>
      }
    >
      <SettingsSection icon={<Palette size={16} />} title="Appearance" description="Theme for the whole app.">
        <div className="settings-row">
          <div className="settings-row-text">
            <span className="settings-label">Theme</span>
            <span className="settings-hint">System follows your device’s light or dark setting.</span>
          </div>
          <ThemeSwitch />
        </div>

        <div className="settings-row">
          <div className="settings-row-text">
            <span className="settings-label" id="font-size-label">
              <ALargeSmall size={15} aria-hidden="true" /> Editor text size
            </span>
            <span className="settings-hint">Scales the note body without changing the interface.</span>
          </div>
          <div className="range-control">
            <span className="range-edge" aria-hidden="true">
              A
            </span>
            <input
              type="range"
              className="range"
              min={FONT_SIZE_MIN}
              max={FONT_SIZE_MAX}
              step={1}
              value={settings.fontSize}
              aria-labelledby="font-size-label"
              aria-valuetext={`${settings.fontSize} pixels`}
              onChange={(event) => updateSettings({ fontSize: Number(event.target.value) })}
            />
            <span className="range-edge range-edge-lg" aria-hidden="true">
              A
            </span>
            <output className="range-value">{settings.fontSize}px</output>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-text">
            <span className="settings-label" id="font-family-label">
              <Type size={15} aria-hidden="true" /> Editor typeface
            </span>
            <span className="settings-hint">A literary serif, or a clean sans serif.</span>
          </div>
          <div className="segmented" role="radiogroup" aria-labelledby="font-family-label">
            {FONT_OPTIONS.map((option) => {
              const active = settings.editorFont === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`segment segment-font${active ? ' is-active' : ''}`}
                  style={{ fontFamily: option.family }}
                  onClick={() => updateSettings({ editorFont: option.value })}
                >
                  <span className="segment-aa" aria-hidden="true">
                    Aa
                  </span>
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="settings-preview" aria-hidden="true">
          <span className="settings-preview-label">Preview</span>
          <p>“The quiet joy of a clean page.” Notes you write appear in this typeface and size.</p>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={<HardDrive size={16} />}
        title="Your data"
        description="Notes live only in this browser, in IndexedDB. Nothing is uploaded anywhere."
      >
        <div className="data-readout">
          <div className="data-stat">
            <span className="data-stat-value">{formatNumber(stats.total)}</span>
            <span className="data-stat-label">{stats.total === 1 ? 'note' : 'notes'} stored</span>
          </div>
          <div className="data-stat">
            <span className="data-stat-value">{formatBytes(stats.size)}</span>
            <span className="data-stat-label">used by notes, folders and tags</span>
          </div>
          <div className="data-stat">
            <span className="data-stat-value">{formatNumber(folders.length + tags.length)}</span>
            <span className="data-stat-label">
              {folders.length} {folders.length === 1 ? 'folder' : 'folders'} · {tags.length}{' '}
              {tags.length === 1 ? 'tag' : 'tags'}
            </span>
          </div>
        </div>

        <div className={`data-status${persisted ? ' is-good' : ''}`}>
          <ShieldCheck size={16} aria-hidden="true" />
          <span>
            {persisted === true
              ? 'Storage is persistent — the browser won’t clear your notes automatically when space runs low.'
              : 'Storage is best-effort — the browser may clear it if disk space gets very low. Export backups regularly.'}
          </span>
        </div>

        <div className="settings-row settings-row-top">
          <div className="settings-row-text">
            <span className="settings-label">Backup &amp; restore</span>
            <span className="settings-hint">
              A backup is one JSON file with every note, folder and tag (including Trash). Importing never
              overwrites existing notes: new notes are added and exact duplicates are skipped.
            </span>
          </div>
          <div className="settings-actions">
            <button type="button" className="btn btn-secondary" onClick={() => exportAllNotes()}>
              <Download size={15} aria-hidden="true" />
              Export backup
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void importBackupFromPicker({ closeSettings: true })}
            >
              <Upload size={15} aria-hidden="true" />
              Import backup…
            </button>
          </div>
        </div>
        <p className="settings-footnote">
          Clearing this browser’s site data will remove your notes, so keep occasional backups somewhere safe.
        </p>
      </SettingsSection>

      <SettingsSection
        icon={<Keyboard size={16} />}
        title="Keyboard shortcuts"
        description="Everything important is a keystroke away."
      >
        <ul className="shortcut-list">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.label} className="shortcut-row">
              <span className="shortcut-label">{shortcut.label}</span>
              <span className="shortcut-keys">
                {shortcut.combos.map((combo, comboIndex) => (
                  <span key={comboIndex} className="shortcut-combo">
                    {comboIndex > 0 && (
                      <span className="shortcut-joiner" aria-hidden="true">
                        or
                      </span>
                    )}
                    {combo.map((key, keyIndex) => (
                      <kbd key={keyIndex} className="kbd">
                        {key}
                      </kbd>
                    ))}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <p className="settings-footnote">
          Formatting shortcuts work while the cursor is in the note body. On a Mac, use ⌘ instead of Ctrl and ⇧
          instead of Shift.
        </p>
      </SettingsSection>

      <SettingsSection icon={<ShieldCheck size={16} />} title="About Notepad">
        <p className="about-text">
          <strong>Notepad {APP_VERSION}</strong> — a calm, private place to think and write. No account, no ads,
          no tracking, no AI. Once the app has loaded it works fully offline, and your words stay on this device.
        </p>
      </SettingsSection>
    </Modal>
  );
}
