import { TUNE } from '../data/tuning';
import { WEAPONS } from '../data/weapons';
import { collide } from '../sim/rooms';
import type { Input } from '../sim/types';
import type { World } from '../sim/world';
import type { NetClient } from './client';
import { Lockstep } from './lockstep';
import type { Frame, RunMsg } from './protocol';

const DT = TUNE.dt, KEEP = new Set(['roomStart', 'bossIntro', 'shadowMeet']);
/**
 * Birlikte oynanan koşunun akışı: adımları ekran hızına yayar, dalgalanan ağa göre tampon tutar,
 * geride kalınca hızla yetişir ve kendi yürüyüşünü sunucu onayını beklemeden gösterir.
 */
export class NetPlay {
  readonly ls: Lockstep;
  /** Kendi oyuncunun çizimdeki kayması. */ ox = 0; oy = 0;
  private acc = 0; private margin = 1; private low = 9; private lowT = 0; private calm = 0; private rate = 1;
  private lag = 0.07; private sent: { seq: number; t: number }[] = []; private walk: [number, number, number][] = [];
  constructor(m: RunMsg, private client: NetClient, changed: (w: World) => void) { this.ls = new Lockstep(m, (t, h, s) => client.snap(t, h, s), changed); }
  get world(): World { return this.ls.world; }
  get alpha(): number { return Math.min(1, this.acc / DT); }
  /** Ekrana yansımadan geçilen adım varsa doğru. */ get behind(): boolean { return this.ls.ahead > 45; }
  push(f: Frame): void { this.ls.push(f); }

  advance(dt: number, inp: Input, drain: () => void): void {
    const ls = this.ls, now = performance.now(), before = this.sent[this.sent.length - 1]?.seq ?? ls.acked, seq = this.client.input(inp);
    if (seq > before) { this.sent.push({ seq, t: now }); if (this.sent.length > 240) this.sent.shift(); }
    if (this.behind) {
      while (ls.ahead > 6 && !ls.over && performance.now() - now < 12) { ls.step(); const w = ls.world; w.events = w.events.filter((e) => KEEP.has(e.type)); drain(); }
      this.acc = 0; this.sent.length = 0; this.walk.length = 0; this.low = 9; this.ox = this.oy = 0; return;
    }
    this.pace(dt); this.acc += dt * this.rate;
    while (this.acc >= DT && !ls.over) {
      if (!ls.step()) { this.acc = Math.min(this.acc, DT); this.margin = Math.min(8, this.margin + 0.5); this.calm = 0; break; }
      this.acc -= DT; drain();
    }
    if (ls.over) this.acc = DT;
    while (this.sent[0] && this.sent[0].seq <= ls.acked) { const s = (performance.now() - this.sent.shift()!.t) / 1000; this.lag += (Math.min(0.4, s) - this.lag) * 0.15; }
    this.predict(dt, inp);
  }
  /** Kuyruktaki en düşük doluluğu küçük bir payda tutar: ne takılma olsun ne gereksiz gecikme. */
  private pace(dt: number): void {
    this.low = Math.min(this.low, this.ls.ahead); this.lowT += dt; this.calm += dt;
    if (this.lowT > 0.4) { const d = this.low - this.margin; this.rate = d > 0.5 ? 1 + Math.min(0.3, d * 0.035) : d < -0.5 ? 0.97 : 1; this.low = 99; this.lowT = 0; }
    if (this.calm > 8) { this.calm = 0; this.margin = Math.max(1, this.margin - 0.5); }
  }
  /** Son gecikme süresince basılan yön, sunucudan dönmemiş yürüyüştür; çizime onu ekler. */
  private predict(dt: number, i: Input): void {
    const w = this.world, p = w.player, act = p.act === 'none' ? 1 : p.act === 'attack' ? WEAPONS[w.weapon].moveMul : 0;
    const free = !p.down && p.hp > 0 && !w.offer && p.dashT <= 0 && ['fight', 'intro', 'clear', 'orb', 'doors'].includes(w.phase);
    const v = free ? TUNE.player.speed * act * (w.phase === 'doors' ? TUNE.rush : 1) * (1 + w.stats.moveSpeed + w.frenzy * TUNE.streak.move) : 0;
    this.walk.push([dt, i.mx * v, i.my * v]); let left = this.lag, x = 0, y = 0;
    for (let k = this.walk.length - 1; k >= 0; k--) { const s = this.walk[k]!, t = Math.min(left, s[0]); x += s[1] * t; y += s[2] * t; left -= t; if (left <= 0) { this.walk.splice(0, k); break; } }
    const l = Math.hypot(x, y), m = l > 46 ? 46 / l : 1, q = { x: p.x + x * m, y: p.y + y * m }; if (l > 0.1) collide(w.arena, q, p.r, true);
    const f = 1 - Math.exp(-dt * 30); this.ox += (q.x - p.x - this.ox) * f; this.oy += (q.y - p.y - this.oy) * f;
  }
}
