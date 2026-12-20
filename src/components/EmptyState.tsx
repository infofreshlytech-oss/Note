import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  text: string;
  actions?: ReactNode;
  size?: 'md' | 'lg';
}

/** Friendly, consistent empty state used across the library and the editor. */
export function EmptyState({ icon, title, text, actions, size = 'md' }: EmptyStateProps) {
  return (
    <div className={`empty-state empty-${size}`}>
      <div className="empty-icon" aria-hidden="true">
        {icon}
      </div>
      <h2 className="empty-title">{title}</h2>
      <p className="empty-text">{text}</p>
      {actions && <div className="empty-actions">{actions}</div>}
    </div>
  );
}
