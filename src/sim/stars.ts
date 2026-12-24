import { TUNE } from '../data/tuning';
import { burst, shoot, zone } from './effects';
import { collide } from './rooms';
import type { Enemy, Proj } from './types';
import type { World } from './world';

/*
 * Kam asası. Atışlar değdikleri yere yıldız bırakır; özel saldırı yıldızları
 * bırakılış sırasıyla birbirine bağlar ve çizginin değdiği herkesi yakar.
 */
const A = TUNE.asa;

/** Kombonun bir adımını mermiye çevirir: tek yıldız, çift yıldız, kuyruklu yıldız. */
export function starShot(w: World, x: number, y: number, ang: number, idx: number, dmg: number, range: number, mul: number, depth: number, src: 'attack' | 'shadow'): void {
  const ox = x + Math.cos(ang) * 20, oy = y + Math.sin(ang) * 20, hunt = w.charms.has('s_avci');
  const bolt = (a: number, d: number, plants: boolean): void => {
    const q = shoot(w, 'star', ox, oy, a, A.speed, A.r, d, range / A.speed, depth, src);
    q.mul = mul; q.pierce = 1; q.state = plants && depth === 0 ? 1 : 0;
    if (hunt) { q.homing = 9; q.bounce = 2; q.life *= 1.35; }
  };
  if (idx === 0) bolt(ang, dmg, true);
  else if (idx === 1) { bolt(ang - 0.07, dmg, true); bolt(ang + 0.07, dmg, false); }
  else {
    const q = shoot(w, 'comet', ox, oy, ang, A.cometSpeed, A.cometR, dmg, range / A.cometSpeed, depth, src);
    q.mul = mul; if (hunt) q.homing = 6;
  }
  if (w.charms.has('s_uclu')) { bolt(ang - 0.26, A.side, false); bolt(ang + 0.26, A.side, false); }
}

/** Kuyruklu yıldız değdiği ya da yolu bittiği yerde patlar. */
export function cometBoom(w: World, q: Proj): void {
  q.active = false;
  const { x, y, depth, dsrc, dmg, mul } = q;
  burst(w, x, y, A.boom, dmg, depth, dsrc, 'star', { depth, src: dsrc, heavy: true, finisher: true, knock: 260, mul });
  if (depth === 0) plantStar(w, x, y);
}

/** Yıldız mermisi birine değdi: yıldızını bırakır, tılsım varsa bir başkasına sıçrar. */
export function starHit(w: World, q: Proj, e: Enemy): void {
  if (q.state === 1) { q.state = 0; plantStar(w, e.x, e.y); }
  if (q.bounce <= 0) return;
  q.bounce--;
  const n = w.nearest(e.x, e.y, 260, (o) => !q.hitIds.includes(o.id));
  if (!n) return;
  const a = Math.atan2(n.y - q.y, n.x - q.x), s = Math.hypot(q.vx, q.vy);
  q.vx = Math.cos(a) * s; q.vy = Math.sin(a) * s; q.ang = a; q.life = Math.max(q.life, 0.5); q.pierce++;
}

export function plantStar(w: World, x: number, y: number): void {
  const l = w.stars;
  // Aynı yere düşenler üst üste binmesin; büyük bir düşmanın çevresinde de şekil oluşsun.
  if (l.some((s) => Math.hypot(s.x - x, s.y - y) < A.gap)) { const a = w.starN * 2.4; x += Math.cos(a) * A.gap * 1.25; y += Math.sin(a) * A.gap * 1.25; }
  w.starN++;
  const o = { x, y, t: 0 }; collide(w.arena, o, 12, false);
  if (l.length >= A.max) l.shift();
  l.push(o);
  w.emit('star', o.x, o.y, { v: l.length });
}

