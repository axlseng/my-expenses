import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Expenses tab scene: a natural cage corner with a sand bath, a coco peat jar and a water bowl.
 * Background from Charlotte's design; Millie and Penny are made from the Home sprites so they look
 * the same on every tab. Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/expenses/ (bg.py, sprites.py -> boxes.json).
 */
const W = 1428;
const H = 517;
const A = './scene/expenses/';
const HOME = './scene/home/';
interface Box { x: number; y: number; w: number; h: number }
const box = (b: Box, z?: number): CSSProperties => ({
  left: `${(b.x / W) * 100}%`,
  top: `${(b.y / H) * 100}%`,
  width: `${(b.w / W) * 100}%`,
  height: `${(b.h / H) * 100}%`,
  zIndex: z,
});

type Spot = 'bath' | 'jar' | 'bowl';
const SPRITES: Record<`${HamsterId}-${Spot}`, Box> = {
  'millie-bath': { x: 255.5, y: 224.1, w: 213, h: 157 },
  'penny-bath': { x: 265.5, y: 234.6, w: 193, h: 142 },
  'millie-jar': { x: 804, y: 191.7, w: 228, h: 138 },
  'penny-jar': { x: 808, y: 211.9, w: 220, h: 117 },
  'millie-bowl': { x: 1130.5, y: 207, w: 203, h: 149 },
  'penny-bowl': { x: 1140.5, y: 221, w: 183, h: 135 },
};
/** Sand and coco peat in front of the hamster, so she sits in it. */
const FRONT: Partial<Record<Spot, Box>> = {
  bath: { x: 205, y: 330, w: 315, h: 65 },
  jar: { x: 772, y: 318, w: 292, h: 122 },
};
const NAMES: Record<HamsterId, string> = { millie: 'Millie', penny: 'Penny' };

function lines(spot: Spot, b: Box): { src: string; box: Box } {
  if (spot === 'bath') return { src: `${HOME}wheel-lines-left.png`, box: { x: b.x - 30, y: b.y - 12, w: 70, h: 72 } };
  if (spot === 'jar') return { src: `${HOME}coin-lines.png`, box: { x: 1016, y: 168, w: 76, h: 88 } };
  return { src: `${HOME}coin-lines.png`, box: { x: b.x + b.w - 18, y: b.y - 14, w: 76, h: 88 } };
}

export function ExpensesScene() {
  const place = usePlacement();
  const [taps, setTaps] = useState<Record<HamsterId, number>>({ millie: 0, penny: 0 });
  const tap = (who: HamsterId) => setTaps((t) => ({ ...t, [who]: t[who] + 1 }));
  const here = (Object.keys(place) as HamsterId[])
    .map((who) => ({ who, spot: place[who].replace(/^exp-/, '') as Spot, toy: place[who] }))
    .filter((h) => h.toy.startsWith('exp-'));

  return (
    <div className="scene scene-expenses" role="img" aria-label="Millie and Penny's cage" data-testid="scene">
      <img className="scene-bg" src={`${A}expenses-bg.png`} alt="" draggable={false} />
      <h1 className="scene-title">Expenses</h1>
      {here.map(({ who, spot }) => {
        const b = SPRITES[`${who}-${spot}`];
        const l = lines(spot, b);
        const f = FRONT[spot];
        const hop = taps[who] > 0 ? (taps[who] % 2 ? 'hop-a' : 'hop-b') : '';
        return (
          <div key={who} className="scene-group">
            <img className={spot === 'bath' ? 'scene-lines' : 'scene-sparkle'} src={l.src} alt="" style={box(l.box, 2)} />
            <div className={`scene-slot ${hop}`} style={box(b, 3)}>
              <button type="button" className="scene-hamster" style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={`${who}-${spot}`}>
                <img src={`${A}${who}-${spot}.png`} alt="" draggable={false} />
              </button>
            </div>
            {f && <img className="scene-front" src={`${A}${spot}-front.png`} alt="" style={box(f, 4)} />}
            {taps[who] > 0 && (
              <img
                key={`heart-${who}-${taps[who]}`}
                className="scene-heart"
                src={`${HOME}heart.png`}
                alt=""
                style={box({ x: b.x + b.w / 2 - 33, y: b.y - 50, w: 66, h: 66 }, 6)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
