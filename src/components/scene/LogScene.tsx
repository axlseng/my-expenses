import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Log tab scene: a foraging corner of the cage with forage plants, a food bowl and a cork bark hide.
 * Everything comes from Charlotte's reference sheet (upscaled x4 so it stays sharp): the strip, her idle
 * forage plants, Millie eating dehydrated tofu (from the strip) and her interaction pictures for the rest.
 * Millie and Penny are scaled to the same size as on Home and Expenses; Millie has the coin picture's streak;
 * Penny's mealworm is drawn in front of the bowl so it can be seen.
 * Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/log/ (bg0.py, plants.py, build.py, worm.py -> boxes.json).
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
/** b placed inside the box of `outer` (for things that hop with the hamster). */
const inside = (b: Box, outer: Box): CSSProperties => ({
  left: `${((b.x - outer.x) / outer.w) * 100}%`,
  top: `${((b.y - outer.y) / outer.h) * 100}%`,
  width: `${(b.w / outer.w) * 100}%`,
  height: `${(b.h / outer.h) * 100}%`,
});

type Spot = 'plants' | 'bowl' | 'cork';
const SPRITES: Record<`${HamsterId}-${Spot}`, Box> = {
  'millie-plants': { x: 188.8, y: 321.4, w: 146, h: 126 },
  'penny-plants': { x: 194.5, y: 351.6, w: 148, h: 96 },
  'millie-bowl': { x: 710.8, y: 199.4, w: 158, h: 162 },
  'penny-bowl': { x: 686.2, y: 238.4, w: 137, h: 79 },
  'millie-cork': { x: 1117.4, y: 365.8, w: 128, h: 98 },
  'penny-cork': { x: 1121.9, y: 387.1, w: 117, h: 76 },
};
/** Her little lines (Penny has none while she naps under the cork). */
const LINES: Partial<Record<`${HamsterId}-${Spot}`, Box>> = {
  'millie-plants': { x: 166.2, y: 312.4, w: 35, h: 37 },
  'penny-plants': { x: 314.1, y: 323.8, w: 40, h: 29 },
  'millie-bowl': { x: 689.3, y: 213.2, w: 29, h: 44 },
  'penny-bowl': { x: 664.7, y: 246.5, w: 28, h: 34 },
  'millie-cork': { x: 1086.3, y: 298.7, w: 48, h: 49 },
};
/** Layers that stay in front of whoever is at that toy. */
const FRONT: Partial<Record<Spot, Box>> = {
  plants: { x: 35.0, y: 434.0, w: 444, h: 41 },
  bowl: { x: 592.0, y: 250.0, w: 310, h: 222 },
};
/** Penny's mealworm, held in front of the bowl. */
const WORM: Box = { x: 714.0, y: 291.0, w: 64, h: 43 };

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
      <h1 className="scene-title">Log Expense</h1>
      {here.map(({ who, spot }) => {
        const key = `${who}-${spot}` as const;
        const b = SPRITES[key];
        const l = LINES[key];
        const f = FRONT[spot];
        const hop = taps[who] > 0 ? (taps[who] % 2 ? 'hop-a' : 'hop-b') : '';
        return (
          <div key={who} className="scene-group">
            {l && <img className="scene-lines" src={`${A}${key}-lines.png`} alt="" style={box(l, 2)} />}
            <div className={`scene-slot ${hop}`} style={box(b, 3)}>
              <button type="button" className={`scene-hamster ${MOVE[spot]}`} style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={key}>
                <img src={`${A}${key}.png`} alt="" draggable={false} />
              </button>
            </div>
            {f && <img className="scene-front" src={`${A}${spot}-front.png`} alt="" style={box(f, 4)} />}
            {key === 'penny-bowl' && (
              <div className={`scene-slot scene-overlay ${hop}`} style={box(b, 5)}>
                <img className="scene-worm" src={`${A}penny-bowl-worm.png`} alt="" style={inside(WORM, b)} />
              </div>
            )}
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
