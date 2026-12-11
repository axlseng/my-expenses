/**
 * Stacked monthly bar chart. To see a month's exact breakdown: press and hold on the chart,
 * then slide left/right across the bars (a quick tap only shows a hint). Keyboard: arrow keys.
 */
import { useEffect, useRef, useState } from 'react';
import type { Category } from '../domain/types';
import { formatYearMonth, monthShort, parseYearMonth, type YearMonth } from '../lib/dates';
import { niceScale, selectedTotal, type MonthCategoryTotals, type MonthStatus } from '../services/allMonths';
import { showToast } from '../ui/Toast';

export const SCRUB_HOLD_MS = 400;
const MOVE_TOLERANCE = 10;

function axisLabel(cents: number): string {
  const d = cents / 100;
  if (d >= 1000) return `${(d / 1000).toLocaleString('en-SG', { maximumFractionDigits: 1 })}k`;
  return d.toLocaleString('en-SG', { maximumFractionDigits: 0 });
}
function barLabel(cents: number): string {
  return `S$${Math.round(cents / 100).toLocaleString('en-SG')}`;
}

export function MonthlyBars(props: {
  months: YearMonth[];
  totals: MonthCategoryTotals;
  categories: Category[]; // selected, in stack order (first = bottom)
  status: (ym: YearMonth) => MonthStatus;
  selected: YearMonth | null;
  /** Plot height in px. */
  height?: number;
  /** Live while sliding. */
  onScrub: (ym: YearMonth) => void;
  /** Finger lifted (or key pressed): keep this month selected. */
  onSelect: (ym: YearMonth | null) => void;
}) {
  const { months, totals, categories } = props;
  const n = months.length;
  const sel = new Set(categories.map((c) => c.id));
  const barTotals = months.map((ym) => (props.status(ym) === 'nodata' ? 0 : selectedTotal(totals, ym, sel)));
  const { max, step } = niceScale(Math.max(0, ...barTotals));
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  const showValues = n <= 6;

  const areaRef = useRef<HTMLDivElement>(null);
  const [holding, setHolding] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const cb = useRef(props);
  cb.current = props;

  const idxAt = (clientX: number) => {
    const r = areaRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n)));
  };

  // Touch: native listeners so the page stops scrolling only once scrubbing has started.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    let st: { x: number; y: number; timer: number; scrub: boolean; last: YearMonth | null } | null = null;
    const monthsNow = () => cb.current.months;
    const pick = (x: number) => {
      const ym = monthsNow()[idxAt(x)]!;
      if (st && ym !== st.last) {
        st.last = ym;
        cb.current.onScrub(ym);
      }
    };
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0]!;
      const s = { x: t.clientX, y: t.clientY, timer: 0, scrub: false, last: null as YearMonth | null };
      s.timer = window.setTimeout(() => {
        s.scrub = true;
        setHolding(false);
        setScrubbing(true);
        pick(s.x);
      }, SCRUB_HOLD_MS);
      st = s;
      setHolding(true);
    };
    const move = (e: TouchEvent) => {
      if (!st) return;
      const t = e.touches[0]!;
      if (st.scrub) {
        e.preventDefault(); // keep the page still while sliding across bars
        pick(t.clientX);
      } else if (Math.hypot(t.clientX - st.x, t.clientY - st.y) > MOVE_TOLERANCE) {
        window.clearTimeout(st.timer);
        st = null;
        setHolding(false);
      }
    };
    const end = (e: TouchEvent) => {
      if (!st) return;
      window.clearTimeout(st.timer);
      if (st.scrub) {
        e.preventDefault(); // no click afterwards
        if (st.last) cb.current.onSelect(st.last);
      } else if (e.type === 'touchend') {
        showToast({ message: 'Press and hold, then slide across the bars', durationMs: 2200 });
      }
      st = null;
      setHolding(false);
      setScrubbing(false);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  // Mouse (computers and automated tests): same press-hold-slide behaviour with pointer events.
  const mouse = useRef<{ x: number; timer: number; scrub: boolean; last: YearMonth | null; id: number } | null>(null);
  const mDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const s = { x: e.clientX, timer: 0, scrub: false, last: null as YearMonth | null, id: e.pointerId };
    areaRef.current!.setPointerCapture(e.pointerId);
    s.timer = window.setTimeout(() => {
      s.scrub = true;
      setHolding(false);
      setScrubbing(true);
      s.last = months[idxAt(s.x)]!;
      props.onScrub(s.last);
    }, SCRUB_HOLD_MS);
    mouse.current = s;
    setHolding(true);
  };
  const mMove = (e: React.PointerEvent) => {
    const s = mouse.current;
    if (!s || e.pointerId !== s.id) return;
    s.x = e.clientX;
    if (!s.scrub) return;
    const ym = months[idxAt(e.clientX)]!;
    if (ym !== s.last) {
      s.last = ym;
      props.onScrub(ym);
    }
  };
  const mUp = (e: React.PointerEvent) => {
    const s = mouse.current;
    if (!s || e.pointerId !== s.id) return;
    window.clearTimeout(s.timer);
    mouse.current = null;
    setHolding(false);
    setScrubbing(false);
    if (s.scrub && s.last) props.onSelect(s.last);
    else if (e.type === 'pointerup') showToast({ message: 'Press and hold, then slide across the bars', durationMs: 2200 });
  };

  const onKey = (e: React.KeyboardEvent) => {
    const i = props.selected ? months.indexOf(props.selected) : -1;
    if (e.key === 'ArrowRight') props.onSelect(months[Math.min(n - 1, i + 1)]!);
    else if (e.key === 'ArrowLeft') props.onSelect(months[i <= 0 ? 0 : i - 1]!);
    else if (e.key === 'Escape') props.onSelect(null);
    else return;
    e.preventDefault();
  };

  const firstOfYear = (i: number) => i === 0 || parseYearMonth(months[i]!).month === 1;

  return (
    <div className="mbars">
      <div className="mbars-plot" style={props.height ? { height: props.height } : undefined}>
        <div className="mbars-axis" aria-hidden="true">
          {ticks.map((v) => (
            <span key={v} style={{ bottom: `${(v / max) * 100}%` }}>
              {axisLabel(v)}
            </span>
          ))}
        </div>
        <div
          ref={areaRef}
          className={`mbars-area${holding ? ' holding' : ''}${scrubbing ? ' scrubbing' : ''}`}
          tabIndex={0}
          role="group"
          aria-label="Monthly spending chart. Use the left and right arrow keys to see each month's breakdown."
          onPointerDown={mDown}
          onPointerMove={mMove}
          onPointerUp={mUp}
          onPointerCancel={mUp}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={onKey}
        >
          {ticks.map((v) => (
            <span key={v} className="mbars-grid" style={{ bottom: `${(v / max) * 100}%` }} aria-hidden="true" />
          ))}
          {months.map((ym, i) => {
            const status = props.status(ym);
            const total = barTotals[i]!;
            const isSel = props.selected === ym;
            const m = totals.get(ym);
            return (
              <div
                key={ym}
                className={`mbar-slot${isSel ? ' selected' : ''}${props.selected && !isSel ? ' dim' : ''}`}
                data-month={ym}
                aria-hidden="true"
              >
                {status === 'nodata' ? (
                  <div className="mbar-nodata">{showValues ? 'No data' : ''}</div>
                ) : (
                  <div className={`mbar${status === 'current' ? ' current' : ''}`} style={{ height: `${(total / max) * 100}%` }}>
                    {showValues && <span className="mbar-value">{barLabel(total)}</span>}
                    {categories.map((c) => {
                      const cents = m?.get(c.id) ?? 0;
                      if (cents <= 0 || total <= 0) return null;
                      return <span key={c.id} className="mbar-seg" style={{ height: `${(cents / total) * 100}%`, background: c.colour }} />;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mbars-x" aria-hidden="true">
        {months.map((ym, i) => {
          const status = props.status(ym);
          const { month, year } = parseYearMonth(ym);
          const label = n <= 7 ? monthShort(month) : monthShort(month).slice(0, n <= 9 ? 3 : 1);
          return (
            <span key={ym} className={props.selected === ym ? 'on' : ''}>
              {label}
              {status === 'current' ? '*' : status === 'partial' ? '†' : ''}
              <small>{firstOfYear(i) ? `'${String(year).slice(2)}` : ' '}</small>
            </span>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {props.selected ? `${formatYearMonth(props.selected)} selected` : ''}
      </p>
    </div>
  );
}
