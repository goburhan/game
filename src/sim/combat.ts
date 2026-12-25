import { godCore } from '../data/boons';
import { TUNE } from '../data/tuning';
import { WEAPONS } from '../data/weapons';
import type { Enemy, HitCtx, HitOpts } from './types';
import type { World } from './world';
import { sin, cos, atan2 } from './dmath';

export const targetable = (e: Enemy): boolean => e.alive && !e.hidden && e.spawnT <= 0;

/** Hasar formülü: temel × (1 + bonuslar) × kritik × hedef zafiyeti. */
export function hitEnemy(w: World, e: Enemy, base: number, o: HitOpts): number {
  if (!targetable(e) || o.depth > TUNE.fx.maxDepth) return 0;
  const p = w.player; e.by = w.cur.i;
  let bonus = w.stats.dmg;
  let crit = w.stats.crit;
  for (const h of w.hooks.dmgBonus) bonus += h.fn(w, h.inst, e, o.src);
  if (o.src === 'bird') bonus += w.stats.birdDmg;
  let isCrit = false;
  if (!o.noCrit && o.src !== 'burn') {
    for (const h of w.hooks.critBonus) crit += h.fn(w, h.inst, e, o.src);
    isCrit = w.crng.chance(crit);
  }
  let vuln = 1;
  if (e.frozen > 0) vuln *= TUNE.chill.vuln;
  if (e.kind === 'tepegoz' && e.eye > 0) {
    const a = atan2(p.y - e.y, p.x - e.x);
    if (Math.abs(angDiff(a, e.face)) < 1.35) vuln *= 2;
  }
  let dmg = base * (1 + bonus) * (isCrit ? TUNE.player.critMult : 1) * vuln * (o.mul ?? 1);
  if (!Number.isFinite(dmg) || dmg < 0) dmg = 0;

  const dir = o.dir ?? atan2(e.y - p.y, e.x - p.x);
  let real = dmg;
  if (e.shield > 0) {
    const s = Math.min(e.shield, dmg);
    e.shield -= s; real = dmg - s;
    if (e.shield <= 0) w.emit('shieldHit', e.x, e.y, { flag: true, id: e.id }); else w.emit('shieldHit', e.x, e.y, { id: e.id });
  }
  const before = e.hp;
  e.hp -= real;
  const dealt = Math.min(before, real);
  if (!e.dummy) w.run.maxHit = Math.max(w.run.maxHit, dmg);
  if (p.suretT <= 0 && !e.dummy) w.addGauge(dealt);

  e.flash = TUNE.flash;
  const heavy = !!o.heavy;
  e.squash = Math.min(1, e.squash + (heavy ? 1 : o.depth === 0 ? 0.6 : 0.25));
  const kn = (o.knock ?? 0) / e.mass;
  if (kn > 0 && !e.boss) { e.kx += cos(dir) * kn; e.ky += sin(dir) * kn; }
  const direct = o.depth === 0;
  if (direct) {
    p.hitCount++; p.combo++; p.comboHitT = TUNE.player.comboWindow;
    w.run.maxCombo = Math.max(w.run.maxCombo, p.combo);
    w.hitstop(heavy ? TUNE.hitstop.heavy : TUNE.hitstop.light);
    if (heavy && e.mass <= 1.4 && !e.boss && e.state === 'windup' && !e.elite) { e.stun = Math.max(e.stun, 0.3); w.cancelAttack(e); }
  }
  const dead = e.hp <= 0;
  w.emit('hit', e.x, e.y, { dir, v: dmg, id: e.id, s: o.src, flag: isCrit, heavy, x2: o.depth, y2: dead ? 1 : 0 });

  const c: HitCtx = { e, dmg, depth: o.depth, src: o.src, crit: isCrit, heavy, finisher: !!o.finisher };
  if (o.depth < TUNE.fx.maxDepth) {
    for (const h of w.hooks.onHit) h.fn(w, h.inst, c);
    if (direct && p.suretT > 0 && p.suretGod) { godCore(w, p.suretGod, c); godCore(w, p.suretGod, c); }
  }
  if (dead) killEnemy(w, e, c);
  return dmg;
}

export function killEnemy(w: World, e: Enemy, c: HitCtx): void {
  if (!e.alive) return;
  e.alive = false;
  w.cancelAttack(e);
  if (!e.dummy) { w.run.kills++; w.onKillStreak(e); if (w.bargains.has('kalp')) w.heal(2); }
  w.emit('kill', e.x, e.y, { s: e.kind, id: e.id, v: e.r, flag: e.elite, heavy: e.boss, dir: c.src === 'burn' ? 0 : atan2(e.y - w.player.y, e.x - w.player.x), x2: e.frozen > 0 ? 1 : 0, y2: e.burn > 0 ? 1 : 0 });
  if (c.depth < TUNE.fx.maxDepth) for (const h of w.hooks.onKill) h.fn(w, h.inst, c);
  for (const h of w.hooks.onAnyKill) h.fn(w, h.inst, c);
  w.onEnemyDead(e);
}

export function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function hurtPlayer(w: World, base: number, src: string, dir: number): boolean {
  const p = w.player;
  if (w.phase !== 'fight' || base <= 0 || p.hp <= 0) return false;
  if (p.dashT > 0 || p.iframes > 0 || p.act === 'ult') return false;
  if (p.act === 'charge' && w.charms.has('g_kalkan')) { w.emit('reflect', p.x, p.y); p.iframes = 0.25; return false; }
  let dmg = Math.min(p.maxHp * TUNE.hitCap, base * w.enemyDmg * (WEAPONS[w.weapon].frail ?? 1));
  if (p.shield > 0) {
    const s = Math.min(p.shield, dmg);
    p.shield -= s; dmg -= s;
    w.emit('shieldHit', p.x, p.y, { id: -1, flag: p.shield <= 0 });
    if (p.shield <= 0) { p.shield = 0; p.shieldT = 0; for (const h of w.hooks.onShieldEnd) h.fn(w, h.inst); }
  }
  p.iframes = TUNE.player.iframes;
  if (dmg <= 0.01) return true;
  p.hp -= dmg;
  p.hurtT = 0.35;
  p.combo = 0;
  p.vx += cos(dir) * 170; p.vy += sin(dir) * 170;
  w.lastHurt = src;
  w.emit('hurt', p.x, p.y, { v: dmg, dir, s: src });
  if (w.immortal && p.hp < 1) p.hp = 1;
  if (p.hp <= 0) w.fatal(src);
  return true;
}
