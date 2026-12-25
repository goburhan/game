import { describe, expect, it } from 'vitest';
import { BOONS, BOON_BY_ID } from '../src/data/boons';
import { FUSION_BY_ID } from '../src/data/fusions';
import { TUNE } from '../src/data/tuning';
import { boonValid, godCount, makeOffer, pendingFusion } from '../src/sim/offers';
import { Rng } from '../src/sim/rng';
import { ROOMS } from '../src/data/regions';
import { buildWaves, enemyCount, rollDoors } from '../src/sim/rooms';
import { World } from '../src/sim/world';
import { WEAPON_IDS, cfg } from './helpers';
import type { Card } from '../src/sim/types';

const take = (w: World, c: Card): void => { if (c.type === 'fusion') w.addFusion(c.id); else { if (c.replaces) w.boons = w.boons.filter((b) => b.id !== c.replaces); w.boons = w.boons.filter((b) => b.id !== c.id); w.addBoon(c.id, c.rarity, c.level); } };

describe('kart üreticisi', () => {
  it('600 koşuluk rastgele çekilişte geçersiz, tekrarlı ya da taşan kart çıkmaz', () => {
    for (let seed = 1; seed <= 600; seed++) {
      const w = new World(cfg(seed, WEAPON_IDS[seed % 3])); w.begin(); let dry = 0;
      for (let k = 0; k < 16; k++) {
        const o = makeOffer(w, { kind: 'boon', god: w.rng.pick(w.gods), bump: 0, min: 0 });
        if (o.kind === 'fusion') { const f = FUSION_BY_ID[o.cards[0]!.id]!; for (const g of f.gods) expect(godCount(w, g)).toBeGreaterThanOrEqual(2); take(w, o.cards[0]!); k--; continue; }
        expect(o.cards).toHaveLength(3); expect(new Set(o.cards.map((c) => c.id)).size).toBe(3);
        for (const c of o.cards) {
          const d = BOON_BY_ID[c.id]!; expect(d).toBeTruthy(); expect(boonValid(w, d), c.id).toBe(true); expect(c.level).toBeGreaterThanOrEqual(1); expect(c.level).toBeLessThanOrEqual(3); expect(w.gods).toContain(d.god);
          if (c.tag === 'swap') expect(BOON_BY_ID[c.replaces]!.slot).toBe(d.slot); if (c.tag === 'up') expect(w.boons.some((b) => b.id === c.id)).toBe(true);
          if (k === 0) expect(['attack', 'special', 'dash']).toContain(d.slot);
        }
        // güvence: üç kuru teklifin ardından en az bir Destansı
        if (o.cards.some((c) => c.rarity >= 2)) dry = 0; else dry++; expect(dry).toBeLessThanOrEqual(TUNE.rarity.pity);
        take(w, w.rng.pick(o.cards));
        const slots = w.boons.filter((b) => BOON_BY_ID[b.id]!.slot !== 'passive').map((b) => BOON_BY_ID[b.id]!.slot); expect(new Set(slots).size).toBe(slots.length);
      }
      expect(w.fusions.length).toBeLessThanOrEqual(TUNE.maxFusions);
    }
  });
  it('iki tanrıdan ikişer lütuf olunca sıradaki teklif Destan’dır; reddedilince kart gelir', () => {
    const w = new World(cfg(3)); w.begin(); w.addBoon('u_attack', 0, 2); w.addBoon('o_dash', 0, 2);
    expect(pendingFusion(w)).toBeTruthy(); expect(makeOffer(w, { kind: 'boon', god: w.gods[0]!, bump: 0, min: 0 }).kind).toBe('fusion');
    expect(makeOffer(w, { kind: 'boon', god: w.gods[0]!, bump: 0, min: 0 }, true).kind).toBe('boon');
  });
  it('her şey 3. seviyeyken üretici boş ama geri çevrilebilir teklif verir', () => {
    const w = new World(cfg(3)); w.begin(); w.boons = BOONS.map((b) => ({ id: b.id, level: 3, rarity: 1 as const, m: 1, n: 0, t: 0, a: 0 })); w.fusions = [1, 2].map((i) => ({ id: `x${i}`, level: 1, rarity: 3 as const, m: 1, n: 0, t: 0, a: 0 }));
    const o = makeOffer(w, { kind: 'boon', god: 'od', bump: 0, min: 0 }); expect(o.cards).toHaveLength(0); expect(o.canDecline).toBe(true);
  });
  it('asgari nadirlik ve yükseltme uygulanır', () => {
    for (let s = 1; s < 200; s++) { const w = new World(cfg(s)); w.begin(); for (const c of makeOffer(w, { kind: 'boon', god: w.gods[0]!, bump: 0, min: 2 }).cards) expect(c.rarity).toBeGreaterThanOrEqual(2); }
  });
  it('tılsım teklifi yalnızca eldeki silahındır; pazarlık yinelenmez', () => {
    for (const wp of WEAPON_IDS) { const w = new World(cfg(9, wp)); w.begin(); expect(makeOffer(w, { kind: 'charm' }).cards.length).toBe(3); }
    const w = new World(cfg(9)); w.begin(); const seen = new Set<string>(); for (let i = 0; i < 6; i++) { const o = makeOffer(w, { kind: 'bargain' }); expect(seen.has(o.cards[0]!.id)).toBe(false); seen.add(o.cards[0]!.id); w.addBargain(o.cards[0]!.id); }
    expect(makeOffer(w, { kind: 'bargain' }).cards).toHaveLength(0);
  });
});
describe('odalar', () => {
  it('kapılar 2–3 tane, birbirinden farklı ödüllüdür', () => {
    const w = new World(cfg(1)); w.begin();
    for (let s = 1; s < 800; s++) for (const n of [2, 4, 5, 8, 11, 14, 17, 20, 23]) {
      const d = rollDoors(new Rng(s), n, { gods: w.gods, owned: { ulgen: 1, od: 0, ayaz: 0, yel: 2, umay: 0 }, charmTaken: s % 2 === 0, hpRatio: (s % 10) / 10, bargains: s % 7, cile: s % 6 });
      expect(d.length).toBeGreaterThanOrEqual(2); expect(d.length).toBeLessThanOrEqual(3); expect(new Set(d.map((x) => x.reward + x.god)).size).toBe(d.length);
    }
  });
  it('dalgalar boş değildir, düşman sayısı 22’den 64’e çıkar, tür sınırları tutar', () => {
    expect(enemyCount(1)).toBe(22); expect(enemyCount(ROOMS - 1)).toBeGreaterThanOrEqual(64);
    for (let s = 1; s < 60; s++) for (let n = 1; n < ROOMS; n++) { if (n % 6 === 0) continue; const v = buildWaves(new Rng(s), n); expect(v.length).toBeGreaterThan(0); expect(v.flat().length).toBeGreaterThanOrEqual(enemyCount(n)); for (const x of v) { expect(x.length).toBeGreaterThan(0); expect(x.length).toBeLessThanOrEqual(TUNE.wave.alive - 4); expect(x.filter((k) => k === 'davulcu').length).toBeLessThanOrEqual(1); expect(x.filter((k) => k === 'yarik' || k === 'balbal').length).toBeLessThanOrEqual(4); } }
  });
});
