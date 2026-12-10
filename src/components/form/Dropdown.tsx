/**
 * Dark custom dropdown (replaces the native picker, which flashes white on iPhone).
 * Opens a list under the field; tap outside or press Escape to close.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from '../icons';
import { usePopoverPlacement } from './usePopoverPlacement';

export interface DropdownOption {
  value: string;
  label: string;
  /** Extra muted text, e.g. "(archived)". */
  hint?: string;
}

export function Dropdown(props: {
  label?: string;
  /** Accessible name when there is no visible label. */
  ariaLabel?: string;
  value: string | null;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: React.ReactNode;
  /** Optional last action row, e.g. "+ Add New Payment Method". */
  action?: { label: string; onSelect: () => void };
  note?: string | null;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const placement = usePopoverPlacement(open, btnRef, props.options.length + (props.action ? 1 : 0));
  const current = props.options.find((o) => o.value === props.value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    (listRef.current?.querySelector('[aria-selected="true"]') as HTMLElement | null)?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={props.label ? 'field' : undefined} ref={wrapRef}>
      {props.label && (
        <span className="field-label" id={`${id}-label`}>
          {props.label}
        </span>
      )}
      <div className="dropdown">
        <button
          ref={btnRef}
          type="button"
          className="select-wrap dropdown-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={props.label ? `${id}-label ${id}-value` : undefined}
          aria-label={props.label ? undefined : props.ariaLabel}
          onClick={() => setOpen((o) => !o)}
        >
          {props.icon && <span className="select-icon">{props.icon}</span>}
          <span id={`${id}-value`} className={`dropdown-value${props.icon ? ' with-icon' : ''}${current ? '' : ' placeholder'}`}>
            {current ? current.label : props.placeholder ?? 'Choose'}
            {current?.hint && <span className="dropdown-hint"> {current.hint}</span>}
          </span>
          <ChevronDown className="select-chev" style={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </button>
        {open && (
          <div className="dropdown-list" style={placement} role="listbox" ref={listRef} aria-label={props.label ?? props.ariaLabel}>
            {props.options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === props.value}
                className="more-item"
                onClick={() => {
                  props.onChange(o.value);
                  setOpen(false);
                }}
              >
                <span className="dropdown-check" aria-hidden="true">
                  {o.value === props.value ? '✓' : ''}
                </span>
                <span>
                  {o.label}
                  {o.hint && <span className="dropdown-hint"> {o.hint}</span>}
                </span>
              </button>
            ))}
            {props.action && (
              <button
                type="button"
                className="more-item more-add"
                onClick={() => {
                  setOpen(false);
                  props.action!.onSelect();
                }}
              >
                <span className="dropdown-check" aria-hidden="true">
                  ＋
                </span>
                <span>{props.action.label}</span>
              </button>
            )}
          </div>
        )}
      </div>
      {props.note && <div className="field-note">{props.note}</div>}
    </div>
  );
}
