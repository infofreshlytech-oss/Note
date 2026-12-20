import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { Check } from 'lucide-react';
import { FloatingPanel } from './Floating';

export interface MenuItemDef {
  key: string;
  label?: string;
  icon?: ReactNode;
  kbd?: string;
  hint?: string;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
  selected?: boolean;
}

interface MenuProps {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  items: MenuItemDef[];
  align?: 'start' | 'end';
  width?: number;
  ariaLabel: string;
}

/** Accessible dropdown menu with roving focus via the arrow keys. */
export function Menu({ anchorRef, open, onClose, items, align = 'start', width, ariaLabel }: MenuProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const getButtons = (): HTMLButtonElement[] =>
    Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);

  const focusAt = (index: number) => {
    const buttons = getButtons();
    if (buttons.length === 0) return;
    const next = ((index % buttons.length) + buttons.length) % buttons.length;
    buttons[next].focus();
  };

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => focusAt(0));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = getButtons();
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusAt(current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusAt(current - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusAt(0);
        break;
      case 'End':
        event.preventDefault();
        focusAt(buttons.length - 1);
        break;
      case 'Tab':
        onClose();
        break;
      default:
        break;
    }
  };

  return (
    <FloatingPanel
      anchorRef={anchorRef}
      open={open}
      onClose={onClose}
      align={align}
      className="menu"
      role="menu"
      ariaLabel={ariaLabel}
    >
      <div ref={listRef} className="menu-list" style={width ? { width } : undefined} onKeyDown={handleKeyDown}>
        {items.map((item) =>
          item.separator ? (
            <div key={item.key} className="menu-sep" role="separator" />
          ) : (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={item.disabled}
              className={`menu-item${item.danger ? ' is-danger' : ''}${item.selected ? ' is-selected' : ''}`}
              onClick={() => {
                onClose();
                item.onSelect?.();
              }}
            >
              {item.icon && <span className="menu-item-icon">{item.icon}</span>}
              <span className="menu-item-label">{item.label}</span>
              {item.kbd && <kbd className="kbd">{item.kbd}</kbd>}
              {item.selected && <Check size={15} className="menu-item-check" aria-hidden="true" />}
            </button>
          ),
        )}
      </div>
    </FloatingPanel>
  );
}
