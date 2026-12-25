import { TUNE } from '../data/tuning';
import { angDiff, hurtPlayer, targetable } from './combat';
import { applyBurn, applyChill, shockHit } from './effects';
import { edgeDist } from './rooms';
import { cometBoom, holeEnd, starHit } from './stars';
import type { Bird, Enemy, Hazard, Proj, Zone } from './types';
import type { World } from './world';
import { sin, cos, atan2, exp, hypot } from './dmath';

// ───────── Tehlike alanları
export const ringRadius = (h: Hazard): number => h.r + (h.r2 - h.r) * Math.max(0, Math.min(1, (h.t - h.windup) / (h.linger || 1)));

/** Yaprak parmağının boyunca eni: dipte dar, ortada tam, uçta sivri. */
export const leafWidth = (q: number): number => (q < 0.42 ? 0.12 + (0.88 * Math.max(0, q)) / 0.42 : Math.max(0.05, 1 - (q - 0.42) / 0.58));

export function inHazard(h: Hazard, x: number, y: number, pr: number, rad = ringRadius(h)): boolean {
  const dx = x - h.x, dy = y - h.y, d = hypot(dx, dy);
  switch (h.shape) {
    case 'circle': return d < h.r + pr;
    case 'cone': return d < h.r + pr && (d < 14 || Math.abs(angDiff(atan2(dy, dx), h.ang)) < h.arc / 2 + atan2(pr, d));
    case 'line': {
      const c = cos(h.ang), s = sin(h.ang), u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c);
      return u > -pr && u < h.len + pr && v < (h.w / 2) * (h.style === 'leaf' ? leafWidth(u / h.len) : 1) + pr;
    }
    case 'ring':
      if (h.gapW > 0 && Math.abs(angDiff(atan2(dy, dx), h.gap)) < h.gapW / 2) return false;
      return Math.abs(d - rad) < h.w / 2 + pr;
  }
}

export function updateHazards(w: World, dt: number): void {
  for (const h of w.hazards) {
    if (!h.active) continue;
    h.t += dt;
    if (h.spin) h.ang += h.spin * (h.t > h.windup ? dt : 0);
    if (!h.struck && h.t >= h.windup) {
      h.struck = true;
      if (!h.visual) w.emit('hazard', h.x, h.y, { v: h.shape === 'line' ? h.len : h.r, s: h.shape, dir: h.ang, x2: h.shape === 'line' ? h.w : h.arc, y2: h.r2, heavy: h.dmg > 12 });
      const f = h.then; h.then = null; if (f) { w.cur = w.seats[h.who]!; f(); }
      if (!h.visual && h.shape !== 'ring') strikeSeats(w, h, 0.5, true);
    } else if (h.struck && !h.visual) strikeSeats(w, h, 0.35, h.shape === 'ring' || h.style === 'leaf');
    if (h.t >= h.windup + h.linger) h.active = false;
  }
}

/** Alanın içindeki herkesi vurur; `once`: aynı oyuncuya ikinci kez değmez. */
function strikeSeats(w: World, h: Hazard, k: number, once: boolean): void {
  for (const s of w.standing) {
    const p = s.player, bit = 1 << s.i;
    if ((once && h.hit & bit) || !inHazard(h, p.x, p.y, p.r * k)) continue;
    w.cur = s; if (hurtPlayer(w, h.dmg, h.src, atan2(p.y - h.y, p.x - h.x))) h.hit |= bit;
  }
}

