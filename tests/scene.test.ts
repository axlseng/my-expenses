import { describe, expect, it } from 'vitest';
import { HAMSTERS, TOYS, shuffle } from '../src/services/scene';

describe('hamster scene shuffle', () => {
  it('puts each hamster on a different toy, every time', () => {
    for (let i = 0; i < 500; i++) {
      const p = shuffle();
      expect(TOYS.map((t) => t.id)).toContain(p.millie);
      expect(TOYS.map((t) => t.id)).toContain(p.penny);
      expect(p.millie).not.toBe(p.penny);
    }
  });
  it('can reach every toy for both hamsters', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const p = shuffle();
      for (const h of HAMSTERS) seen.add(`${h}:${p[h]}`);
    }
    const reachable = HAMSTERS.reduce((n, h) => n + TOYS.filter((t) => !t.only || t.only === h).length, 0);
    expect(seen.size).toBe(reachable);
  });
  it('only ever puts a hamster in its own burrow', () => {
    for (let i = 0; i < 500; i++) {
      const p = shuffle();
      expect(p.millie).not.toBe('set-penny');
      expect(p.penny).not.toBe('set-millie');
    }
  });
  it('handles edge random values', () => {
    const p = shuffle(() => 0.999999);
    expect(p.millie).not.toBe(p.penny);
  });
});
