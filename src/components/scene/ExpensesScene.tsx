import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Expenses tab scene: a natural cage corner with a sand bath, a coco peat jar and a water bowl.
 * Everything is cut straight from Charlotte's reference sheet: the strip itself (Penny in the bath,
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
  'millie-bath': { x: 184, y: 162.8, w: 360, h: 200 },
  'penny-bath': { x: 252, y: 200, w: 237, h: 147 },
  'millie-jar': { x: 789, y: 167, w: 267, h: 203 },
  'penny-jar': { x: 799, y: 239.7, w: 246, h: 176 },
  'millie-bowl': { x: 1207.7, y: 223.8, w: 309, h: 203 },
  'penny-bowl': { x: 1233.5, y: 245.7, w: 235, h: 179 },
};
/** Her little lines: white arcs over the sand bath, yellow lines at the jar and the bowl. */
const LINES: Record<`${HamsterId}-${Spot}`, { src: string; box: Box }> = {
  'millie-bath': { src: 'millie-bath-arcs', box: { x: 156.8, y: 159.8, w: 74, h: 55 } },
  'penny-bath': { src: 'penny-bath-arcs', box: { x: 207, y: 170, w: 67, h: 51 } },
  'millie-jar': { src: 'jar-lines', box: { x: 1072, y: 112, w: 98, h: 97 } },
  'penny-jar': { src: 'jar-lines', box: { x: 1072, y: 112, w: 98, h: 97 } },
  'millie-bowl': { src: 'millie-bowl-lines', box: { x: 1149.7, y: 254.8, w: 53, h: 51 } },
  'penny-bowl': { src: 'penny-bowl-lines', box: { x: 1173.1, y: 247.8, w: 51, h: 53 } },
};
const MOVE: Record<Spot, string> = { bath: 'digging', jar: 'resting', bowl: 'licking' };
const NAMES: Record<HamsterId, string> = { millie: 'Millie', penny: 'Penny' };

/** Sand grains flicking up from behind her while she digs (left and right of her back). */
function SandFlicks({ b }: { b: Box }) {
  return (
    <>
      <span className="sand-flicks" style={box({ x: b.x + b.w * 0.78, y: b.y - 30, w: 110, h: 110 }, 2)}>
        <i /><i /><i />
      </span>
      <span className="sand-flicks left" style={box({ x: b.x + b.w * 0.22 - 110, y: b.y - 20, w: 110, h: 110 }, 2)}>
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
