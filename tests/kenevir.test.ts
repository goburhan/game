import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/data/enemies';
import { BOSS_LINES } from '../src/data/dialogue';
import { REGIONS, ROOMS, VENT_NAMES } from '../src/data/regions';
import { TUNE } from '../src/data/tuning';
import { Bot } from '../src/sim/bot';
import { inHazard } from '../src/sim/objects';
import { rollDoors } from '../src/sim/rooms';
import { Rng } from '../src/sim/rng';
import { emptyInput, type GodId } from '../src/sim/types';
import { arenaWorld } from './helpers';

describe('patron sırası', () => {
  it('Tepegöz, Yelbeğen, Erlik, Kenevir Baba; her bölgenin sayıları tamam', () => {
    expect(REGIONS.map((r) => r.boss)).toEqual(['tepegoz', 'yelbegen', 'erlik', 'kenevir']); expect(ROOMS).toBe(24);
    expect(TUNE.vigor.add.length).toBe(REGIONS.length); expect(VENT_NAMES.length).toBe(REGIONS.length);
    for (const r of REGIONS) { expect(TUNE.bossHp[r.boss]).toBeGreaterThan(0); expect(TUNE.bossDmg[r.boss]).toBeGreaterThan(0); expect(BOSS_LINES[r.boss]![0]).toBe(ENEMIES[r.boss].name); expect(r.rooms.length).toBe(5); expect(r.layouts.length).toBeGreaterThanOrEqual(4); }
    REGIONS.forEach((r, i) => expect(arenaWorld(3, 'kilic', i * 6 + 6).boss!.kind).toBe(r.boss));
  });
});
describe('Kenevir Baba', () => {
  const watch = (cile: number, half: boolean, secs = 90): { atk: Set<string>; bottles: number; glass: number; shards: number } => {
    const w = arenaWorld(12, 'kilic', ROOMS, { cile }), o = { atk: new Set<string>(), bottles: 0, glass: 0, shards: 0 }, idle = emptyInput();
    for (let i = 0; i < 60 * secs; i++) {
      w.step(idle); if (half && w.phase === 'fight' && w.boss!.phase === 1) w.boss!.hp = w.boss!.maxHp * 0.49;
      if (w.boss!.atkName) o.atk.add(w.boss!.atkName);
      for (const e of w.events) { if (e.type === 'lob' && e.s === 'bira') o.bottles++; if (e.type === 'glass') o.glass++; if (e.type === 'shoot' && e.s === 'shard') o.shards++; } w.events.length = 0;
    }
    return o;
  };
  it('ilk evrede dört saldırı, ikincide fırıldak, çilede kasa', () => {
    expect([...watch(0, false).atk].sort()).toEqual(['duman', 'sise', 'yaprak', 'yelpaze']);
    expect([...watch(0, true).atk]).toContain('firildak'); expect([...watch(4, false).atk]).toContain('kasa');
  });
  it('şişe attığı yere düşüp kırılır, cam yalnız ikinci evrede saçılır', () => {
    const a = watch(0, false), b = watch(0, true); expect(a.bottles).toBeGreaterThan(5); expect(a.glass).toBeGreaterThan(5); expect(a.shards).toBe(0); expect(b.shards).toBeGreaterThan(5);
  });
  it('yaprağın önce parmakları, sonra araları vurur; biri vururken öbürü güvenlidir', () => {
    const w = arenaWorld(5, 'kilic', ROOMS), idle = emptyInput(), r = w.player.r * 0.5; let l: typeof w.hazards = [];
    const next = (from: number): void => { l = []; for (let i = 0; i < from && !l.length; i++) { w.step(idle); l = w.hazards.filter((h) => h.active && h.style === 'leaf' && !h.struck).map((h) => ({ ...h })); } };
    const at = (ang: number, d: number): boolean => l.some((h) => inHazard(h, h.x + Math.cos(ang) * d, h.y + Math.sin(ang) * d, r));
    next(60 * 90); expect(l.length).toBe(8); const a = l[0]!.ang, mid = a + 0.27;
    for (const d of [120, 180, 260, 340, 460]) { expect(at(a, d)).toBe(true); expect(at(mid, d), `aralık ${d}`).toBe(false); }
    while (w.hazards.some((h) => h.active && h.style === 'leaf' && !h.struck)) w.step(idle);
    next(12); expect(l.length).toBe(8);
    for (const d of [120, 180, 260, 340, 460]) { expect(at(mid, d)).toBe(true); expect(at(a, d), `parmak ${d}`).toBe(false); }
  });
  it('son yaprak yerde döner: durunca vurur, dönüşü önceden belli olur', () => {
    const w = arenaWorld(5, 'kilic', ROOMS), idle = emptyInput(); let told = 0, turned = 0, start = 0;
    for (let i = 0; i < 60 * 90 && !turned; i++) {
      w.step(idle); const h = w.hazards.find((o) => o.active && o.style === 'leaf' && o.spin);
      if (h && !h.struck) { told += 1 / 60; start = h.ang; } else if (h && h.t > h.windup + h.linger - 0.05) turned = Math.abs(h.ang - start);
    }
    expect(told).toBeGreaterThan(0.6); expect(turned).toBeGreaterThan(0.54);
  });
  it('son patrondur: bot onu yenince koşu biter', () => {
    const w = arenaWorld(4, 'gurz', ROOMS), b = new Bot(0.8); w.boss!.hp *= 0.55; for (let i = 0; i < 60 * 300 && w.phase !== 'won'; i++) { w.step(b.drive(w)); w.events.length = 0; }
    expect(w.phase).toBe('won'); expect(w.room).toBe(ROOMS);
  });
  it('Erlik’ten sonra pazarlık kapısı çıkmaz, önce çıkar', () => {
    const c = { gods: ['ulgen', 'od', 'ayaz', 'yel'] as GodId[], owned: { ulgen: 1, od: 1, ayaz: 1, yel: 1, umay: 0 }, charmTaken: true, hpRatio: 1, bargains: 0, cile: 0 };
    const seen = (room: number): boolean => { for (let s = 1; s < 200; s++) if (rollDoors(new Rng(s), room, c).some((d) => d.reward === 'bargain')) return true; return false; };
    for (const r of [8, 17]) expect(seen(r), `oda ${r}`).toBe(true); for (const r of [19, 21, 23]) expect(seen(r), `oda ${r}`).toBe(false);
  });
});
