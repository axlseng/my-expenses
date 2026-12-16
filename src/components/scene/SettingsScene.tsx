import { useState, type CSSProperties } from 'react';
import { usePlacement, type HamsterId } from '../../services/scene';

/*
 * Settings tab scene: the underground habitat from Charlotte's picture (upscaled x4 so it stays sharp), with two
 * burrows: Millie's (the bigger one, left) and Penny's. Each hamster only ever sleeps in her own burrow.
 * Her picture was narrower than the strip, so soil, grass and a few of her flowers continue on both sides.
 * Sleeping hamsters breathe slowly with her drawn zzz above them; a tap sends a puff of zzz floating up.
 * Positions are in design pixels (1428 x 517), turned into percentages.
 * Built by scripts/scene/settings/ (prep.py, empty.py, compose.py, sprites.py -> boxes.json).
 */
const W = 1428;
const H = 517;
const A = './scene/settings/';
interface Box { x: number; y: number; w: number; h: number }
const box = (b: Box, z?: number): CSSProperties => ({
  left: `${(b.x / W) * 100}%`,
  top: `${(b.y / H) * 100}%`,
  width: `${(b.w / W) * 100}%`,
  height: `${(b.h / H) * 100}%`,
  zIndex: z,
});

const SPRITES: Record<HamsterId, Box> = {
  millie: { x: 681, y: 335, w: 216, h: 112 },
  penny: { x: 1107, y: 351, w: 145, h: 90 },
};
/** Her drawn zzz above each sleeper. */
const ZZZ: Record<HamsterId, Box> = {
  millie: { x: 799, y: 263, w: 73, h: 57 },
  penny: { x: 1187, y: 295, w: 49, h: 37 },
};
/** Her bedding in front of each sleeper. */
const FRONT: Record<HamsterId, Box> = {
  millie: { x: 680, y: 389, w: 217, h: 59 },
  penny: { x: 1108, y: 399, w: 142, h: 43 },
};
const NAMES: Record<HamsterId, string> = { millie: 'Millie', penny: 'Penny' };

export function SettingsScene() {
  const place = usePlacement();
  const [taps, setTaps] = useState<Record<HamsterId, number>>({ millie: 0, penny: 0 });
  const tap = (who: HamsterId) => setTaps((t) => ({ ...t, [who]: t[who] + 1 }));
  const here = (Object.keys(place) as HamsterId[]).filter((who) => place[who] === `set-${who}`);

  return (
    <div className="scene scene-settings" role="img" aria-label="Millie and Penny's burrows" data-testid="scene">
      <img className="scene-bg" src={`${A}settings-bg.png`} alt="" draggable={false} />
      <h1 className="scene-title">
        <img className="scene-title-gear" src={`${A}gear.png`} alt="" draggable={false} />
        Settings
      </h1>
      {here.map((who) => {
        const b = SPRITES[who];
        const z = ZZZ[who];
        return (
          <div key={who} className="scene-group">
            <img className="scene-zzz" src={`${A}${who}-burrow-lines.png`} alt="" style={box(z, 2)} />
            <div className="scene-slot" style={box(b, 3)}>
              <button type="button" className="scene-hamster sleeping" style={{ inset: 0 }} onClick={() => tap(who)} aria-label={NAMES[who]} data-hamster={who} data-toy={`${who}-burrow`}>
                <img src={`${A}${who}-burrow.png`} alt="" draggable={false} />
              </button>
            </div>
            <img className="scene-front" src={`${A}${who}-front.png`} alt="" style={box(FRONT[who], 4)} />
            {taps[who] > 0 && (
              <img
                key={`zzz-${who}-${taps[who]}`}
                className="scene-zzz-pop"
                src={`${A}${who}-burrow-lines.png`}
                alt=""
                style={box({ x: z.x + z.w * 0.2, y: z.y - z.h * 0.1, w: z.w * 1.1, h: z.h * 1.1 }, 6)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
