import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { useDb, useToday } from '../state/AppContext';
import { HAMSTER_MAX, countLoggedToday, hamsterVersion } from '../services/hamster';
import { showToast } from '../ui/Toast';

/** Pixel hamster on Home whose cheeks fill up with each expense logged today. */
export function HamsterBuddy() {
  const db = useDb();
  const today = useToday();
  const count = useLiveQuery(() => countLoggedToday(db, today), [db, today]);
  const version = hamsterVersion(count ?? 0);
  const prev = useRef<number | null>(null);
  const [bounce, setBounce] = useState(false);

  useEffect(() => {
    if (count === undefined) return;
    if (prev.current !== null && version > prev.current) {
      setBounce(true);
      const t = window.setTimeout(() => setBounce(false), 700);
      prev.current = version;
      return () => window.clearTimeout(t);
    }
    prev.current = version;
  }, [count, version]);

  const n = count ?? 0;
  const say = () =>
    showToast({
      message:
        n === 0
          ? 'Nothing logged today yet. Each log fills her cheeks!'
          : version >= HAMSTER_MAX
            ? `${n} logged today. Her cheeks are full!`
            : `${n} logged today. Log more to fill her cheeks!`,
    });

  return (
    <button
      type="button"
      className={`hamster-buddy${bounce ? ' bounce' : ''}`}
      onClick={say}
      aria-label={`Hamster: ${n} expense${n === 1 ? '' : 's'} logged today`}
      data-testid="hamster"
      data-version={version}
    >
      {/* All four pictures stay loaded so switching is instant and works offline. */}
      {[1, 2, 3, 4].map((v) => (
        <img key={v} src={`./hamster/hamster-${v}.png`} alt="" hidden={v !== version} draggable={false} />
      ))}
    </button>
  );
}