const center = (l: { x: number; y: number }[]): { x: number; y: number } => ({ x: l.reduce((s, o) => s + o.x, 0) / l.length, y: l.reduce((s, o) => s + o.y, 0) / l.length });
/** Özel saldırının merkezi: yıldızların ortası, yeterince yıldız yoksa nişan alınan yer. */
export const starFocus = (w: World): { x: number; y: number } => (w.stars.length >= A.min ? center(w.stars) : { x: w.player.castX, y: w.player.castY });

/** Takımyıldızı çizer. Bir düşman aynı çizimden yalnızca bir kez yanar. */
export function bindStars(w: World, mul: number): { x: number; y: number } {
  const l = w.stars, f = starFocus(w);
  for (let k = 0; l.length < A.min; k++) { const a = w.player.aim + 0.5 + k * 2.094; plantStar(w, f.x + Math.cos(a) * 46, f.y + Math.sin(a) * 46); }
  const pts = l.splice(0), c = center(pts), done: number[] = [], dmg = A.line + A.perStar * pts.length;
  const burn = (e: Enemy): void => {
    if (done.includes(e.id)) return;
    done.push(e.id);
    w.hit(e, dmg, { depth: 0, src: 'special', dir: Math.atan2(e.y - c.y, e.x - c.x), knock: 120, mul });
  };
  pts.forEach((s, i) => w.later(i * A.step, 0, () => {
    const n = pts[(i + 1) % pts.length]!, dx = n.x - s.x, dy = n.y - s.y, L = dx * dx + dy * dy || 1;
    w.emit('bolt', s.x, s.y, { x2: n.x, y2: n.y, s: 'star', v: i });
    w.query((s.x + n.x) / 2, (s.y + n.y) / 2, Math.sqrt(L) / 2 + A.node, (e) => {
      const t = Math.max(0, Math.min(1, ((e.x - s.x) * dx + (e.y - s.y) * dy) / L));
      if (Math.hypot(e.x - s.x - dx * t, e.y - s.y - dy * t) < A.width + e.r || Math.hypot(e.x - s.x, e.y - s.y) < A.node + e.r) burn(e);
    });
  }));
  if (pts.length >= A.max) w.later(A.max * A.step + 0.12, 0, () => burst(w, c.x, c.y, A.sevenR, A.seven, 0, 'special', 'yedigen', { depth: 0, src: 'special', heavy: true, knock: 340, mul }));
  if (w.charms.has('s_kara')) zone(w, 'hole', c.x, c.y, 150, 1.3, 0, 1, 1);
  return c;
}
/** Kara Güneş söner ve patlar. */
export function holeEnd(w: World, x: number, y: number): void {
  w.fx(1, () => burst(w, x, y, 120, 40, 1, 'charm', 'yedigen', { depth: 1, src: 'charm', heavy: true, knock: 240 }));
}

export const orbitAt = (w: World, k: number): { x: number; y: number } => { const a = w.orbitA + k * 2.094; return { x: w.player.x + Math.cos(a) * A.orbitR, y: w.player.y + Math.sin(a) * A.orbitR }; };
export function updateStars(w: World, dt: number): void {
  for (let i = w.stars.length - 1; i >= 0; i--) { const s = w.stars[i]!; s.t += dt; if (s.t > A.life) w.stars.splice(i, 1); }
  if (!w.charms.has('s_halka')) return;
  w.orbitA += dt * 3.6; w.orbitT -= dt;
  const cut = w.orbitT <= 0; if (cut) w.orbitT = 0.15;
  for (let k = 0; k < 3; k++) {
    const { x, y } = orbitAt(w, k);
    if (cut) w.query(x, y, 15, (e) => w.fx(1, () => w.hit(e, A.orbitDmg, { depth: 1, src: 'charm', dir: Math.atan2(e.y - w.player.y, e.x - w.player.x), knock: 90 })));
    for (const q of w.projs) if (q.active && q.hostile && Math.hypot(q.x - x, q.y - y) < q.r + 18) { q.active = false; w.emit('shieldHit', q.x, q.y, { id: -2 }); }
  }
}
