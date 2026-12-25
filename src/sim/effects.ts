import { TUNE } from '../data/tuning';
import type { DmgSrc, Enemy, HitOpts, Proj, ProjKind, Zone, ZoneKind } from './types';
import type { World } from './world';
import { sin, cos, atan2, hypot } from './dmath';

/** Lütufların kullandığı yapı taşları. `depth`, üretilen hasarın zincir derinliğidir. */

export function shockHit(w: World, e: Enemy, dmg: number, depth: number, mul = 1): void {
  if (!e.alive) return;
  e.shock = TUNE.shock.dur;
  w.hit(e, dmg * (1 + w.stats.lightDmg), { depth, src: 'lightning', knock: 30, mul });
}

export function strike(w: World, x: number, y: number, r: number, dmg: number, depth: number): void {
  if (depth > TUNE.fx.maxDepth) return;
  w.emit('strike', x, y, { v: r });
  w.query(x, y, r, (e) => shockHit(w, e, dmg, depth));
}

export function chain(w: World, from: Enemy, dmg: number, jumps: number, depth: number, visited: number[] = [from.id]): void {
  if (jumps <= 0 || depth > TUNE.fx.maxDepth) return;
  const n = w.nearest(from.x, from.y, 210, (e) => !visited.includes(e.id));
  if (!n) return;
  visited.push(n.id);
  w.emit('bolt', from.x, from.y, { x2: n.x, y2: n.y, v: dmg, s: 'ulgen' });
  shockHit(w, n, dmg, depth);
  if (jumps > 1) w.later(0.045, depth, () => chain(w, n, dmg, jumps - 1, depth, visited));
}

export function applyBurn(w: World, e: Enemy, n: number, depth: number, pow = 1): void {
  if (!e.alive || depth > TUNE.fx.maxDepth) return;
  e.burnDepth = e.burn > 0 ? Math.min(e.burnDepth, depth) : depth;
  e.burn = Math.min(w.stats.burnCap, e.burn + n);
  e.burnT = TUNE.burn.dur * w.stats.burnDur;
  e.burnPow = Math.max(e.burnPow, pow);
  e.burnBy = w.cur.i;
  w.emit('burn', e.x, e.y, { id: e.id, v: e.burn });
  for (const h of w.hooks.onBurn) h.fn(w, h.inst, e, depth);
}

export function applyChill(w: World, e: Enemy, n: number, depth: number): void {
  if (!e.alive || e.frozen > 0 || depth > TUNE.fx.maxDepth) return;
  e.chillT = TUNE.chill.dur; e.chillBy = w.cur.i;
  const need = w.stats.freezeNeed;
  if (e.freezeImm > 0) { e.chill = Math.min(need - 1, e.chill + n); return; }
  e.chill = Math.min(need, e.chill + n);
  if (e.chill >= need) freeze(w, e, TUNE.chill.freeze * w.stats.freezeDur);
}

export function freeze(w: World, e: Enemy, dur: number): void {
  if (!e.alive) return;
  e.chill = 0;
  if (e.boss) {
    e.slowT = TUNE.chill.bossDur;
    e.freezeImm = w.stats.freezeImm;
    w.emit('freeze', e.x, e.y, { id: e.id, v: e.r, flag: true });
    return;
  }
  e.frozen = dur;
  e.freezeImm = dur + w.stats.freezeImm;
  e.steamed = false;
  w.cancelAttack(e);
  w.emit('freeze', e.x, e.y, { id: e.id, v: e.r });
}

export function burst(w: World, x: number, y: number, r: number, dmg: number, depth: number, src: DmgSrc, look: string, extra: HitOpts | null = null, each?: (e: Enemy) => void): void {
  if (depth > TUNE.fx.maxDepth) return;
  w.emit('explode', x, y, { v: r, s: look });
  w.query(x, y, r, (e) => {
    w.hit(e, dmg, { depth, src, dir: atan2(e.y - y, e.x - x), knock: 170, ...extra });
    each?.(e);
  });
}

