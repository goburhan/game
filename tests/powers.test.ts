import { describe, expect, it } from 'vitest';
import { BARGAINS } from '../src/data/bargains';
import { BOONS } from '../src/data/boons';
import { FUSIONS } from '../src/data/fusions';
import { CHARMS } from '../src/data/weapons';
import type { World } from '../src/sim/world';
import { WEAPON_IDS, arenaWorld, fight } from './helpers';
import type { WeaponId } from '../src/sim/types';

const SEC = 14;
/** Aynı savaşı güçle ve güçsüz oynatır; en az bir tohumda sonuç değişmelidir. Her denemede sayılar sağlam kalmalıdır. */
const SCENES: [number, number][] = [[5, 9], [6, 14], [7, 6], [8, 16], [9, 12], [10, 24], [11, 15], [12, 17], [13, 11], [14, 5], [23, 18], [24, 22], [15, 16], [16, 10], [17, 9], [18, 16], [19, 14], [20, 8], [21, 17], [22, 13]];
const cache = new Map<string, string>();
function differs(wp: WeaponId, name: string, prep: (w: World) => void, add: (w: World) => void): void {
  let changed = false;
  for (const [seed, room] of SCENES) {
    const key = `${wp}|${name}|${seed}`;
    if (!cache.has(key)) { const a = arenaWorld(seed, wp, room); prep(a); a.player.gauge = 1; cache.set(key, fight(a, SEC).digest); }
    const w = arenaWorld(seed, wp, room); prep(w); add(w); w.player.gauge = 1; const l = fight(w, SEC);
    expect(l.bad).toBe(0); expect(l.dmg).toBeGreaterThan(0); expect(l.maxFx).toBeLessThanOrEqual(60);
    if (l.digest !== cache.get(key)) { changed = true; break; }
  }
  expect(changed, 'güç savaşı hiç değiştirmedi').toBe(true);
}
const none = (): void => undefined;
/** Pasiflerin besleneceği temel lütuf. */
const FEED: Record<string, string> = { ulgen: 'u_attack', od: 'o_attack', ayaz: 'a_attack', yel: 'y_attack', umay: 'm_attack' };

describe('içerik sayıları', () => {
  it('35 lütuf, 10 Destan, 16 tılsım, 6 pazarlık; kimlik ve açıklamalar tekil', () => {
    expect([BOONS.length, FUSIONS.length, CHARMS.length, BARGAINS.length]).toEqual([35, 10, 16, 6]);
    const all = [...BOONS, ...FUSIONS, ...CHARMS, ...BARGAINS];
    expect(new Set(all.map((x) => x.id)).size).toBe(67); expect(new Set(all.map((x) => x.name)).size).toBe(67); expect(new Set(all.map((x) => x.desc)).size).toBe(67);
    for (const x of all) expect(x.desc.split(/\s+/).length, x.name).toBeLessThanOrEqual(16);
  });
});
for (const wp of WEAPON_IDS) describe(`güçler: ${wp}`, () => {
  for (const b of BOONS) it(`${b.id} ${b.name}`, () => {
    const feed = (w: World): void => { if (b.slot !== 'passive') return; w.addBoon(FEED[b.god]!, 1, 1); if (b.needs === 'bird') { w.addBird('kus'); w.addBird('kus'); } };
    differs(wp, b.slot === 'passive' ? b.god : '', feed, (w) => w.addBoon(b.id, 0, 1));
    const w = arenaWorld(5, wp); w.addBoon(FEED[b.god]!, 3, 3); w.addBoon(b.id, 3, 3); expect(fight(w, SEC).bad).toBe(0);
  });
  for (const f of FUSIONS) it(`${f.id} ${f.name}`, () => {
    const prep = (w: World): void => (['attack', 'special', 'dash', 'ult'] as const).forEach((s, i) => { w.addBoon(BOONS.find((b) => b.god === f.gods[i % 2] && b.slot === s)!.id, 1, 1); });
    if (f.id === 'f_anka') {
      // Anka ölüm anında uyanır: aynı ölümcül darbe birinde öldürür, ötekinde diriltir
      const die = (on: boolean): World => { const w = arenaWorld(5, wp, 9); prep(w); if (on) w.addFusion(f.id); w.immortal = false; w.fatal('kozcu'); return w; };
      expect(die(false).phase).toBe('dead'); const w = die(true); expect(w.phase).not.toBe('dead'); expect(w.player.hp).toBeGreaterThan(0); w.immortal = true; expect(fight(w, SEC).bad).toBe(0); w.immortal = false; w.fatal('kozcu'); expect(w.phase, 'bölge başına bir kez').toBe('dead'); return;
    }
    differs(wp, f.id, prep, (w) => w.addFusion(f.id));
  });
  for (const c of CHARMS.filter((x) => x.weapon === wp)) it(`${c.id} ${c.name}`, () => differs(wp, '', none, (w) => w.addCharm(c.id)));
  for (const b of BARGAINS) it(`${b.id} ${b.name}`, () => differs(wp, '', none, (w) => w.addBargain(b.id)));
});
