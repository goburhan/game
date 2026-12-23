import { describe, expect, it } from 'vitest';
import { BARGAINS } from '../src/data/bargains';
import { BOONS } from '../src/data/boons';
import { FUSIONS } from '../src/data/fusions';
import { CHARMS } from '../src/data/weapons';
import { TUNE } from '../src/data/tuning';
import { WEAPON_IDS, arenaWorld, fight } from './helpers';

/** Oyunda mümkün olandan da kalabalık: her lütuf 3. seviye Efsane, bütün Destanlar, tılsımlar ve pazarlıklar. */
describe('etki zinciri en kalabalık yapıda sonlanır', () => {
  for (const wp of WEAPON_IDS) for (const room of [14, 18]) it(`${wp}, oda ${room}`, () => {
    const w = arenaWorld(11, wp, room);
    for (const b of BOONS) { w.boons.push({ id: b.id, level: 3, rarity: 3, m: 1, n: 0, t: 0, a: 0 }); }
    for (const f of FUSIONS) w.addFusion(f.id);
    for (const c of CHARMS.filter((x) => x.weapon === wp)) w.addCharm(c.id);
    for (const b of BARGAINS) w.addBargain(b.id);
    w.recompute();
    let worst = 0;
    for (let i = 0; i < 20; i++) { const l = fight(w, 1); worst = Math.max(worst, l.maxFx); expect(l.bad).toBe(0); expect(l.maxHit).toBeLessThan(1e7); expect(w.queued).toBeLessThan(2000); }
    expect(worst).toBeLessThanOrEqual(TUNE.fx.perStep);
    // düşman kalmadığında kuyruk boşalır
    w.debugClear(); w.waves = []; for (let i = 0; i < 600 && w.queued; i++) { w.step({ mx: 0, my: 0, attack: false, special: false, attackDown: false, specialDown: false, dashDown: false, ultDown: false }); w.events.length = 0; }
    expect(w.queued).toBe(0);
  });
  it('derinlik sınırını aşan etki kuyruğa giremez', () => {
    const w = arenaWorld(1, 'kilic'); let n = 0; w.fx(TUNE.fx.maxDepth + 1, () => n++); w.later(0, TUNE.fx.maxDepth + 1, () => n++); fight(w, 0.2); expect(n).toBe(0);
  });
});
