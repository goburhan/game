import { describe, expect, it } from 'vitest';
import { TUNE } from '../src/data/tuning';
import { Rng } from '../src/sim/rng';
import { rollDoors } from '../src/sim/rooms';
import { emptyInput, type RunSave } from '../src/sim/types';
import { World } from '../src/sim/world';
import { cfg, crewCfg } from './helpers';

const idle = emptyInput();
const until = (w: World, f: () => boolean, max = 60 * 20): void => { for (let i = 0; i < max && !f(); i++) w.step(idle); };
const doors = (seed: number, n: number) => rollDoors(new Rng(seed), n, { gods: ['ulgen', 'od', 'ayaz', 'yel'], owned: { ulgen: 0, od: 0, ayaz: 0, yel: 0, umay: 0 }, charmTaken: false, hpRatio: 1, bargains: 0, cile: 0 });

describe('can kapısı', () => {
  it('sık çıkar, her bölgenin üçüncü odasından önce kesindir', () => {
    let n = 0; for (let s = 1; s <= 400; s++) { if (doors(s, 2).some((d) => d.reward === 'hp')) n++; for (const r of [3, 9, 15]) expect(doors(s, r).filter((d) => d.reward === 'hp')).toHaveLength(1); }
    expect(n).toBeGreaterThan(120); expect(n).toBeLessThan(280);
  });
  it('oda bitince azami canı artırır, kayıttan dönünce durur', () => {
    const w = new World(cfg(4)); w.begin(); expect(w.player.maxHp).toBe(TUNE.player.hp);
    w.debugGoto(2, 'room'); w.reward = 'hp'; w.rewardGod = null; w.immortal = true; w.player.hp = 20; until(w, () => w.phase === 'fight'); until(w, () => { if (w.phase === 'fight') w.debugClear(); return w.phase === 'doors'; });
    const want = TUNE.player.hp + TUNE.vigor.add[0]; expect(w.player.maxHp).toBe(want); expect(w.player.hp).toBeGreaterThanOrEqual(20 + TUNE.vigor.heal - 0.01);
    const s = JSON.parse(JSON.stringify(w.save())) as RunSave, b = World.load(s); expect(b.player.maxHp).toBe(want);
    delete s.vigor; expect(World.load(s).player.maxHp).toBe(TUNE.player.hp);
    w.addBargain('kalp'); expect(w.player.maxHp).toBe(Math.round(want / 2));
  });
  it('birlikte oyunda herkesin canı artar', () => {
    const w = new World(crewCfg(4, 3)); w.begin(); w.debugGoto(2, 'room'); w.reward = 'hp'; w.rewardGod = null; w.immortal = true; const inp = w.seats.map(() => emptyInput());
    for (let i = 0; i < 60 * 40 && w.phase !== 'doors'; i++) { if (w.phase === 'fight') w.debugClear(); w.step(inp); }
    for (const s of w.seats) expect(s.player.maxHp).toBe(TUNE.player.hp + TUNE.vigor.add[0]);
    for (const s of World.load(JSON.parse(JSON.stringify(w.save())) as RunSave).seats) expect(s.player.maxHp).toBe(TUNE.player.hp + TUNE.vigor.add[0]);
  });
});
describe('oda oda artan zorluk', () => {
  it('her odada düşman daha sert, daha dayanıklı ve daha sık vurur', () => {
    const w = new World(cfg(2)); w.begin(); let last = [0, 0, 0, 0];
    for (const r of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23]) { w.debugGoto(r, 'room'); const now = [w.dmgScale, w.hpScale, w.rate, w.pace]; now.forEach((v, i) => expect(v).toBeGreaterThan(last[i]!)); last = now; }
  });
  it('kalabalık, duran oyuncuyu kendi vuruşunun önünden itmez', () => {
    for (const seed of [13, 39, 65, 78, 91]) {
      const w = new World(cfg(seed)); w.begin(); w.debugGoto(1, 'room'); let i = 0; for (; i < 60 * 40 && w.phase !== 'dead'; i++) w.step(idle);
      expect(w.phase).toBe('dead'); expect(i / 60).toBeLessThan(25);
    }
  });
});
describe('can nereden gelir', () => {
  it('patrondan sonra can gelmez, pınar iyileştirir; Öz Su pınarı güçlendirir', () => {
    for (const extra of [0, 20]) {
      const c = cfg(3); c.meta = { ...c.meta, regionHeal: extra }; const w = new World(c); w.begin(); w.immortal = true;
      w.debugGoto(5, 'spring'); until(w, () => w.phase === 'doors' && !!w.springAt); w.player.hp = 10; w.player.x = w.springAt!.x; w.player.y = w.springAt!.y; w.step(idle);
      expect(w.player.hp).toBe(10 + TUNE.reward.spring + extra);
      w.debugGoto(6, 'boss'); until(w, () => w.phase === 'fight'); w.player.hp = 20; w.player.iframes = 1e9; w.boss!.hp = 1; w.debugClear(); w.debugClear(); until(w, () => w.phase === 'offer'); expect(w.player.hp).toBe(20);
    }
  });
  it('pazarlığı reddetmek can vermez', () => {
    const w = new World(cfg(3)); w.begin(); w.debugGoto(5, 'room'); w.pending = [{ kind: 'bargain' }]; (w as unknown as { nextOffer(): void }).nextOffer(); w.player.hp = 20;
    expect(w.offer!.kind).toBe('bargain'); expect(w.decline()).toBe(true); expect(w.player.hp).toBe(20);
  });
});