/** Oyuncuya `win` saniye içinde inecek bir darbe var mı? Kusursuz kaçış bunu sorar. */
export function threat(w: World, win: number): boolean {
  const p = w.player, k = win * w.worldRate;
  for (const h of w.hazards) {
    if (!h.active || h.visual) continue;
    if (h.shape === 'ring') {
      const f = (t: number) => h.r + (h.r2 - h.r) * Math.max(0, Math.min(1, (t - h.windup) / (h.linger || 1)));
      if (h.t + k < h.windup || h.hit & (1 << w.cur.i)) continue;
      const a = f(h.t), b = f(h.t + k), d = hypot(p.x - h.x, p.y - h.y), m = h.w / 2 + 12;
      if (d > Math.min(a, b) - m && d < Math.max(a, b) + m && inHazard(h, p.x, p.y, 0, d)) return true;
    } else if (!h.struck && h.windup - h.t <= k && inHazard(h, p.x, p.y, 14)) return true;
    // yerde dönen yaprak: parmak birazdan buradan geçecek mi?
    else if (h.struck && h.spin && !(h.hit & (1 << w.cur.i)) && h.windup + h.linger - h.t > k) { const a = h.ang; h.ang += h.spin * k; const on = inHazard(h, p.x, p.y, 5); h.ang = a; if (on) return true; }
  }
  const near = (x: number, y: number, vx: number, vy: number, r: number): boolean => {
    const dx = p.x - x, dy = p.y - y, vv = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(k, (dx * vx + dy * vy) / vv));
    return hypot(dx - vx * t, dy - vy * t) < r + p.r + 4;
  };
  for (const q of w.projs) if (q.active && q.hostile && near(q.x, q.y, q.vx, q.vy, q.r)) return true;
  for (const e of w.enemies) if (e.alive && e.state === 'charge' && near(e.x, e.y, cos(e.ang) * 520, sin(e.ang) * 520, e.r)) return true;
  return false;
}

// ───────── Mermiler
export function updateProjs(w: World, dt: number, edt: number): void {
  for (const q of w.projs) {
    if (!q.active) continue;
    w.cur = w.seats[q.who]!; const p = w.player;
    const d = q.hostile ? edt : dt;
    q.age += d; q.life -= d;
    if (q.homing > 0 && q.age > 0.18) {
      const t = q.hostile ? p : w.nearest(q.x, q.y, 420, q.hitIds.length ? (e) => !q.hitIds.includes(e.id) : undefined);
      if (t) {
        const sp = Math.min(q.hostile ? 175 : 520, hypot(q.vx, q.vy) + (q.hostile ? 0 : 700 * d));
        const a = atan2(q.vy, q.vx), da = angDiff(atan2(t.y - q.y, t.x - q.x), a);
        const na = a + Math.max(-q.homing * d, Math.min(q.homing * d, da));
        q.vx = cos(na) * sp; q.vy = sin(na) * sp; q.ang = na;
      }
    }
    if (q.kind === 'dagger') { stepDagger(w, q, d); continue; }
    q.x += q.vx * d; q.y += q.vy * d;
    if (q.life <= 0) { if (q.kind === 'comet' && !q.hostile) cometBoom(w, q); q.active = false; continue; }
    if (q.hostile) {
      if (edgeDist(w.arena, q.x, q.y) < -30) { q.active = false; continue; }
      for (const c of w.arena.pillars) if (hypot(q.x - c.x, q.y - c.y) < c.r + q.r * 0.5) q.active = false;
      if (q.active && w.bump(q.x, q.y, q.r - w.player.r * 0.4, q.dmg, q.src, atan2(q.vy, q.vx))) q.active = false;
    } else projHit(w, q);
  }
}

function projHit(w: World, q: Proj): void {
  w.query(q.x, q.y, q.r, (e) => {
    if (!q.active || q.hitIds.includes(e.id)) return;
    q.hitIds.push(e.id);
    if (q.kind === 'comet') { cometBoom(w, q); return; }
    if (q.dsrc === 'lightning') { w.hit(e, q.dmg, { depth: q.depth, src: 'lightning', dir: q.ang, knock: 40, mul: q.mul }); e.shock = TUNE.shock.dur; }
    else w.hit(e, q.dmg, { depth: q.depth, src: q.dsrc, dir: atan2(q.vy, q.vx), knock: q.kind === 'crescent' ? 220 : 70, mul: q.mul });
    if (q.chill) applyChill(w, e, q.chill, q.depth);
    if (q.kind === 'star') starHit(w, q, e);
    if (q.pierce-- <= 0) q.active = false;
  });
}

