import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Log tab scene: a foraging corner of the cage with forage plants, a food bowl and a cork bark hide.
 * Everything comes from Charlotte's reference sheet (upscaled x4 so it stays sharp): the strip, her idle
 * forage plants, Millie eating dehydrated tofu (from the strip) and her interaction pictures for the rest.
 * Millie and Penny are a little bigger than on Home (she asked, to suit the toys); Millie has the coin picture's streak;
 * The food bowl is a little smaller than in her sheet so Penny can be seen holding her mealworm upright.
 * Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/log/ (bg0.py, shrink_bowl.py, plants.py, build.py, worm.py, penny_bowl.py -> boxes.json).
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
  'millie-plants': { x: 174.8, y: 297.1, w: 174, h: 150 },
  'penny-plants': { x: 179.2, y: 332.1, w: 179, h: 116 },
  'millie-bowl': { x: 702.6, y: 211.9, w: 190, h: 194 },
  'penny-bowl': { x: 664.5, y: 228.5, w: 182, h: 126 },
  'millie-cork': { x: 1105.4, y: 347.2, w: 152, h: 116 },
  'penny-cork': { x: 1110.9, y: 371.5, w: 140, h: 92 },
};
/** Her little lines (Penny has none while she naps under the cork). */
const LINES: Partial<Record<`${HamsterId}-${Spot}`, Box>> = {
  'millie-plants': { x: 147.7, y: 285.1, w: 41, h: 45 },
  'penny-plants': { x: 322.8, y: 298.7, w: 49, h: 36 },
  'millie-bowl': { x: 676.8, y: 228.4, w: 35, h: 53 },
  'penny-bowl': { x: 646.6, y: 238.2, w: 34, h: 43 },
  'millie-cork': { x: 1068.2, y: 266.6, w: 57, h: 58 },
};
/** Layers that stay in front of whoever is at that toy. */
const FRONT: Partial<Record<Spot, Box>> = {
  plants: { x: 35.0, y: 434.0, w: 444, h: 41 },
  bowl: { x: 623.0, y: 341.0, w: 249, h: 142 },
};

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
