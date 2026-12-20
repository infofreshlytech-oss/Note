import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

export interface FloatingPanelProps {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  align?: 'start' | 'end' | 'center';
  side?: 'bottom' | 'top';
  offset?: number;
  matchWidth?: boolean;
  className?: string;
  role?: string;
  ariaLabel?: string;
  /** Return focus to the anchor when Escape is pressed (default true). */
  returnFocusOnEscape?: boolean;
  children: ReactNode;
}

/**
 * A popover rendered in a portal with fixed positioning. It flips above the
 * anchor when there is no room below, clamps to the viewport, closes on
 * outside pointer presses and Escape, and repositions on scroll and resize.
 */
export function FloatingPanel({
  anchorRef,
  open,
  onClose,
  align = 'start',
  side = 'bottom',
  offset = 6,
  matchWidth = false,
  className,
  role,
  ariaLabel,
  returnFocusOnEscape = true,
  children,
}: FloatingPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [positioned, setPositioned] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const update = useCallback(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    const rect = anchor.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 8;
    const gap = offset;

    let actualSide = side;
    const spaceBelow = viewportH - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    if (actualSide === 'bottom' && panelRect.height > spaceBelow && spaceAbove > spaceBelow) {
      actualSide = 'top';
    } else if (actualSide === 'top' && panelRect.height > spaceAbove && spaceBelow > spaceAbove) {
      actualSide = 'bottom';
    }

    let top = actualSide === 'bottom' ? rect.bottom + gap : rect.top - gap - panelRect.height;
    top = Math.max(margin, Math.min(top, viewportH - panelRect.height - margin));

    let left: number;
    if (align === 'start') left = rect.left;
    else if (align === 'end') left = rect.right - panelRect.width;
    else left = rect.left + rect.width / 2 - panelRect.width / 2;
    left = Math.max(margin, Math.min(left, viewportW - panelRect.width - margin));

    panel.style.top = `${Math.round(top)}px`;
    panel.style.left = `${Math.round(left)}px`;
    if (matchWidth) panel.style.minWidth = `${Math.round(rect.width)}px`;
    panel.dataset.side = actualSide;
    panel.dataset.positioned = 'true';
  }, [anchorRef, align, side, offset, matchWidth]);

  useLayoutEffect(() => {
    if (!open) {
      setPositioned(false);
      return;
    }
    update();
    const frame = requestAnimationFrame(() => {
      update();
      setPositioned(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, update]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!target) return;
      if (panel.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onCloseRef.current();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
      if (returnFocusOnEscape) anchorRef.current?.focus?.({ preventScroll: true });
    };
    const handleScroll = (event: Event) => {
      if (event.target instanceof Node && panel.contains(event.target)) return;
      update();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', handleScroll, true);

    // Re-position when the panel's own size changes (filtering, async content…).
    const observer = new ResizeObserver(() => update());
    observer.observe(panel);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', handleScroll, true);
      observer.disconnect();
    };
  }, [open, update, anchorRef, returnFocusOnEscape]);

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      className={`floating ${className ?? ''}`}
      role={role}
      aria-label={ariaLabel}
      data-positioned={positioned ? 'true' : 'false'}
    >
      {children}
    </div>,
    document.body,
  );
}
