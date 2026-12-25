import { describe, expect, it } from 'vitest';
import { TUNE } from '../src/data/tuning';
import { Bot } from '../src/sim/bot';
import type { Enemy } from '../src/sim/types';
import { World } from '../src/sim/world';
import { arenaWorld, cfg } from './helpers';

const idle = { mx: 0, my: 0, attack: false, special: false, attackDown: false, specialDown: false, dashDown: false, ultDown: false };
const slay = (w: World, e: Enemy): void => { e.spawnT = 0; e.shield = 0; w.hit(e, 1e6, { depth: 2, src: 'other' }); };
const until = (w: World, ok: () => boolean, max = 60 * 20): void => { for (let i = 0; i < max && !ok(); i++) w.step(idle); };

describe('kalabalık', () => {
  it('oda kalabalık dolar ama sahnedeki düşman üst sınırı aşmaz', () => {
    for (const room of [1, 5, 11, 17, 23]) {
      const w = arenaWorld(room, 'kilic', room); w.immortal = true; const b = new Bot(0.9); let most = 0;
      for (let i = 0; i < 60 * 60 && w.phase !== 'doors' && w.phase !== 'offer'; i++) { w.step(b.drive(w)); w.events.length = 0; most = Math.max(most, w.enemies.filter((e) => e.alive).length); }
      expect(most).toBeGreaterThanOrEqual(room === 1 ? 5 : 9); expect(most).toBeLessThanOrEqual(TUNE.wave.alive + 8);
    }
  });
  it('yeni dalga, önceki bitmeden gelir', () => {
    const w = arenaWorld(3, 'kilic', 11); w.immortal = true; until(w, () => w.enemies.length > 0 && w.enemies.every((e) => e.spawnT <= 0));
    const first = w.enemies.length, wave = w.waveI; let i = 0;
    for (const e of [...w.enemies]) { if (i++ >= Math.ceil(first * 0.6)) break; slay(w, e); }
    until(w, () => w.waveI > wave, 60 * 3);
    expect(w.waveI).toBeGreaterThan(wave); expect(w.enemies.filter((e) => e.alive).length).toBeGreaterThan(2);
  });
  it('Hortlak devrilince iki Çor çıkar, oda ancak onlar da ölünce biter', () => {
    const w = arenaWorld(5, 'kilic', 3); w.immortal = true; until(w, () => w.phase === 'fight' && w.waveI > 0);
    w.waveI = w.waves.length; for (const e of w.enemies) e.alive = false; w.enemies.length = 0;
    const h = w.spawnEnemy('hortlak', 0, 0, 0); slay(w, h);
    expect(w.enemies.filter((e) => e.alive && e.kind === 'cor').length).toBe(2); expect(w.phase).toBe('fight');
    for (const e of [...w.enemies]) if (e.alive) slay(w, e);
    expect(w.phase).toBe('clear');
  });
  it('üst üste öldürme hız verir, ara verince söner', () => {
    const w = arenaWorld(5, 'kilic', 3); w.immortal = true; until(w, () => w.phase === 'fight' && w.waveI > 0);
    for (let i = 0; i < 12; i++) slay(w, w.spawnEnemy('cor', 200, 0, 0));
    expect(w.streak).toBeGreaterThanOrEqual(12); expect(w.frenzy).toBeGreaterThan(0.4); expect(w.events.some((e) => e.type === 'streak' && e.v === 10)).toBe(true);
    for (let i = 0; i < 60 * (TUNE.streak.window + 0.5); i++) w.step(idle);
    expect(w.streak).toBe(0);
  });
  it('can damlası oyuncuya gelir ve iyileştirir; Usta her zaman bırakır', () => {
    const w = arenaWorld(5, 'kilic', 3); until(w, () => w.phase === 'fight' && w.waveI > 0);
    w.player.hp = 40; w.player.iframes = 60; w.drops.length = 0;
    slay(w, w.spawnEnemy('kormos', w.player.x + 60, w.player.y, 0, true));
    expect(w.drops.length).toBe(1); for (let i = 0; i < 60; i++) w.step(idle);
    expect(w.drops.length).toBe(0); expect(w.player.hp).toBeGreaterThanOrEqual(40 + TUNE.drop.elite - 0.01);
  });
  it('patronun yanına sürü çıkar, patron ölünce hepsi dağılır', () => {
    for (const room of [6, 12, 18, 24]) {
      const w = new World(cfg(room)); w.begin(); w.immortal = true; w.debugGoto(room, 'boss');
      until(w, () => w.enemies.some((e) => e.kind === 'cor'), 60 * 20); expect(w.enemies.filter((e) => e.kind === 'cor').length).toBeGreaterThanOrEqual(TUNE.bossAdds.n);
      slay(w, w.boss!); expect(w.enemies.filter((e) => e.alive).length).toBe(0); expect(w.phase).toBe('clear');
    }
  });
});
