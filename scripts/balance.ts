// Denge ölçümü: botla koşu oynatır, süreleri ve gücü yazar. Çalıştırma: npm run balance -- [tohum] [isabet] [silah]
import { WEAPON_IDS } from '../src/data/weapons';
import { World } from '../src/sim/world';
import { Bot } from '../src/sim/bot';
import { cfg, playRun } from '../tests/helpers';
import type { WeaponId } from '../src/sim/types';

const seeds = Number(process.argv[2] ?? 4), skill = Number(process.argv[3] ?? 0.7);
const only = process.argv[4] ? [process.argv[4] as WeaponId] : WEAPON_IDS;
for (const wp of only) for (const imm of [true, false]) for (let s = 1; s <= seeds; s++) {
  const w = new World(cfg(s * 77, wp)); w.immortal = imm;
  let dmg = 0, first = 0, fus = 0, ults = 0, q = 0;
  const bossT: Record<string, number> = {}, rooms: number[] = [];
  const src: Record<string, number> = {}, dealt: Record<string, number> = {};
  playRun(w, new Bot(skill), 2400, (w) => {
    for (const e of w.events) {
      if (e.type === 'hurt') { dmg += e.v; src[e.s] = Math.round((src[e.s] ?? 0) + e.v); }
      if (e.type === 'hit' && w.boss) dealt[e.s] = Math.round((dealt[e.s] ?? 0) + e.v);
      if (e.type === 'boonPicked') { if (!first) first = w.run.time; if (e.flag && !fus) fus = w.room; }
      if (e.type === 'ultReady') ults++;
      if (e.type === 'roomClear') rooms[w.room] = Math.round(q);
      if (e.type === 'roomStart') q = 0;
    }
    if (w.phase === 'fight') { q += 1 / 60; if (w.boss) bossT[w.boss.kind] = (bossT[w.boss.kind] ?? 0) + 1 / 60; }
  });
  console.log(wp, imm ? 'ölümsüz' : 'ölümlü', w.phase, 'oda', w.room, 'sn', Math.round(w.run.time), 'alınan', Math.round(dmg), 'öldürme', w.run.kills, 'maks', Math.round(w.run.maxHit),
    'lütuf', w.boons.reduce((a, b) => a + b.level, 0), 'destan', w.fusions.length, '@' + fus, 'tılsım', w.charms.size, 'pazarlık', w.bargains.size, 'ilk', Math.round(first), 'tecelli', ults,
    'patron', Object.entries(bossT).map(([k, v]) => k + ':' + Math.round(v)).join(' '), w.run.killer, imm ? 'odalar ' + rooms.slice(1).join(' ') : '', s === 1 && imm ? JSON.stringify(src) + JSON.stringify(dealt) : '');
}
