/**
 * 2×3 category tiles: the first five active categories (Settings order), then "More".
 * More opens a list of the remaining active categories, ending with "+ Add New Category".
 */
import { useEffect, useRef, useState } from 'react';
import type { Category } from '../../domain/types';
import { ChevronDown } from '../icons';
import { usePopoverPlacement } from './usePopoverPlacement';

export function CategoryGrid(props: {
  active: Category[];
  selectedId: string | null;
  /** The selected category if it is archived (only possible when editing old records). */
  selectedArchived?: Category | null;
  onSelect: (id: string) => void;
  onAddNew: () => void;
}) {
  const quick = props.active.slice(0, 5);
  const rest = props.active.slice(5);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const placement = usePopoverPlacement(open, gridRef, rest.length + 1);
  const selectedInMore =
    rest.find((c) => c.id === props.selectedId) ??
    (props.selectedArchived && props.selectedArchived.id === props.selectedId ? props.selectedArchived : null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const slots: Array<Category | null> = [...quick];
  while (slots.length < 5) slots.push(null);

  return (
    <div className="cat-grid-wrap" ref={wrapRef}>
      <div className="cat-grid" role="radiogroup" aria-label="Category" ref={gridRef}>
        {slots.map((c, i) =>
          c ? (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={props.selectedId === c.id}
              className="cat-tile"
              onClick={() => {
                setOpen(false);
                props.onSelect(c.id);
              }}
            >
              <span className="cat-emoji" aria-hidden="true">
                {c.emoji}
              </span>
              <span className="cat-name">{c.name}</span>
              {props.selectedId === c.id && <span className="tick" aria-hidden="true">✓</span>}
            </button>
          ) : (
            <div key={`empty-${i}`} className="cat-tile cat-tile-empty" aria-hidden="true" />
          ),
        )}
        <button
          type="button"
          className="cat-tile"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-checked={!!selectedInMore}
          role="radio"
          aria-label={selectedInMore ? `More categories, selected: ${selectedInMore.name}` : 'More categories'}
          onClick={() => setOpen((o) => !o)}
        >
          {selectedInMore ? (
            <>
              <span className="cat-emoji" aria-hidden="true">
                {selectedInMore.emoji}
              </span>
              <span className="cat-name">
                {selectedInMore.name}
                <ChevronDown width={14} height={14} style={{ verticalAlign: '-2px', marginLeft: 2 }} />
              </span>
              <span className="tick" aria-hidden="true">✓</span>
            </>
          ) : (
            <>
              <span className="cat-emoji more-dots" aria-hidden="true">
                •••
              </span>
              <span className="cat-name">More</span>
            </>
          )}
        </button>
      </div>
      {open && (
        <div className="more-pop" style={placement} role="listbox" aria-label="More categories">
          {rest.map((c) => (
            <button
              key={c.id}
              type="button"
              role="option"
              aria-selected={props.selectedId === c.id}
              className="more-item"
              onClick={() => {
                props.onSelect(c.id);
                setOpen(false);
              }}
            >
              <span aria-hidden="true">{c.emoji}</span>
              <span>{c.name}</span>
              {props.selectedId === c.id && <span className="tick-inline">✓</span>}
            </button>
          ))}
          <button
            type="button"
            className="more-item more-add"
            onClick={() => {
              setOpen(false);
              props.onAddNew();
            }}
          >
            <span aria-hidden="true">＋</span>
            <span>Add New Category</span>
          </button>
        </div>
      )}
    </div>
  );
}
