import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Log tab scene: a foraging corner of the cage with forage plants, a food bowl and a cork bark hide.
 * Everything is cut straight from Charlotte's reference sheet: the strip itself (Penny foraging,
 * Millie eating dehydrated tofu at the bowl) and her interaction pictures for the other spots
 * (Millie foraging, Penny eating a mealworm, both hiding under the cork), scaled so each toy matches.
 * Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/log/ (seg.py, bg.py, cells.py, sprites.py -> boxes.json).
 */
const W = 1428;
const H = 517;
const A = './scene/log/';
const HOME = './scene/home/';
interface Box { x: number; y: number; w: number; h: number }
const box = (b: Box, z?: number): CSSProperties => ({
  left: `${(b.x / W) * 100}%`,
  top: `${(b.y / H) * 100}%`,
  width: `${(b.w / W) * 100}%`,
  height: `${(b.h / H) * 100}%`,
  zIndex: z,
});

type Spot = 'plants' | 'bowl' | 'cork';
const SPRITES: Record<`${HamsterId}-${Spot}`, Box> = {
  'millie-plants': { x: 132, y: 105.3, w: 336, h: 290 },
  'penny-plants': { x: 161, y: 164, w: 290, h: 258 },
  'millie-bowl': { x: 654, y: 39, w: 354, h: 362 },
  'penny-bowl': { x: 624.8, y: 173.6, w: 253, h: 146 },
  'millie-cork': { x: 1035.2, y: 289.6, w: 225, h: 172 },
  'penny-cork': { x: 1066, y: 329.2, w: 201, h: 133 },
};
/** Her little lines (Penny has none while she naps under the cork). */
const LINES: Partial<Record<`${HamsterId}-${Spot}`, Box>> = {
  'millie-plants': { x: 79.8, y: 82.1, w: 78, h: 87 },
  'penny-plants': { x: 372, y: 132, w: 73, h: 57 },
  'millie-bowl': { x: 611, y: 73, w: 64, h: 98 },
  'penny-bowl': { x: 585.1, y: 188.5, w: 52, h: 64 },
  'millie-cork': { x: 980.2, y: 170.8, w: 84, h: 87 },
};
/** Leaves and flowers that stay in front of whoever forages at the plants. */
const PLANTS_FRONT: Box = { x: 164, y: 339, w: 307, h: 79 };
const MOVE: Record<Spot, string> = { plants: 'foraging', bowl: 'eating', cork: 'resting' };
const NAMES: Record<HamsterId, string> = { millie: 'Millie', penny: 'Penny' };

export function LogScene() {
  const place = usePlacement();
  const [taps, setTaps] = useState<Record<HamsterId, number>>({ millie: 0, penny: 0 });
  const tap = (who: HamsterId) => setTaps((t) => ({ ...t, [who]: t[who] + 1 }));
  const here = (Object.keys(place) as HamsterId[])
    .map((who) => ({ who, spot: place[who].replace(/^log-/, '') as Spot, toy: place[who] }))
    .filter((h) => h.toy.startsWith('log-'));

  return (
    <div className="scene scene-log" role="img" aria-label="Millie and Penny's foraging corner" data-testid="scene">
      <img className="scene-bg" src={`${A}log-bg.png`} alt="" draggable={false} />
      {here.map(({ who, spot }) => {
        const key = `${who}-${spot}` as const;
        const b = SPRITES[key];
        const l = LINES[key];
        const hop = taps[who] > 0 ? (taps[who] % 2 ? 'hop-a' : 'hop-b') : '';
        return (
          <div key={who} className="scene-group">
            {l && <img className="scene-lines" src={`${A}${key}-lines.png`} alt="" style={box(l, 2)} />}
            <div className={`scene-slot ${hop}`} style={box(b, 3)}>
              <button type="button" className={`scene-hamster ${MOVE[spot]}`} style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={key}>
                <img src={`${A}${key}.png`} alt="" draggable={false} />
              </button>
            </div>
            {spot === 'plants' && <img className="scene-front" src={`${A}plants-front.png`} alt="" style={box(PLANTS_FRONT, 4)} />}
            {taps[who] > 0 && (
              <img
                key={`heart-${who}-${taps[who]}`}
                className="scene-heart"
                src={`${HOME}heart.png`}
                alt=""
                style={box({ x: b.x + b.w / 2 - 33, y: Math.max(b.y - 50, 4), w: 66, h: 66 }, 6)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
