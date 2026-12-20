import { Check, CircleAlert, CloudOff, LoaderCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { MOD_KEY } from '../../lib/platform';

/**
 * Subtle autosave indicator: "Saving…", "Saved", "Offline · saved locally"
 * and an error state that retries automatically.
 */
export function SaveIndicator() {
  const saveStatus = useAppStore((state) => state.saveStatus);
  const online = useAppStore((state) => state.online);

  let state: 'saving' | 'error' | 'offline' | 'saved' = 'saved';
  let label = 'Saved';
  let title = 'All changes are saved on this device.';

  if (saveStatus === 'saving') {
    state = 'saving';
    label = 'Saving…';
    title = 'Saving changes to this device.';
  } else if (saveStatus === 'error') {
    state = 'error';
    label = 'Not saved — retrying';
    title = `Couldn't write to this device's storage. Notepad will retry automatically — press ${MOD_KEY}+S to retry now.`;
  } else if (!online) {
    state = 'offline';
    label = 'Offline · saved locally';
    title = "You're offline. Your notes are still saved on this device and nothing is lost.";
  }

  return (
    <span className={`save-state is-${state}`} role="status" aria-live="polite" title={title}>
      {state === 'saving' ? (
        <LoaderCircle size={14} className="spin" aria-hidden="true" />
      ) : state === 'error' ? (
        <CircleAlert size={14} aria-hidden="true" />
      ) : state === 'offline' ? (
        <CloudOff size={14} aria-hidden="true" />
      ) : (
        <Check size={14} aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
