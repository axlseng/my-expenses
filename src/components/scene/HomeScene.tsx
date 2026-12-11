import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Home tab scene: cosy wooden shelf with a wheel, a gold coin and a hideout.
 * Art comes from Charlotte's design; positions are in the design's pixels
 * (1428 wide, rows 58-575), turned into percentages so it scales with the screen.
 */
const W = 1428;
const H = 517;
const Y0 = 58;
const A = './scene/home/';
interface Box { x: number; y: number; w: number; h: number }
const box = (b: Box, z?: number): CSSProperties => ({
  left: `${(b.x / W) * 100}%`,
  top: `${((b.y - Y0) / H) * 100}%`,
  width: `${(b.w / W) * 100}%`,
  height: `${(b.h / H) * 100}%`,
  zIndex: z,
});
/** Same, but relative to a parent box (used inside the hideout door). */
const inBox = (b: Box, p: Box): CSSProperties => ({
  left: `${((b.x - p.x) / p.w) * 100}%`,
  top: `${((b.y - p.y) / p.h) * 100}%`,
  width: `${(b.w / p.w) * 100}%`,
  height: `${(b.h / p.h) * 100}%`,
});

const SPRITES: Record<string, Box> = {
  'millie-wheel': { x: 279.5, y: 327, w: 201, h: 147 },
  'penny-wheel': { x: 267, y: 326, w: 207, h: 150 },
  'millie-coin': { x: 1017, y: 276, w: 169, h: 226 },
  'penny-coin': { x: 1022.5, y: 333, w: 163, h: 170 },
  'millie-peek': { x: 701, y: 362, w: 158, h: 132 },
  'penny-peek': { x: 701, y: 338, w: 156, h: 154 },
};
const DISK: Box = { x: 255, y: 215, w: 262, h: 262 };          // wheel opening (r = 131 around 386, 346)
const DOOR: Box = { x: 699, y: 329, w: 161, h: 165 };          // hideout doorway
const COIN_IDLE: Box = { x: 1048, y: 378, w: 104, h: 127 };
const LINES_L: Box = { x: 188, y: 198, w: 70, h: 72 };
const LINES_R: Box = { x: 518, y: 383, w: 64, h: 75 };
const COIN_LINES: Record<HamsterId, Box> = {
  millie: { x: 1186, y: 240, w: 76, h: 88 },
  penny: { x: 1175, y: 292, w: 76, h: 88 },
};
const CLOTH: Box = { x: 1090, y: 575, w: 210, h: 57 };
const NAMES: Record<HamsterId, string> = { millie: 'Millie', penny: 'Penny' };

function Hamster({ who, sprite, style, onTap }: { who: HamsterId; sprite: string; style: CSSProperties; onTap: () => void }) {
  return (
    <button type="button" className="scene-hamster" style={style} onClick={onTap} aria-label={NAMES[who]} data-hamster={who} data-toy={sprite}>
      <img src={`${A}${sprite}.png`} alt="" draggable={false} />
    </button>
  );
}

export function HomeScene() {
  const place = usePlacement();
  // Each tap bumps a counter: it restarts the hop and the heart.
  const [taps, setTaps] = useState<Record<HamsterId, number>>({ millie: 0, penny: 0 });
  const tap = (who: HamsterId) => setTaps((t) => ({ ...t, [who]: t[who] + 1 }));
  const at = (toy: string) => (Object.keys(place) as HamsterId[]).find((h) => place[h] === toy);
  const runner = at('home-wheel');
  const holder = at('home-coin');
  const peeker = at('home-hideout');

  const heart = (who: HamsterId, b: Box) =>
    taps[who] > 0 && (
      <img
        key={`heart-${who}-${taps[who]}`}
        className="scene-heart"
        src={`${A}heart.png`}
        alt=""
        style={box({ x: b.x + b.w / 2 - 33, y: b.y - 50, w: 66, h: 66 }, 6)}
      />
    );
  const hopClass = (who: HamsterId) => (taps[who] > 0 ? (taps[who] % 2 ? 'hop-a' : 'hop-b') : '');

  return (
    <div className="scene scene-home" role="img" aria-label="Millie and Penny's shelf" data-testid="scene">
      <h1 className="sr-only">Home</h1>
      <img className="scene-bg" src={`${A}home-bg.png`} alt="" draggable={false} />

      {runner && (
        <>
          {/* Penny runs to the right (wheel turns anticlockwise), Millie to the left (clockwise) */}
          <div className={`scene-disk${runner === 'millie' ? ' cw' : ''}`} style={box(DISK, 1)}>
            <img src={`${A}wheel-spokes.png`} alt="" draggable={false} />
          </div>
          <img className="scene-lines" src={`${A}wheel-lines-left.png`} alt="" style={box(LINES_L, 2)} />
          <img className="scene-lines alt" src={`${A}wheel-lines-right.png`} alt="" style={box(LINES_R, 2)} />
          <div className={`scene-slot running ${hopClass(runner)}`} style={box(SPRITES[`${runner}-wheel`]!, 3)}>
            <Hamster who={runner} sprite={`${runner}-wheel`} style={{ inset: 0 }} onTap={() => tap(runner)} />
          </div>
          {heart(runner, SPRITES[`${runner}-wheel`]!)}
        </>
      )}

      {holder ? (
        <>
          <img className="scene-sparkle" src={`${A}coin-lines.png`} alt="" style={box(COIN_LINES[holder], 2)} />
          <div className={`scene-slot ${hopClass(holder)}`} style={box(SPRITES[`${holder}-coin`]!, 3)}>
            <Hamster who={holder} sprite={`${holder}-coin`} style={{ inset: 0 }} onTap={() => tap(holder)} />
          </div>
          {heart(holder, SPRITES[`${holder}-coin`]!)}
        </>
      ) : (
        <img className="scene-toy" src={`${A}coin-idle.png`} alt="" style={box(COIN_IDLE, 2)} data-testid="coin-idle" />
      )}

      {peeker && (
        <>
          <div className="scene-door" style={box(DOOR, 3)}>
            <div className={`scene-slot ${hopClass(peeker)}`} style={inBox(SPRITES[`${peeker}-peek`]!, DOOR)}>
              <Hamster who={peeker} sprite={`${peeker}-peek`} style={{ inset: 0 }} onTap={() => tap(peeker)} />
            </div>
          </div>
          {heart(peeker, { ...SPRITES[`${peeker}-peek`]!, y: SPRITES[`${peeker}-peek`]!.y + 6 })}
        </>
      )}

      <img className="scene-cloth" src={`${A}home-cloth.png`} alt="" style={box(CLOTH, 4)} />
    </div>
  );
}
