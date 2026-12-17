import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Log tab scene: a foraging corner of the cage with her flower bouquet (lilies, baby's breath, peonies in baby pink,
 * baby blue and white, taken from her own screenshot), a food bowl and a cork bark hide.
 * Everything comes from Charlotte's reference sheet (upscaled x4 so it stays sharp): the strip, her idle
 * forage plants, Millie eating dehydrated tofu (from the strip) and her interaction pictures for the rest.
 * Millie and Penny are bigger than on Home (sized to the toys like her pictures); Millie has the coin picture's streak.
 * Sizes follow her interaction pictures: hamster vs bowl, cork and forage patch; Penny sits up to hold her mealworm upright.
 * Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/log/ (bg0.py, plants.py, build.py, worm.py, penny_bowl.py -> boxes.json).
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
  'millie-plants': { x: 0, y: 101, w: 548, h: 416 },
  'penny-plants': { x: 0, y: 101, w: 548, h: 416 },
  'millie-bowl': { x: 690.2, y: 167.7, w: 237, h: 243 },
  'penny-bowl': { x: 642.8, y: 190.7, w: 226, h: 158 },
  'millie-cork': { x: 1087.1, y: 318.7, w: 190, h: 145 },
  'penny-cork': { x: 1093.9, y: 349.1, w: 174, h: 115 },
};
/** At the bouquet the picture is her own (bouquet with the hamster sitting in it), so it stays still and
 *  only the hamster's part of it is tappable. */
const HIT: Partial<Record<`${HamsterId}-${Spot}`, Box>> = {
  'millie-plants': { x: 160, y: 258, w: 200, h: 160 },
  'penny-plants': { x: 190, y: 312, w: 180, h: 130 },
};
/** Her little lines (none at the bouquet, none for Penny napping under the cork). */
const LINES: Partial<Record<`${HamsterId}-${Spot}`, Box>> = {
  'millie-bowl': { x: 658.0, y: 188.2, w: 44, h: 67 },
  'penny-bowl': { x: 620.5, y: 202.8, w: 43, h: 53 },
  'millie-cork': { x: 1040.5, y: 218.1, w: 70, h: 72 },
};
/** Layers that stay in front of whoever is at that toy. */
const FRONT: Partial<Record<Spot, Box>> = {
  bowl: { x: 615.0, y: 332.0, w: 265, h: 151 },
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
        const hit = HIT[key];
        const hb = hit ?? b;
        const hop = taps[who] > 0 ? (taps[who] % 2 ? 'hop-a' : 'hop-b') : '';
        return (
          <div key={who} className="scene-group">
            {l && <img className="scene-lines" src={`${A}${key}-lines.png`} alt="" style={box(l, 2)} />}
            {hit ? (
              <>
                <img className="scene-front" src={`${A}${key}.png`} alt="" style={box(b, 3)} />
                <div className="scene-slot" style={box(hit, 4)}>
                  <button type="button" className="scene-hamster" style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={key} />
                </div>
              </>
            ) : (
              <div className={`scene-slot ${hop}`} style={box(b, 3)}>
                <button type="button" className={`scene-hamster ${MOVE[spot]}`} style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={key}>
                  <img src={`${A}${key}.png`} alt="" draggable={false} />
                </button>
              </div>
            )}
            {f && <img className="scene-front" src={`${A}${spot}-front.png`} alt="" style={box(f, 4)} />}
            {taps[who] > 0 && (
              <img
                key={`heart-${who}-${taps[who]}`}
                className="scene-heart"
                src={`${HOME}heart.png`}
                alt=""
                style={box({ x: hb.x + hb.w / 2 - 33, y: Math.max(hb.y - 50, 4), w: 66, h: 66 }, 6)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
