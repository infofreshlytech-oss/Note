import { Monitor, Moon, Sun } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { ThemePref } from '../lib/types';

const OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

/** Three-way segmented control for Light / Dark / System theme. */
export function ThemeSwitch() {
  const theme = useAppStore((state) => state.settings.theme);
  const updateSettings = useAppStore((state) => state.updateSettings);

  return (
    <div className="segmented" role="radiogroup" aria-label="Theme">
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            className={`segment${active ? ' is-active' : ''}`}
            title={`${label} theme`}
            onClick={() => updateSettings({ theme: value })}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
