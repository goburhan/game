import type { WeaponId } from '../sim/types';
import { drawPillar, drawVoid, motif } from './arena';
import { Particles } from './particles';
import { dot, glow, ink, line, makeCanvas, part, put, shadow, type Ctx } from './sprites';
import { Cape, drawYula, yulaState } from './yula';

/** Köklerdeki kamp: ocak, davul, Ak Ana ve köz harcandıkça büyüyen fidan. */
export class CampScene {
  t = 0; growth = 0; shown = 0; weapon: WeaponId = 'kilic'; talk = 0; floor = 0;
  private ps = new Particles(120); private cape = new Cape(); private ground: HTMLCanvasElement | null = null;
  update(dt: number): void {
    this.t += dt; this.shown += (this.growth - this.shown) * (1 - Math.exp(-dt * 1.6)); this.talk = Math.max(0, this.talk - dt);
    if (Math.random() < dt * 16) this.ps.add('glow', 4 + (Math.random() - 0.5) * 24, 96, 10, 0, 0, 60 + Math.random() * 60, 1.5, 5, '#ffb347', -10, 0.4);
    if (this.growth >= 1 && Math.random() < dt * 5) this.ps.add('leaf', -84 + (Math.random() - 0.5) * 110, -20, 130, 0.5, 22, -34, 3, 4, '#ffd0e8', 0, 0);
    this.ps.update(dt);
  }
  draw(c: Ctx, W: number, H: number, dpr: number): void {
    const portrait = H > W, room = H - this.floor * dpr, tight = portrait && this.floor > 0, S = portrait ? Math.min(W / 400, tight ? (room - 96 * dpr) / 300 : 9) : Math.min(H / 420, W / 960), t = this.t;
    c.setTransform(1, 0, 0, 1, 0, 0); drawVoid(c, 0, false, W, H, t * 4, 0, t, dpr);
    c.setTransform(S, 0, 0, S, W * (portrait ? 0.5 : 0.25), tight ? Math.min(H * 0.42, room - 176 * S) : H * (portrait ? 0.42 : 0.55));
    if (!this.ground) {
      const [cv, g] = makeCanvas(1040, 640); g.scale(2, 2); g.translate(260, 110);
      const r = g.createRadialGradient(0, 70, 10, 0, 70, 230); r.addColorStop(0, '#54241f'); r.addColorStop(0.5, '#260d10'); r.addColorStop(1, '#0a0406'); const p = new Path2D('M-228 62C-216-8-120-34 0-36S216-8 228 62C222 134 120 170 0 172S-222 134-228 62Z');
      g.fillStyle = '#0c060d'; g.save(); g.translate(0, 26); g.fill(p); g.restore(); g.fillStyle = r; g.fill(p); g.save(); g.clip(p); g.save(); g.translate(0, 70); g.scale(1, 0.6); for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * 6.284); g.translate(0, -150); motif(g, i % 2 ? 'goz' : 'boynuz', 0, 0, 3.4, 'rgba(255,130,70,.18)'); g.restore(); } for (const [q, a] of [[118, 0.4], [186, 0.3]] as const) { g.strokeStyle = `rgba(255,150,90,${a})`; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, q, 0, 6.284); g.stroke(); } g.restore(); g.restore();
      g.lineWidth = 5; g.strokeStyle = '#07050b'; g.stroke(p); g.lineWidth = 2; g.strokeStyle = 'rgba(255,130,80,.6)'; g.stroke(p); this.ground = cv;
    }
    c.drawImage(this.ground, -260, -110, 520, 320);
    drawPillar(c, 0, -178, 10, 40, 0); drawPillar(c, 0, 182, 4, 44, 1);
    c.globalCompositeOperation = 'lighter'; glow(c, 4, 82, 210 + Math.sin(t * 7) * 8, '#ff8a3a', 0.55, 0.62); c.globalCompositeOperation = 'source-over';
    this.sapling(c, -84, 44);
    // davul
    shadow(c, 150, 74, 26); const dr = part('campdrum', 80, 80, 40, 40, (g) => { ink(g, 'M0-33A33 33 0 1 0 .1-33Z', '#f4dfb4', '#a8743c', '#ffffff', -33, 33, 3.4); line(g, 'M0-30V30M-30 0H30', '#8a3a4a', 3); line(g, 'M-17-17l7 7M17-17l-7 7M-17 17l7-7M17 17l-7-7', '#3a5a8a', 3.4); }); put(c, dr, 150, 42, 0.12, 1, 1);
    this.akAna(c, 92, 78);
    this.fire(c, 4, 96);
    const s = yulaState(); s.x = -26 + 0; s.y = 150 / 0.78; s.face = -0.5; s.t = t; s.weapon = this.weapon; s.sc = 1.15; this.cape.update(s.x, 150 - 48, 1.15, 1 / 60, t); shadow(c, s.x, 151, 20); drawYula(c, s, this.cape);
    this.ps.draw(c, false); c.globalCompositeOperation = 'lighter'; this.ps.draw(c, true); c.globalCompositeOperation = 'source-over';
    c.setTransform(1, 0, 0, 1, 0, 0); const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(4,2,4,.86)'); v.addColorStop(0.25, 'rgba(4,2,4,.1)'); v.addColorStop(0.6, 'rgba(4,2,4,.05)'); v.addColorStop(1, 'rgba(4,2,4,.94)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    const fx = W * (portrait ? 0.5 : 0.25), fy = (tight ? Math.min(H * 0.42, room - 176 * S) : H * (portrait ? 0.42 : 0.55)) + 70 * S, R = (330 + Math.sin(t * 7) * 8) * S, n = c.createRadialGradient(fx, fy, R * 0.32, fx, fy, R); n.addColorStop(0, 'rgba(4,1,2,0)'); n.addColorStop(1, 'rgba(4,1,2,.8)'); c.fillStyle = n; c.fillRect(0, 0, W, H);
  }
  private fire(c: Ctx, x: number, y: number): void {
    shadow(c, x, y + 2, 34); for (const [a, r] of [[-14, 0.3], [14, -0.3], [0, 0]] as const) { c.save(); c.translate(x + a * 0.4, y - 3); c.rotate(r); ink(c, 'M-24-4H24V4H-24Z', '#6b4632', '#24140f', '#e0a060', -4, 4, 2); c.restore(); }
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 10; i++) { const q = (this.t * 1.5 + i * 0.1) % 1; glow(c, x + Math.sin(i * 2.7 + this.t * 3) * 12 * (1 - q), y - 8 - q * 62, 27 * (1 - q) + 4, i % 3 ? '#ff9a2e' : '#ffe28a', 0.9 * (1 - q * 0.4)); } c.globalCompositeOperation = 'source-over';
  }
  private akAna(c: Ctx, x: number, y: number): void {
    const b = Math.sin(this.t * 1.8), nod = this.talk > 0 ? Math.sin(this.t * 11) * 1.6 : 0; shadow(c, x, y + 2, 26);
    const body = part('akb', 86, 86, 43, 74, (g) => { ink(g, 'M-14-60C-26-44-36-16-34 6C-20 12 20 12 34 6C36-16 26-44 14-60Z', '#d9d2c8', '#6a5a6a', '#ffffff', -60, 10, 3); line(g, 'M-33-6C-12 0 12 0 33-6M-30-16C-12-10 12-10 30-16', '#b8453a', 3); g.fillStyle = '#b8453a'; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(i * 9 - 4, -17 + (3 - Math.abs(i)) * 1.4); g.lineTo(i * 9 + 4, -17 + (3 - Math.abs(i)) * 1.4); g.lineTo(i * 9, -27); g.fill(); } line(g, 'M-12-46C-16-30-10-20 0-18C10-20 16-30 12-46', '#8a7a8a', 2); });
    const head = part('akh', 64, 64, 32, 44, (g) => { ink(g, 'M-20 8C-26-16-18-34 0-34S26-16 20 8C14 14-14 14-20 8Z', '#f7f1e6', '#a89aa8', '#ffffff', -34, 12, 3); g.fillStyle = '#c99a7a'; g.beginPath(); g.ellipse(0, -6, 12, 13, 0, 0, 6.284); g.fill(); line(g, 'M-7-8q3-3 6 0M1-8q3-3 6 0', '#2a1a1c', 2); line(g, 'M-4 1q4 3 8 0M-9-2l-2 2M9-2l2 2', '#6a3a30', 1.6); line(g, 'M-17-20C-8-28 8-28 17-20', '#b8453a', 3); dot(g, 0, -27, 3, '#f0c76a'); });
    put(c, body, x, y, 0, -1, 1 + b * 0.012); put(c, head, x - 2, y - 58 + b * 0.8 + nod, -0.05, -1, 1);
  }
  private sapling(c: Ctx, x: number, y: number): void {
    const g = this.shown, t = this.t; shadow(c, x, y + 2, 18 + g * 26);
    ink(c, `M${x - 24} ${y + 6}C${x - 16} ${y - 8} ${x + 16} ${y - 8} ${x + 24} ${y + 6}C${x + 12} ${y + 13} ${x - 12} ${y + 13} ${x - 24} ${y + 6}Z`, '#5a3428', '#1f1014', '#d99a6a', y - 8, y + 12, 2.2);
    c.globalCompositeOperation = 'lighter'; glow(c, x, y - 40 - g * 50, 50 + g * 90, '#8dffb0', 0.25 + g * 0.3); c.globalCompositeOperation = 'source-over';
    const leaves: [number, number, number][] = [], depth = 2 + Math.floor(g * 3.99), len0 = 22 + g * 30;
    const br = (bx: number, by: number, a: number, l: number, w: number, d: number, s: number): void => {
      const sw = Math.sin(t * 1.2 + s) * 0.03 * (4 - d), ex = bx + Math.cos(a + sw) * l, ey = by + Math.sin(a + sw) * l;
      c.strokeStyle = '#0a0608'; c.lineCap = 'round'; c.lineWidth = w + 4; c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = '#8a5a3e'; c.lineWidth = w; c.stroke(); c.strokeStyle = 'rgba(255,214,160,.6)'; c.lineWidth = Math.max(0.8, w * 0.25); c.beginPath(); c.moveTo(bx - w * 0.25, by); c.lineTo(ex - w * 0.25, ey); c.stroke();
      if (d <= 1) { leaves.push([ex, ey, s]); leaves.push([(bx + ex) / 2, (by + ey) / 2 - 3, s + 1]); return; }
      br(ex, ey, a - 0.5 - (s % 3) * 0.06, l * 0.74, w * 0.68, d - 1, s * 2 + 1); br(ex, ey, a + 0.46 + (s % 2) * 0.09, l * 0.76, w * 0.68, d - 1, s * 2 + 2); if (g > 0.55 && d > 2) br(ex, ey, a + 0.02, l * 0.7, w * 0.6, d - 1, s * 2 + 5);
    };
    br(x, y + 1, -1.57, len0, 3 + g * 8, depth, 1);
    const lf = part('leaf', 26, 20, 4, 10, (q) => { ink(q, 'M0 0C4-7 12-8 19-1C12 6 5 6 0 0Z', '#b6ff9a', '#2f8a5a', '#f2ffe0', -7, 5, 1.6); }), fl = part('flw', 24, 24, 12, 12, (q) => { for (let i = 0; i < 5; i++) { q.save(); q.rotate((i / 5) * 6.284); q.fillStyle = '#07050b'; q.beginPath(); q.ellipse(0, -5.4, 4.6, 5.6, 0, 0, 6.284); q.fill(); q.fillStyle = i % 2 ? '#ffd0e8' : '#fff0f8'; q.beginPath(); q.ellipse(0, -5.4, 3.4, 4.4, 0, 0, 6.284); q.fill(); q.restore(); } dot(q, 0, 0, 2.6, '#ffd24a'); });
    for (const [lx, ly, s] of leaves) { const k = 0.75 + g * 0.35; for (const a of [-2.4, -0.7, 0.6]) put(c, lf, lx, ly, a + Math.sin(t * 1.6 + s) * 0.1, k, k); if (g >= 0.999) put(c, fl, lx, ly - 3, s, 0.9, 0.9); }
    if (g >= 0.999) { c.globalCompositeOperation = 'lighter'; glow(c, x, y - 110, 130, '#ffc8e6', 0.35); c.globalCompositeOperation = 'source-over'; }
  }
}
