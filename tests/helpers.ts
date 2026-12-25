import type { RunConfig, RunSave, WeaponId } from '../src/sim/types';
import { World } from '../src/sim/world';
import { Bot } from '../src/sim/bot';

export const cfg = (seed: number, weapon: WeaponId = 'kilic', extra: Partial<RunConfig> = {}): RunConfig => ({
  seed, weapon, meta: { hp: 0, rerolls: 0, rarity: 0, regionHeal: 0, revive: 0, startBoon: 0 }, cile: 0, shadow: null, known: [], firstRun: false, ...extra,
});
export interface RoomLog { room: number; stage: string; t: number }
export function playRun(w: World, bot: Bot, maxTime = 3600, each?: (w: World) => void): RoomLog[] {
  const log: RoomLog[] = [];
  let last = 0, key = '';
  w.begin();
  for (let i = 0; i < maxTime * 60; i++) {
    const k = w.room + w.stage;
    if (k !== key) { if (key) log.push({ room: w.room, stage: w.stage, t: w.run.time - last }); last = w.run.time; key = k; }
    w.step(bot.drive(w));
    each?.(w);
    w.events.length = 0;
    if (w.phase === 'won' || w.phase === 'dead') break;
  }
  return log;
}

/** Botla belli süre dövüştürür; ölçülen her şeyi döner. */
export interface FightLog { dmg: number; kills: number; maxHit: number; maxFx: number; bad: number; digest: string; kinds: Record<string, number>; maxAttackers: number; shortWarn: string[] }
export function fight(w: World, seconds: number, bot = new Bot(0.75)): FightLog {
  const l: FightLog = { dmg: 0, kills: 0, maxHit: 0, maxFx: 0, bad: 0, digest: '', kinds: {}, maxAttackers: 0, shortWarn: [] };
  for (let i = 0; i < seconds * 60; i++) {
    const before = w.fxProcessed;
    w.step(bot.drive(w));
    l.maxFx = Math.max(l.maxFx, w.fxProcessed - before); l.maxAttackers = Math.max(l.maxAttackers, w.enemies.filter((e) => e.alive && !e.boss && ['windup', 'charge', 'vanish'].includes(e.state)).length);
    for (const e of w.events) {
      l.kinds[e.type] = (l.kinds[e.type] ?? 0) + 1;
      if (e.type === 'hit') { l.dmg += e.v; l.maxHit = Math.max(l.maxHit, e.v); if (!Number.isFinite(e.v) || e.v < 0) l.bad++; }
    }
    for (const h of w.hazards) if (h.active && !h.visual && h.windup < 0.45 - 1e-9) l.shortWarn.push(`${h.src}:${h.windup}`);
    const p = w.player;
    if (![p.x, p.y, p.hp, p.gauge, p.shield].every(Number.isFinite)) l.bad++;
    for (const e of w.enemies) if (!Number.isFinite(e.hp) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) l.bad++;
    w.events.length = 0;
    if (w.phase === 'won' || w.phase === 'dead') break;
  }
  l.kills = w.run.kills;
  l.digest = [l.dmg.toFixed(3), l.kills, w.player.x.toFixed(3), w.player.y.toFixed(3), w.player.hp.toFixed(3), w.rng.s, w.crng.s, JSON.stringify(l.kinds)].join('|');
  return l;
}
/** Verilen odaya girmiş, ölümsüz ve sarsılmaz bir dünya. */
export function arenaWorld(seed: number, weapon: WeaponId, room = 9, extra: Partial<RunConfig> = {}): World {
  const w = new World(cfg(seed, weapon, extra)); w.immortal = true; w.debugGoto(room, room % 6 === 0 ? 'boss' : 'room'); return w;
}
export { WEAPON_IDS } from '../src/data/weapons';

/** Birkaç botun aynı dünyada oynadığı koşu. Odadan odaya kayıtla geçer, dönen dünya sonuncusudur. */
export function playCrew(w: World, bots: Bot[], maxTime: number, each?: (w: World) => void): World {
  w.begin();
  for (let i = 0; i < maxTime * 60; i++) {
    const inp = w.seats.map((s, k) => { w.cur = s; return bots[k]!.drive(w); });
    w.step(inp); each?.(w); w.events.length = 0;
    if (w.handoff) { w = World.load(JSON.parse(JSON.stringify(w.handoff)) as RunSave); w.immortal = immortalCrew; w.begin(); }
    if (w.phase === 'won' || w.phase === 'dead') break;
  }
  return w;
}
let immortalCrew = false;
export const setImmortal = (on: boolean): void => { immortalCrew = on; };
export const crewCfg = (seed: number, n: number, weapons: WeaponId[] = ['kilic', 'hancer', 'gurz', 'asa']): RunConfig => {
  const c = cfg(seed, weapons[0]); return { ...c, players: Array.from({ length: n }, (_, i) => ({ name: 'O' + i, weapon: weapons[i % weapons.length]!, meta: c.meta, known: [], hw: 230, hh: 420 })) };
};
/** Seçimlerini komut olarak yollayan botlar. */
export function crewBots(get: () => World, n: number, skill = 0.7): Bot[] {
  return Array.from({ length: n }, (_, i) => new Bot(skill, undefined, (c) => get().command(i, c), 77 + i));
}
