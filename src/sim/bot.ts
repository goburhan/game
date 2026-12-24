import { inHazard } from './objects';
import { emptyInput, type Input } from './types';
import type { World } from './world';

/** Testte ve denge ölçümünde koşuyu oynayan basit bot. `skill` 0–1: kaçma isabeti. */
export class Bot {
  private inp = emptyInput();
  private dashWait = 0;
  constructor(public skill = 0.7, private prefer: (id: string) => number = () => 0) {}

  /** Bir adımlık girdi üretir; kart ve kapı seçimlerini de yapar. */
  drive(w: World): Input {
    const i = this.inp, p = w.player;
    i.mx = i.my = 0; i.attack = i.special = i.attackDown = i.specialDown = i.dashDown = i.ultDown = false;
    this.dashWait -= 1 / 60;
    if (w.phase === 'offer' && w.offer) {
      const o = w.offer;
      if (!o.cards.length) { w.decline(); return i; }
      let b = 0, bs = -Infinity;
      o.cards.forEach((c, k) => { const s = this.prefer(c.id) + c.rarity + (c.tag === 'up' ? 1.5 : c.tag === 'swap' ? -2 : 0); if (s > bs) { bs = s; b = k; } });
      w.pick(b);
      return i;
    }
    if (w.phase === 'doors') {
      const s = w.springAt;
      const d = s && !s.used ? s : [...w.doors].sort((a, b) => rank(b.reward) - rank(a.reward))[0];
      if (d) this.go(w, d.x, d.y);
      return i;
    }
    const e = w.nearest(p.x, p.y, 2000);
    if (!e) return i;
    const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
    if (w.cfg.weapon === 'asa') {
      // uzaktan döner: yaklaşana arkasını dönmeden açılır
      const s = Math.sin(w.time * 0.5) > 0 ? 1 : -1, a = Math.atan2(p.y - e.y, p.x - e.x);
      if (d > 230) this.go(w, e.x, e.y); else if (d < 150 && Math.hypot(p.x, p.y) < 260) this.go(w, p.x + Math.cos(a) * 60 - Math.sin(a) * 60 * s, p.y + Math.sin(a) * 60 + Math.cos(a) * 60 * s);
      else this.go(w, p.x - Math.sin(a) * 60 * s, p.y + Math.cos(a) * 60 * s);
      i.attack = d < 340;
      i.specialDown = p.specialCd <= 0 && p.act === 'none' && w.stars.length >= 6;
    } else {
    if (d > 58) this.go(w, e.x, e.y);
    i.attack = d < 130;
    if (d < 100 && p.specialCd <= 0 && p.act === 'none' && w.tick % 40 < 4) { i.specialDown = true; }
    }
    i.special = p.act === 'charge' ? p.actT < 0.6 : p.act === 'spin';
    if (p.gauge >= 1 && w.phase !== 'intro') i.ultDown = true;
    if (w.phase === 'fight' && this.dashWait <= 0 && p.dashT <= 0) {
      const danger = this.danger(w);
      if (danger) {
        this.dashWait = 0.25;
        if (w.crng.next() < this.skill) { i.dashDown = true; this.go(w, p.x + danger.x * 100, p.y + danger.y * 100); }
      }
    }
    return i;
  }
  private go(w: World, x: number, y: number): void {
    const p = w.player; let dx = x - p.x, dy = y - p.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    for (const c of [...w.arena.pillars, ...w.arena.pits]) {
      const ox = p.x - c.x, oy = p.y - c.y, od = Math.hypot(ox, oy) || 1;
      if (od < c.r + 46 && dx * ox + dy * oy < 0) { const s = Math.sign(dx * -oy + dy * ox) || 1; dx = (-oy / od) * s + (ox / od) * 0.2; dy = (ox / od) * s + (oy / od) * 0.2; }
    }
    this.inp.mx = dx; this.inp.my = dy;
  }
  private danger(w: World): { x: number; y: number } | null {
    const p = w.player;
    for (const h of w.hazards) {
      if (!h.active || h.visual) continue;
      if (h.shape === 'ring') {
        if (h.t < h.windup) continue;
        const r = h.r + (h.r2 - h.r) * Math.min(1, (h.t - h.windup) / (h.linger || 1)), d = Math.hypot(p.x - h.x, p.y - h.y);
        if (Math.abs(d - r) < 42) { const s = h.r2 > h.r ? -1 : 1; return { x: ((p.x - h.x) / (d || 1)) * s, y: ((p.y - h.y) / (d || 1)) * s }; }
      } else if (!h.struck && h.windup - h.t < 0.16 && inHazard(h, p.x, p.y, 10)) {
        const d = Math.hypot(p.x - h.x, p.y - h.y) || 1;
        if (h.shape === 'line') { const s = Math.sign(-(p.x - h.x) * Math.sin(h.ang) + (p.y - h.y) * Math.cos(h.ang)) || 1; return { x: -Math.sin(h.ang) * s, y: Math.cos(h.ang) * s }; }
        return { x: (p.x - h.x) / d, y: (p.y - h.y) / d };
      }
    }
    if (w.threatWithin(0.13)) return { x: -Math.sin(p.face), y: Math.cos(p.face) };
    return null;
  }
}
const rank = (k: string): number => ({ boon: 5, elite: 6, charm: 7, bargain: 2, heal: 1, ember: 0 })[k] ?? 0;
