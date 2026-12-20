import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

/** Bottom-centre notifications with optional actions (such as Undo). */
export function Toasts() {
  const toasts = useAppStore((state) => state.toasts);
  const dismissToast = useAppStore((state) => state.dismissToast);
  const runToastAction = useAppStore((state) => state.runToastAction);

  return (
    <div className="toast-region" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast is-${toast.tone}`} role="status">
          <span className="toast-icon" aria-hidden="true">
            {toast.tone === 'success' ? (
              <CircleCheck size={16} />
            ) : toast.tone === 'danger' ? (
              <CircleAlert size={16} />
            ) : (
              <Info size={16} />
            )}
          </span>
          <span className="toast-message">{toast.message}</span>
          {toast.actionLabel && (
            <button type="button" className="toast-action" onClick={() => runToastAction(toast.id)}>
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(toast.id)}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
