import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Expenses tab scene: a natural cage corner with a sand bath, a coco peat jar and a water bowl.
 * Everything is cut from Charlotte's reference sheet (upscaled x4 so it stays sharp), with Millie and
 * Penny scaled to the same size as on Home and Millie given the coin picture's streak: the strip itself (Penny in the bath,
 * Millie in the jar) and her interaction pictures for the other spots, scaled so each toy matches.
 * Movements follow her captions: digs with sand flicking up, rests inside, licks water.
 * Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/expenses/ (bg2.py, sprites2.py -> boxes.json).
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
  'millie-bath': { x: 274.0, y: 262.8, w: 180, h: 100 },
  'penny-bath': { x: 295.5, y: 255.0, w: 148, h: 92 },
  'millie-jar': { x: 834.0, y: 250.0, w: 171, h: 120 },
  'penny-jar': { x: 854.0, y: 318.7, w: 136, h: 97 },
  'millie-bowl': { x: 1207.7, y: 297.8, w: 196, h: 129 },
  'penny-bowl': { x: 1233.5, y: 301.7, w: 162, h: 123 },
};
/** Her little lines: white arcs over the sand bath, yellow lines at the jar and the bowl. */
const LINES: Record<`${HamsterId}-${Spot}`, { src: string; box: Box }> = {
  'millie-bath': { src: 'millie-bath-arcs', box: { x: 260.4, y: 261.3, w: 37, h: 28 } },
  'penny-bath': { src: 'penny-bath-arcs', box: { x: 266.9, y: 235.2, w: 42, h: 33 } },
  'millie-jar': { src: 'jar-lines', box: { x: 985, y: 196, w: 59, h: 58 } },
  'penny-jar': { src: 'jar-lines', box: { x: 970, y: 264, w: 59, h: 58 } },
  'millie-bowl': { src: 'millie-bowl-lines', box: { x: 1170.9, y: 317.6, w: 34, h: 32 } },
  'penny-bowl': { src: 'penny-bowl-lines', box: { x: 1192.0, y: 303.0, w: 35, h: 36 } },
};
const MOVE: Record<Spot, string> = { bath: 'digging', jar: 'resting', bowl: 'licking' };
const NAMES: Record<HamsterId, string> = { millie: 'Millie', penny: 'Penny' };

/** Sand grains flicking up from behind her while she digs (left and right of her back). */
function SandFlicks({ b }: { b: Box }) {
  const z = b.w * 0.6;
  return (
    <>
      <span className="sand-flicks" style={box({ x: b.x + b.w * 0.78, y: b.y - z * 0.27, w: z, h: z }, 2)}>
        <i /><i /><i />
      </span>
      <span className="sand-flicks left" style={box({ x: b.x + b.w * 0.22 - z, y: b.y - z * 0.18, w: z, h: z }, 2)}>
        <i /><i />
      </span>
    </>
  );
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
        const key = `${who}-${spot}` as const;
        const b = SPRITES[key];
        const l = LINES[key];
        const hop = taps[who] > 0 ? (taps[who] % 2 ? 'hop-a' : 'hop-b') : '';
        return (
          <div key={who} className="scene-group">
            <img className="scene-lines" src={`${A}${l.src}.png`} alt="" style={box(l.box, 2)} />
            {spot === 'bath' && <SandFlicks b={b} />}
            <div className={`scene-slot ${hop}`} style={box(b, 3)}>
              <button type="button" className={`scene-hamster ${MOVE[spot]}`} style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={key}>
                <img src={`${A}${key}.png`} alt="" draggable={false} />
              </button>
            </div>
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
