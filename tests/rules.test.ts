import { TUNE } from '../src/data/tuning';
import { describe, expect, it } from 'vitest';
import { DIALOGUE, pickLine } from '../src/data/dialogue';
import { BOON_BY_ID } from '../src/data/boons';
import { defaultMeta } from '../src/save/store';
import { Bot } from '../src/sim/bot';
import { attackerCap } from '../src/sim/rooms';
import { World } from '../src/sim/world';
import { WEAPON_IDS, arenaWorld, cfg, fight, playRun } from './helpers';

describe('tekrarlanabilirlik', () => {
  it('aynı tohum aynı koşuyu verir, başka tohum başkasını', () => {
    const run = (seed: number): string => { const w = new World(cfg(seed, 'gurz')); w.immortal = true; const log = playRun(w, new Bot(0.7), 120); return JSON.stringify([log, w.run, w.boons, w.player.x, w.rng.s, w.crng.s]); };
    expect(run(31)).toBe(run(31)); expect(run(31)).not.toBe(run(32));
  });
});
describe('adil savaş', () => {
  for (const room of [3, 6, 9, 12, 15, 18, 21, 24]) it(`oda ${room}: saldıran sayısı sınırı aşmaz, her uyarı en az 0,45 sn`, () => {
    for (const cile of [0, 5]) { const w = arenaWorld(room + 1, 'kilic', room, { cile }); const l = fight(w, 45); expect(l.maxAttackers).toBeLessThanOrEqual(attackerCap(w.room)); expect([...new Set(l.shortWarn)]).toEqual([]); expect(l.bad).toBe(0); }
  });
  it('tek vuruş oyuncunun canının çoğunu götürmez', () => {
    let worst = 0; for (const room of [1, 6, 11, 12, 17, 18, 23, 24]) { const w = arenaWorld(room, 'kilic', room); for (let i = 0; i < 60 * 40; i++) { w.step({ mx: 0, my: 0, attack: false, special: false, attackDown: false, specialDown: false, dashDown: false, ultDown: false }); for (const e of w.events) if (e.type === 'hurt') worst = Math.max(worst, e.v); w.events.length = 0; } }
    expect(worst).toBeGreaterThan(0); expect(worst).toBeLessThanOrEqual(TUNE.player.hp * TUNE.hitCap + 0.01);
  });
});
describe('eski sen', () => {
  for (const wp of WEAPON_IDS) it(`${wp}: önceki yapınla düşman olarak gelir ve miras bırakır`, () => {
    let met = false, inherit = false, hurt = 0, phase = '', beaten = false;
    // Gölgenin vurup vuramaması şansa bağlıdır; birkaç tohumdan birinde değmesi yeter.
    for (const seed of [8, 9, 10]) { if (hurt) break;
    const w = new World(cfg(seed, 'kilic', { shadow: { weapon: wp, god: 'od', region: 0, killer: 'kozcu', boons: [{ id: 'o_attack', level: 2, rarity: 2, n: 0 }, { id: 'u_special', level: 1, rarity: 1, n: 0 }, { id: 'y_dash', level: 1, rarity: 1, n: 0 }, { id: 'm_ult', level: 1, rarity: 1, n: 0 }] } }));
    w.immortal = true;
    playRun(w, new Bot(0.6), 900, (x) => { if (x.boss?.kind === 'golge') met = true; if (x.offer?.kind === 'inherit') { inherit = true; for (const c of x.offer.cards) expect(BOON_BY_ID[c.id]).toBeTruthy(); } for (const e of x.events) if (e.type === 'hurt' && e.s === 'golge') hurt++; });
    phase = w.phase; beaten = w.run.shadowBeaten; }
    expect(met).toBe(true); expect(inherit).toBe(true); expect(beaten).toBe(true); expect(hurt).toBeGreaterThan(0); expect(phase).toBe('won');
  });
});
describe('Ak Ana', () => {
  it('en az 40 satır konuşur, art arda aynı şeyi söylemez', () => {
    expect(DIALOGUE.length).toBeGreaterThanOrEqual(40); expect(new Set(DIALOGUE.map((d) => d.text)).size).toBe(DIALOGUE.length);
    const m = defaultMeta(); let last = ''; for (let i = 0; i < 60; i++) { const l = pickLine(m); expect(l.id).not.toBe(last); last = l.id; m.heard.push(l.id); if (m.heard.length > 24) m.heard.shift(); m.runs++; m.deaths++; }
  });
});
