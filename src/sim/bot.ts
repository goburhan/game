import { inHazard } from './objects';
import { edgeDist } from './rooms';
import { emptyInput, type Input } from './types';
import { Rng } from './rng';
import type { SeatCmd, World } from './world';
import { sin, cos, atan2, hypot } from './dmath';

/** Testte ve denge ölçümünde koşuyu oynayan basit bot. `skill` 0–1: kaçma isabeti. */
export class Bot {
  private inp = emptyInput();
  private dashWait = 0;
  private asked: unknown = null; private own = new Rng(1);
  /** `send`: birlikte oyunda kart seçimi doğrudan yapılmaz, komut olarak yollanır. */
  constructor(public skill = 0.7, private prefer: (id: string) => number = () => 0, private send?: (c: SeatCmd) => void, seed = 1) { this.own.s = seed; }

  /** Bir adımlık girdi üretir; kart ve kapı seçimlerini de yapar. */
  drive(w: World): Input {
    const i = this.inp, p = w.player;
    i.mx = i.my = 0; i.attack = i.special = i.attackDown = i.specialDown = i.dashDown = i.ultDown = false;
    this.dashWait -= 1 / 60;
    if (w.phase === 'offer' && w.offer) {
      const o = w.offer, send = this.send; if (send) { if (this.asked === o) return i; this.asked = o; }
      if (!o.cards.length) { if (send) send('decline'); else w.decline(); return i; }
      let b = 0, bs = -Infinity;
      o.cards.forEach((c, k) => { const s = this.prefer(c.id) + c.rarity + (c.tag === 'up' ? 1.5 : c.tag === 'swap' ? -2 : 0); if (s > bs) { bs = s; b = k; } });
      if (send) send(b); else w.pick(b);
      return i;
    }
    if (p.down) return i;
    const fallen = w.net ? w.seats.find((s) => !s.gone && s.player.down) : undefined;
    if (fallen) { const f = fallen.player; if (hypot(f.x - p.x, f.y - p.y) > 50) this.go(w, f.x, f.y); i.attack = true; if (p.hp > p.maxHp * 0.3) return i; }
    if (w.phase === 'doors') {
      const s = w.springAt;
      const d = s && !s.used ? s : [...w.doors].sort((a, b) => rank(b.reward, w) - rank(a.reward, w))[0];
      if (d) this.go(w, d.x, d.y);
      return i;
    }
    const e = w.nearest(p.x, p.y, 2000);
    if (!e) return i;
    const d = hypot(e.x - p.x, e.y - p.y) - e.r;
    if (w.weapon === 'asa') {
      // uzaktan döner: yaklaşana arkasını dönmeden açılır
      const s = sin(w.time * 0.5) > 0 ? 1 : -1, a = atan2(p.y - e.y, p.x - e.x);
      if (d > 230) this.go(w, e.x, e.y); else if (d < 150 && edgeDist(w.arena, p.x, p.y) > 150) this.go(w, p.x + cos(a) * 60 - sin(a) * 60 * s, p.y + sin(a) * 60 + cos(a) * 60 * s);
      else this.go(w, p.x - sin(a) * 60 * s, p.y + cos(a) * 60 * s);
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
        if ((this.send ? this.own : w.crng).next() < this.skill) { i.dashDown = true; this.go(w, p.x + danger.x * 100, p.y + danger.y * 100); }
      }
    }
    return i;
  }
  private go(w: World, x: number, y: number): void {
    const p = w.player; let dx = x - p.x, dy = y - p.y; const l = hypot(dx, dy) || 1; dx /= l; dy /= l;
    for (const c of [...w.arena.pillars, ...w.arena.pits]) {
      const ox = p.x - c.x, oy = p.y - c.y, od = hypot(ox, oy) || 1;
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
        const r = h.r + (h.r2 - h.r) * Math.min(1, (h.t - h.windup) / (h.linger || 1)), d = hypot(p.x - h.x, p.y - h.y);
        if (Math.abs(d - r) < 42) { const s = h.r2 > h.r ? -1 : 1; return { x: ((p.x - h.x) / (d || 1)) * s, y: ((p.y - h.y) / (d || 1)) * s }; }
      } else if (!h.struck && h.windup - h.t < 0.16 && inHazard(h, p.x, p.y, 10)) {
        const d = hypot(p.x - h.x, p.y - h.y) || 1;
        if (h.shape === 'line') { const s = Math.sign(-(p.x - h.x) * sin(h.ang) + (p.y - h.y) * cos(h.ang)) || 1; return { x: -sin(h.ang) * s, y: cos(h.ang) * s }; }
        return { x: (p.x - h.x) / d, y: (p.y - h.y) / d };
      } else if (h.struck && h.spin && inHazard({ ...h, ang: h.ang + h.spin * 0.12 }, p.x, p.y, 8)) {
        // dönen parmağın içinden, dönüşün tersine atılır
        const s = -Math.sign(h.spin); return { x: -sin(h.ang) * s, y: cos(h.ang) * s };
      }
    }
    if (w.threatWithin(0.13)) return { x: -sin(p.face), y: cos(p.face) };
    return null;
  }
}
// can kapısını iki odada bir seçer
const rank = (k: string, w: World): number => k === 'hp' ? (w.room % 2 ? 6.5 : 3) : ({ boon: 5, elite: 6, charm: 7, bargain: 2, heal: 1, ember: 0 })[k] ?? 0;
