import { describe, expect, it } from 'vitest';
import { TUNE } from '../src/data/tuning';
import { emptyInput, type Enemy, type Input } from '../src/sim/types';
import type { World } from '../src/sim/world';
import { plantStar } from '../src/sim/stars';
import { arenaWorld } from './helpers';

const A = TUNE.asa;
const run = (w: World, sec: number, o: Partial<Input> = {}): void => { for (let i = 0; i < sec * 60; i++) w.step({ ...emptyInput(), ...o }); };
/** Boş, düşmansız bir savaş alanı; dalgalar gelmez. */
function empty(charm = ''): World {
  const w = arenaWorld(5, 'asa', 3); for (let i = 0; i < 600 && w.phase !== 'fight'; i++) w.step(emptyInput());
  w.waves = [['kormos']]; w.waveI = 0; w.waveT = 1e9; w.enemies.length = 0; w.arena.pillars = []; w.arena.pits = []; w.arena.vents = []; w.player.x = w.player.y = 0; if (charm) w.addCharm(charm); return w;
}
/** Kıpırdamayan, saldırmayan hedef. */
const dummy = (w: World, x: number, y: number, hp = 400): Enemy => { const e = w.spawnEnemy('kukla', x, y, 0); e.hp = e.maxHp = hp; e.mass = 999; return e; };

describe('Yedigen (kam asası)', () => {
  it('uzaktaki düşmana yaklaşmadan vurur', () => {
    const w = empty(), e = dummy(w, 0, -280); run(w, 1.2, { attack: true });
    expect(e.hp).toBeLessThan(e.maxHp); expect(Math.hypot(w.player.x, w.player.y)).toBeLessThan(30);
  });
  it('ekranın dışındakine nişan almaz', () => {
    const w = empty(); w.view.hw = 150; const e = dummy(w, 260, 0); run(w, 1.2, { attack: true }); expect(e.hp).toBe(e.maxHp);
  });
  it('değen atışlar yıldız bırakır; yediyi geçmez, zamanla söner', () => {
    const w = empty(); dummy(w, 0, -180, 1e6); run(w, 6, { attack: true });
    expect(w.stars.length).toBe(A.max); for (const [i, s] of w.stars.entries()) for (const o of w.stars.slice(i + 1)) expect(Math.hypot(s.x - o.x, s.y - o.y)).toBeGreaterThan(8);
    w.enemies.length = 0; run(w, A.life + 0.5); expect(w.stars.length).toBe(0);
  });
  it('takımyıldız çizginin üstündekini bir kez yakar, dışındakine dokunmaz', () => {
    const w = empty(); for (const [x, y] of [[-120, -200], [120, -200], [120, -60]] as const) plantStar(w, x, y);
    const on = dummy(w, 0, -200), off = dummy(w, -110, 60); let hits = 0;
    w.step({ ...emptyInput(), specialDown: true }); for (let i = 0; i < 60; i++) { w.events.length = 0; w.step(emptyInput()); hits += w.events.filter((e) => e.type === 'hit' && e.id === on.id).length; }
    expect(hits).toBe(1); expect(on.hp).toBeLessThan(on.maxHp); expect(off.hp).toBe(off.maxHp); expect(w.stars.length).toBe(0); expect(w.player.specialCd).toBeGreaterThan(0);
  });
  it('yıldız yokken de özel saldırı boşa gitmez; yedi yıldız ortada ayrıca patlar', () => {
    const w = empty(), e = dummy(w, 0, -200); w.step({ ...emptyInput(), specialDown: true }); run(w, 1); expect(e.hp).toBeLessThan(e.maxHp);
    const seven = (n: number): boolean => { const q = empty(); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; plantStar(q, Math.cos(a) * 160, Math.sin(a) * 160); } q.step({ ...emptyInput(), specialDown: true }); run(q, 1); return q.events.some((v) => v.type === 'explode' && v.s === 'yedigen'); };
    expect(seven(7)).toBe(true); expect(seven(6)).toBe(false);
  });
  it('Dönen Gök düşman mermisini söndürür', () => {
    const shots = (charm: string): number => { const w = empty(charm), e = dummy(w, 0, -300); w.player.iframes = 1e9; for (let i = 0; i < 12; i++) { const q = w.enemyShot(e, 'spit', 0, 0, 10, 1); q.x = q.px = Math.cos(i) * A.orbitR; q.y = q.py = Math.sin(i) * A.orbitR; } run(w, 2); return w.projs.filter((p) => p.active && p.hostile).length; };
    expect(shots('')).toBeGreaterThan(8); expect(shots('s_halka')).toBeLessThan(3);
  });
  it('asa taşıyan darbeyi daha ağır alır', () => {
    const w = empty(), e = dummy(w, 0, -300); w.immortal = false; w.player.hp = 100; w.enemyDmg = 1; w.enemyShot(e, 'spit', Math.PI / 2, 600, 10, 8); run(w, 0.7); expect(w.player.hp).toBeCloseTo(88.8, 5);
  });
});