export function shoot(w: World, kind: ProjKind, x: number, y: number, ang: number, speed: number, r: number, dmg: number, life: number, depth: number, dsrc: DmgSrc): Proj {
  const p = w.newProj();
  p.kind = kind; p.x = p.px = x; p.y = p.py = y; p.ang = ang; p.vx = cos(ang) * speed; p.vy = sin(ang) * speed;
  p.r = r; p.dmg = dmg; p.life = life; p.depth = depth; p.dsrc = dsrc; p.hostile = false; p.pierce = 99;
  return p;
}

export function windSlash(w: World, x: number, y: number, ang: number, dmg: number, depth: number, r = 34): void {
  if (depth > TUNE.fx.maxDepth) return;
  shoot(w, 'wind', x, y, ang, 560, r, dmg, 0.55, depth, 'wind');
}

export function iceSpears(w: World, x: number, y: number, n: number, dmg: number, depth: number, off = 0): void {
  if (depth > TUNE.fx.maxDepth) return;
  for (let i = 0; i < n; i++) {
    const p = shoot(w, 'ice', x, y, off + (i / n) * Math.PI * 2, 430, 11, dmg, 0.5, depth, 'ice');
    p.chill = 1; p.pierce = 2;
  }
}

export function feathers(w: World, x: number, y: number, n: number, dmg: number, depth: number, ang: number): void {
  if (depth > TUNE.fx.maxDepth) return;
  for (let i = 0; i < n; i++) {
    const p = shoot(w, 'feather', x, y, ang + Math.PI + (i - (n - 1) / 2) * 0.55, 230, 10, dmg, 1.7, depth, 'bird');
    p.homing = 7; p.pierce = 0;
  }
}

export function pull(w: World, x: number, y: number, r: number, dmg: number, depth: number): void {
  if (depth > TUNE.fx.maxDepth) return;
  w.emit('pull', x, y, { v: r });
  w.query(x, y, r, (e) => {
    const d = hypot(e.x - x, e.y - y);
    if (!e.boss && e.mass < 50) {
      const k = Math.max(0, d - 46) * 9;
      e.kx += ((x - e.x) / (d || 1)) * k; e.ky += ((y - e.y) / (d || 1)) * k;
    }
    if (dmg > 0) w.hit(e, dmg, { depth, src: 'wind' });
  });
}

export function zone(w: World, kind: ZoneKind, x: number, y: number, r: number, life: number, dmg: number, every: number, depth: number, pow = 1, x2 = x, y2 = y): Zone | null {
  if (depth > TUNE.fx.maxDepth) return null;
  const z = w.newZone();
  z.kind = kind; z.x = x; z.y = y; z.x2 = x2; z.y2 = y2; z.r = r; z.life = z.max = life; z.dmg = dmg; z.every = every;
  z.tick = every * 0.4; z.depth = depth; z.pow = pow; z.ang = w.crng.range(0, 6.28);
  return z;
}

export function meteor(w: World, x: number, y: number, dmg: number, burn: number, pow: number, depth: number, delay: number): void {
  w.emit('meteor', x, y, { v: 78, x2: delay });
  w.later(delay, depth, () => burst(w, x, y, 78, dmg, depth, 'ult', 'meteor', { depth, src: 'ult', heavy: true, knock: 240 }, (e) => applyBurn(w, e, burn, depth, pow)));
}

export function iceShards(w: World, e: Enemy, dmg: number, depth: number): void {
  if (depth > TUNE.fx.maxDepth) return;
  e.frozen = 0;
  w.emit('shatter', e.x, e.y, { v: e.r, s: 'ulgen' });
  for (let i = 0; i < 8; i++) {
    const p = shoot(w, 'shard', e.x, e.y, (i / 8) * Math.PI * 2 + 0.2, 480, 11, dmg, 0.42, depth, 'lightning');
    p.hitIds.push(e.id); p.pierce = 3;
  }
}
