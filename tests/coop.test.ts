import { describe, expect, it } from 'vitest';
import { TUNE } from '../src/data/tuning';
import * as d from '../src/sim/dmath';
import { emptyInput } from '../src/sim/types';
import { World } from '../src/sim/world';
import { Bot } from '../src/sim/bot';
import { cfg, crewBots, crewCfg, playCrew, setImmortal } from './helpers';

const idle = (w: World) => w.seats.map(() => emptyInput());
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step(idle(w)); f?.(); } };

describe('her cihazda aynı sonuç veren matematik', () => {
  it('yerleşik işlevlerden ölçülemeyecek kadar az sapar', () => {
    for (let i = -4000; i <= 4000; i++) {
      const x = i * 0.0137; expect(Math.abs(d.sin(x) - Math.sin(x))).toBeLessThan(1e-9); expect(Math.abs(d.cos(x) - Math.cos(x))).toBeLessThan(1e-9);
      const e = i * 0.004; expect(Math.abs(d.exp(e) / Math.exp(e) - 1)).toBeLessThan(1e-9);
      const y = ((i * 7919) % 997) - 400; expect(Math.abs(d.atan2(y, i) - Math.atan2(y, i))).toBeLessThan(1e-9); expect(d.hypot(y, i)).toBeCloseTo(Math.hypot(y, i), 9);
    }
  });
});

describe('birlikte oyun', () => {
  it('kişi arttıkça düşman çoğalır, canı ve hasarı artar', () => {
    const w = [1, 2, 3, 4].map((n) => { const x = new World(crewCfg(5, n)); x.begin(); return x; });
    const total = w.map((x) => x.waves.flat().length);
    for (let i = 1; i < 4; i++) { expect(total[i]!).toBeGreaterThan(total[i - 1]! * 1.15); expect(w[i]!.hpScale).toBeGreaterThan(w[i - 1]!.hpScale); expect(w[i]!.dmgScale).toBeGreaterThan(w[i - 1]!.dmgScale); }
    expect(total[3]!).toBeGreaterThan(total[0]! * 2);
    const solo = new World(cfg(5)); solo.begin(); expect(solo.waves.flat().length).toBe(total[0]);
    const boss = [1, 4].map((n) => { const x = new World(crewCfg(5, n)); x.begin(); x.debugGoto(5, 'boss'); return x.boss!.maxHp; }); expect(boss[1]! / boss[0]!).toBeCloseTo(1 + TUNE.coop.boss * 3, 5);
  });
  it('düşen oyuncuyu yanında duran arkadaşı kaldırır; herkes düşünce koşu biter', () => {
    const w = new World(crewCfg(3, 2)); w.begin(); w.phase = 'fight'; w.waves = [['cor']]; w.waveI = 0; w.waveT = 1e9;
    const [a, b] = w.seats; a!.player.x = 0; b!.player.x = 600; b!.player.y = a!.player.y = 0; w.cur = a!; w.fatal('cor');
    expect(a!.player.down).toBe(true); expect(w.phase).toBe('fight'); expect(w.standing).toEqual([b]);
    run(w, 3); expect(a!.player.down).toBe(true);
    b!.player.x = 40; run(w, TUNE.coop.reviveT + 0.2); expect(a!.player.down).toBe(false); expect(a!.player.hp).toBe(Math.round(a!.player.maxHp * TUNE.coop.reviveHp));
    w.cur = a!; w.fatal('cor'); w.cur = b!; w.fatal('cor'); expect(w.phase).toBe('dead');
  });
  it('her oyuncu kendi kartını seçer, geciken için oyun seçer', () => {
    const w = new World(crewCfg(4, 3)); w.begin(); w.phase = 'clear'; w.waves = [['cor']]; w.waveI = 1; w.reward = 'boon'; w.rewardGod = 'ulgen';
    for (let i = 0; i < 400 && (w.phase as string) !== 'offer'; i++) w.step(idle(w));
    expect(w.seats.every((s) => s.offer)).toBe(true); w.command(0, 0); w.command(1, 'reroll'); w.command(1, 1); w.step(idle(w));
    expect(w.phase).toBe('offer'); expect(w.seats.map((s) => s.boons.length)).toEqual([1, 1, 0]);
    run(w, TUNE.coop.offerTime + 1); expect(w.phase).toBe('doors'); expect(w.seats[2]!.boons.length).toBe(1);
  });
  it('kapı oylanır: çoğunluğun durduğu açılır, odaya herkes kayıttan girer', () => {
    const w = new World(crewCfg(4, 3)); w.begin(); w.phase = 'offer'; run(w, 0.6); expect(w.phase).toBe('doors');
    expect(w.doors.length).toBeGreaterThan(1); const at = (i: number, k: number) => { const p = w.seats[i]!.player; p.x = w.doors[k]!.x; p.y = w.doors[k]!.y; };
    at(0, 0); at(1, 1); run(w, 2); expect(w.phase).toBe('doors'); at(2, 1); run(w, 1); expect(w.handoff).toBeTruthy(); expect(w.handoff!.reward).toBe(w.doors[1]!.reward); expect(w.handoff!.seats).toHaveLength(3);
  });
  it('kopan oyuncu sahneden çekilir, dönünce kaldığı yerden sürer', () => {
    const w = new World(crewCfg(4, 2)); w.begin(); w.cur = w.seats[1]!; w.addBoon('o_attack', 1); w.setGone(1, true);
    expect(w.crew).toBe(1); expect(w.standing).toHaveLength(1); run(w, 1); const v = World.load(JSON.parse(JSON.stringify(w.save()))); expect(v.seats[1]!.gone).toBe(true); v.begin();
    v.setGone(1, false); expect(v.crew).toBe(2); expect(v.seats[1]!.boons.map((b) => b.id)).toEqual(['o_attack']); expect(v.seats[1]!.player.hp).toBeGreaterThan(0);
  });
  for (const n of [2, 4]) it(`${n} bot koşuyu baştan sona bitirir`, () => {
    setImmortal(true); let w = new World(crewCfg(20 + n, n)); w.immortal = true; let cur = w, bad = 0, most = 0;
    w = playCrew(w, crewBots(() => cur, n), 1500, (x) => { cur = x; most = Math.max(most, x.enemies.length); for (const s of x.seats) if (!Number.isFinite(s.player.x + s.player.y + s.player.hp)) bad++; });
    setImmortal(false); expect(bad).toBe(0); expect(w.phase).toBe('won'); expect(most).toBeGreaterThan(TUNE.wave.alive * 0.8); for (const s of w.seats) { expect(s.run.kills).toBeGreaterThan(0); expect(s.boons.length).toBeGreaterThan(3); }
  }, 60_000);
  it('tek kişilik botun seçimi değişmedi', () => { const w = new World(cfg(2)); w.begin(); expect(new Bot(0.7).drive(w)).toBeTruthy(); expect(w.net).toBe(false); });
});
