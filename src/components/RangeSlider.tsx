/**
 * Two-handle month range slider over the rolling 13-month timeline.
 * Handles snap to months, can't cross, and may sit on the same month (a single month).
 * Drag a handle, or tap the track to move the nearest handle there. Keyboard: arrow keys.
 */
import { useRef, useState } from 'react';
import { formatYearMonth, formatYearMonthShort, monthShort, parseYearMonth, type YearMonth } from '../lib/dates';

type Which = 'from' | 'to';

export function RangeSlider(props: {
  months: YearMonth[];
  from: number;
  to: number;
  /** Live while dragging. */
  onChange: (from: number, to: number) => void;
  /** When the finger lifts / key pressed: save the range. */
  onCommit: (from: number, to: number) => void;
}) {
  const { months, from, to } = props;
  const n = months.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ which: Which | 'pending'; id: number; startIdx: number; from: number; to: number } | null>(null);
  const [active, setActive] = useState<Which | null>(null);

  const idxAt = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    const ratio = (clientX - r.left) / r.width;
    return Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
  };
  const pct = (i: number) => (n === 1 ? 0 : (i / (n - 1)) * 100);

  const apply = (which: Which, idx: number, base: { from: number; to: number }) => {
    const next = which === 'from' ? { from: Math.min(idx, base.to), to: base.to } : { from: base.from, to: Math.max(idx, base.from) };
    return next;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const idx = idxAt(e.clientX);
    trackRef.current!.setPointerCapture(e.pointerId);
    let which: Which | 'pending';
    if (from === to && Math.abs(idx - from) <= 1) which = 'pending'; // overlapping: decide by direction
    else which = Math.abs(idx - from) < Math.abs(idx - to) ? 'from' : Math.abs(idx - from) > Math.abs(idx - to) ? 'to' : idx < from ? 'from' : 'to';
    drag.current = { which, id: e.pointerId, startIdx: idx, from, to };
    if (which !== 'pending') {
      setActive(which);
      const next = apply(which, idx, { from, to });
      drag.current.from = next.from;
      drag.current.to = next.to;
      props.onChange(next.from, next.to);
    }
    e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const idx = idxAt(e.clientX);
    if (d.which === 'pending') {
      if (idx === d.startIdx && idx === d.from) return;
      d.which = idx < d.from ? 'from' : 'to';
      setActive(d.which);
    }
    const next = apply(d.which, idx, d);
    if (next.from !== d.from || next.to !== d.to) {
      d.from = next.from;
      d.to = next.to;
      props.onChange(next.from, next.to);
    }
  };
  const end = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    setActive(null);
    props.onCommit(d.from, d.to);
  };

  const onKey = (which: Which) => (e: React.KeyboardEvent) => {
    const cur = which === 'from' ? from : to;
    let idx = cur;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') idx = cur - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') idx = cur + 1;
    else if (e.key === 'Home') idx = 0;
    else if (e.key === 'End') idx = n - 1;
    else return;
    e.preventDefault();
    const next = apply(which, Math.max(0, Math.min(n - 1, idx)), { from, to });
    props.onChange(next.from, next.to);
    props.onCommit(next.from, next.to);
  };

  const count = to - from + 1;
  // Year markers under the first month and under each January.
  const years = months
    .map((ym, i) => ({ ym, i }))
    .filter(({ ym, i }) => i === 0 || parseYearMonth(ym).month === 1)
    .map(({ ym, i }) => ({ i, year: parseYearMonth(ym).year }));

  return (
    <section className="range" aria-labelledby="range-head">
      <div className="range-head">
        <h2 id="range-head">Time Period</h2>
        <span className="range-ends">
          {formatYearMonthShort(months[from]!)}
          {from !== to && ` – ${formatYearMonthShort(months[to]!)}`}
        </span>
        <span className="range-count">
          {count} {count === 1 ? 'month' : 'months'}
        </span>
      </div>
      <div
        className="range-track-wrap"
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="range-track" aria-hidden="true" />
        <div className="range-fill" aria-hidden="true" style={{ left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` }} />
        {months.map((ym, i) => (
          <span key={ym} className={`range-tick${i >= from && i <= to ? ' on' : ''}`} style={{ left: `${pct(i)}%` }} aria-hidden="true" />
        ))}
        {(['from', 'to'] as const).map((which) => {
          const i = which === 'from' ? from : to;
          return (
            <span
              key={which}
              role="slider"
              tabIndex={0}
              className={`range-handle${active === which ? ' active' : ''}`}
              style={{ left: `${pct(i)}%`, zIndex: which === 'to' && to === n - 1 && from === to ? 1 : which === 'from' && from === to ? 2 : 1 }}
              aria-label={which === 'from' ? 'Start month' : 'End month'}
              aria-valuemin={0}
              aria-valuemax={n - 1}
              aria-valuenow={i}
              aria-valuetext={formatYearMonth(months[i]!)}
              onKeyDown={onKey(which)}
            />
          );
        })}
      </div>
      <div className="range-labels" aria-hidden="true">
        {months.map((ym, i) => (
          <span key={ym} className={i >= from && i <= to ? 'on' : ''} style={{ left: `${pct(i)}%` }}>
            {monthShort(parseYearMonth(ym).month)[0]}
          </span>
        ))}
      </div>
      <div className="range-years" aria-hidden="true">
        {years.map(({ i, year }) => (
          <span key={year} style={{ left: `${pct(i)}%` }}>
            {`\u2019${String(year).slice(2)}`}
          </span>
        ))}
      </div>
    </section>
  );
}