/** state: 0 gidiyor, 1 saplı, 2 dönüyor, 3 sekiyor */
function stepDagger(w: World, q: Proj, dt: number): void {
  const p = w.player, range = 270;
  if (q.state === 0) {
    q.x += q.vx * dt; q.y += q.vy * dt;
    const had = q.hitIds.length;
    projHit(w, q);
    if (q.bounce > 0 && q.hitIds.length > had) { q.state = 3; return; }
    if (q.age * 720 > range || edgeDist(w.arena, q.x, q.y) < 8) {
      q.age = 0;
      if (q.stay) q.state = 1; else turnBack(q);
    }
  } else if (q.state === 1) {
    q.vx = q.vy = 0;
    if (q.age > 5) turnBack(q);
  } else if (q.state === 3) {
    const t = w.nearest(q.x, q.y, 300, (e) => q.hitIds[q.hitIds.length - 1] !== e.id);
    if (!t || q.bounce <= 0) { turnBack(q); return; }
    const a = atan2(t.y - q.y, t.x - q.x), s = Math.min(820 * dt, hypot(t.x - q.x, t.y - q.y));
    q.ang = a; q.x += cos(a) * s; q.y += sin(a) * s;
    if (hypot(t.x - q.x, t.y - q.y) < t.r + q.r) {
      q.bounce--; q.hitIds.push(t.id);
      w.emit('bolt', q.x, q.y, { x2: t.x, y2: t.y, s: 'dagger' });
      w.hit(t, q.dmg, { depth: 0, src: 'special', dir: a, knock: 60, mul: q.mul });
    }
  } else {
    const a = atan2(p.y - q.y, p.x - q.x);
    q.vx = cos(a) * 860; q.vy = sin(a) * 860; q.ang = a;
    q.x += q.vx * dt; q.y += q.vy * dt;
    projHit(w, q);
    if (hypot(p.x - q.x, p.y - q.y) < 26) q.active = false;
  }
  if (q.life <= 0) q.active = false;
}
export function turnBack(q: Proj): void { q.state = 2; q.hitIds.length = 0; q.age = 0; q.pierce = 99; q.life = Math.max(q.life, 1.6); }

// ───────── Zemin etkileri
function segDist(px: number, py: number, z: Zone): number {
  const dx = z.x2 - z.x, dy = z.y2 - z.y, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - z.x) * dx + (py - z.y) * dy) / l));
  return hypot(px - z.x - dx * t, py - z.y - dy * t);
}

export function updateZones(w: World, dt: number): void {
  for (const z of w.zones) {
    if (!z.active) continue;
    w.cur = w.seats[z.who]!;
    z.life -= dt; z.tick -= dt;
    if (z.kind === 'tornado') {
      const t = w.nearest(z.x, z.y, 520);
      if (t) z.ang = atan2(t.y - z.y, t.x - z.x);
      z.x += cos(z.ang) * 95 * dt; z.y += sin(z.ang) * 95 * dt;
      if (edgeDist(w.arena, z.x, z.y) < 30) z.ang += Math.PI;
      w.query(z.x, z.y, z.r * 1.7, (e) => {
        if (e.boss || e.mass > 50) return;
        const a = atan2(z.y - e.y, z.x - e.x);
        e.kx += cos(a) * 900 * dt; e.ky += sin(a) * 900 * dt;
      });
    }
    if (z.kind === 'hole') w.query(z.x, z.y, z.r, (e) => {
      if (e.boss || e.mass > 50) return;
      const a = atan2(z.y - e.y, z.x - e.x), k = Math.min(1, hypot(z.x - e.x, z.y - e.y) / 40);
      e.kx += cos(a) * 1500 * k * dt; e.ky += sin(a) * 1500 * k * dt;
    });
    if (z.tick <= 0 && z.dmg > 0) { z.tick += z.every; w.fx(z.depth, () => tickZone(w, z)); }
    if (z.life <= 0) { z.active = false; if (z.kind === 'egg') w.addBird('buz', 14, 1); if (z.kind === 'hole') holeEnd(w, z.x, z.y); }
  }
}

function tickZone(w: World, z: Zone): void {
  const seg = z.kind === 'fireline' || z.kind === 'wire';
  const cx = seg ? (z.x + z.x2) / 2 : z.x, cy = seg ? (z.y + z.y2) / 2 : z.y;
  const R = seg ? hypot(z.x2 - z.x, z.y2 - z.y) / 2 + z.r : z.r;
  w.query(cx, cy, R, (e) => {
    if (seg && segDist(e.x, e.y, z) > z.r + e.r) return;
    if (z.kind === 'wire') { shockHit(w, e, z.dmg, z.depth); return; }
    if (z.kind === 'cut') { w.hit(e, z.dmg, { depth: z.depth, src: 'wind', quiet: true }); return; }
    w.hit(e, z.dmg, { depth: z.depth, src: 'fire', quiet: true });
    applyBurn(w, e, 1, z.depth, z.pow);
  });
}

