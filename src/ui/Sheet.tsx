/** Bottom sheet modal. Scrolls when content is long; closes on backdrop tap or Escape. */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export function Sheet(props: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Prevent closing by backdrop/Escape (e.g. while saving). */
  locked?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { onClose, locked } = props;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !locked) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      prev?.focus?.();
    };
  }, [onClose, locked]);

  return createPortal(
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !locked && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={props.title} tabIndex={-1} ref={ref}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2>{props.title}</h2>
          <button type="button" className="sheet-close" onClick={onClose} disabled={locked} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="sheet-body">{props.children}</div>
      </div>
    </div>,
    document.body,
  );
}