// ───────── Ruh kuşları
export function updateBirds(w: World, dt: number): void {
  const p = w.player;
  let n = 0;
  for (const b of w.birds) if (b.active) n++;
  let k = 0;
  for (const b of w.birds) {
    if (!b.active) continue;
    b.px = b.x; b.py = b.y;
    b.life -= dt;
    if (b.life <= 0) { b.active = false; continue; }
    b.cd -= dt; b.t += dt;
    if (b.state === 'orbit') {
      b.ang += dt * 2.4;
      const slot = b.ang + (k / Math.max(1, n)) * 0.4, R = 50 + (k % 3) * 13;
      const tx = p.x + cos(slot) * R, ty = p.y + sin(slot) * R * 0.9;
      const f = 1 - exp(-dt * 9);
      b.x += (tx - b.x) * f; b.y += (ty - b.y) * f;
      if (b.cd <= 0) {
        const t = w.nearest(p.x, p.y, 330);
        if (t) { b.state = 'dive'; b.target = t.id; b.t = 0; b.hitIds.length = 0; w.emit('birdDive', b.x, b.y, { x2: t.x, y2: t.y }); } else b.cd = 0.2;
      }
    } else if (b.state === 'dive') {
      const t = w.enemies.find((e) => e.id === b.target && targetable(e));
      if (!t || b.t > 1) { b.state = 'orbit'; b.cd = 0.3; } else {
        const a = atan2(t.y - b.y, t.x - b.x), s = Math.min(560 * dt, hypot(t.x - b.x, t.y - b.y));
        b.vx = cos(a); b.vy = sin(a); b.x += b.vx * s; b.y += b.vy * s;
        if (hypot(t.x - b.x, t.y - b.y) < t.r + 10) { birdHit(w, b, t, 1); b.state = 'orbit'; b.cd = TUNE.bird.every; }
      }
    } else {
      b.x += b.vx * 720 * dt; b.y += b.vy * 720 * dt;
      w.query(b.x, b.y, 16, (e) => { if (!b.hitIds.includes(e.id)) { b.hitIds.push(e.id); birdHit(w, b, e, 2.2); } });
      if (b.t > 0.42) { b.state = 'orbit'; b.cd = 0.4; }
    }
    k++;
  }
}

function birdHit(w: World, b: Bird, e: Enemy, k: number): void {
  const base = b.kind === 'buz' ? 14 : TUNE.bird.dmg;
  w.hit(e, base * k * b.pow, { depth: 1, src: 'bird', knock: 40 });
  if (b.kind === 'buz') applyChill(w, e, 2, 1);
  for (const h of w.hooks.onBirdHit) h.fn(w, h.inst, e, 1);
}

// ───────── Durum etkileri
export function updateStatus(w: World, e: Enemy, dt: number): void {
  if (e.burn > 0) {
    e.burnT -= dt; e.burnTick -= dt * (1 + w.stats.burnRate);
    if (e.burnTick <= 0) {
      e.burnTick += TUNE.burn.tick;
      w.hit(e, e.burn * TUNE.burn.dps * TUNE.burn.tick * e.burnPow, { depth: Math.min(2, e.burnDepth), src: 'burn', quiet: true });
    }
    if (e.burnT <= 0) { e.burn = 0; e.burnPow = 1; }
  }
  if (e.chill > 0) { e.chillT -= dt; if (e.chillT <= 0) e.chill = 0; }
  e.freezeImm = Math.max(0, e.freezeImm - dt);
  e.slowT = Math.max(0, e.slowT - dt);
  e.shock = Math.max(0, e.shock - dt);
  if (e.frozen > 0) e.frozen = Math.max(0, e.frozen - dt);
  if (e.thrown > 0) {
    e.thrown -= dt;
    if (hypot(e.kx, e.ky) > 120) w.query(e.x, e.y, e.r + 6, (o) => {
      if (o === e || e.thrownHit.includes(o.id)) return;
      e.thrownHit.push(o.id);
      const a = atan2(e.ky, e.kx); w.cur = w.seats[e.by]!;
      w.fx(1, () => { w.hit(o, 24, { depth: 1, src: 'charm', dir: a, knock: 260, heavy: true }); if (e.alive) w.hit(e, 12, { depth: 1, src: 'charm' }); });
    });
  }
}
