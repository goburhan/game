import { TUNE } from '../data/tuning';
import type { World } from '../sim/world';

/** Kamera: yöne ve düşmanlara doğru kayar, darbeleri yönüyle hisseder. */
export class Camera {
  x = 0; y = 0; zoom = 1; kx = 0; ky = 0; shake = 0; sx = 0; sy = 0;
  w = 390; h = 844; dpr = 1; scale = 1; anchorY = 0.45; shakeMul = 1; still = false;
  private lx = 0; private ly = 0; private t = 0;
  resize(w: number, h: number, dpr: number): void {
    this.w = w; this.h = h; this.dpr = dpr;
    this.scale = (Math.min(w, h) / TUNE.viewShort) * dpr;
    this.anchorY = h > w ? 0.43 : 0.52;
  }
  snap(w: World): void { const g = this.goal(w, 0); this.x = g[0]; this.y = g[1]; this.lx = this.ly = 0; }
  private goal(w: World, dt: number): [number, number] {
    const p = w.player, k = 1 - Math.exp(-dt * 3);
    let ex = 0, ey = 0, n = 0;
    for (const e of w.enemies) { if (!e.alive || e.hidden) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < 380) { const f = (1 - d / 380) * (e.boss ? 2.5 : 1); ex += (e.x - p.x) * f; ey += (e.y - p.y) * f; n += f; } }
    if (n > 0) { ex = (ex / n) * 0.22; ey = (ey / n) * 0.22; }
    this.lx += (p.vx * 0.15 + ex - this.lx) * k; this.ly += (p.vy * 0.15 + ey - this.ly) * k;
    let x = p.x + this.lx, y = p.y + this.ly;
    x -= x * 0.2; y -= y * 0.12;
    const mx = this.h > this.w ? 88 : 120;
    x = Math.max(p.x - mx, Math.min(p.x + mx, x)); y = Math.max(p.y - 120, Math.min(p.y + 110, y));
    // yatay ekranda patronun yüzü can çubuğunun altında kalmasın
    if (this.w > this.h && w.boss?.alive && w.phase === 'fight') y -= 95 * Math.max(0, Math.min(1, (p.y + 60 - w.boss.y) / 100));
    if (w.phase === 'bossIntro' && w.boss && w.phaseT > 0.25 && w.phaseT < 2) { x = p.x * 0.3 + w.boss.x * 0.7; y = this.h > this.w ? p.y * 0.25 + w.boss.y * 0.75 : w.boss.y - 40; }
    return [x, y];
  }
  update(w: World, dt: number, zoomTo: number): void {
    this.t += dt;
    const g = this.goal(w, dt), k = 1 - Math.exp(-dt * (w.phase === 'bossIntro' ? 4 : 8));
    this.x += (g[0] - this.x) * k; this.y += (g[1] - this.y) * k;
    this.zoom += (zoomTo - this.zoom) * (1 - Math.exp(-dt * 7));
    const d = Math.exp(-dt * 13); this.kx *= d; this.ky *= d; this.shake *= Math.exp(-dt * 8);
    const s = this.still ? 0 : this.shake * this.shakeMul;
    this.sx = this.kx * this.shakeMul + (Math.sin(this.t * 71) + Math.sin(this.t * 113)) * 0.5 * s; this.sy = this.ky * this.shakeMul + (Math.cos(this.t * 83) + Math.sin(this.t * 97)) * 0.5 * s;
    const S = (this.scale * this.zoom) / this.dpr;
    w.view.x = this.x; w.view.y = this.y + ((0.5 - this.anchorY) * this.h) / S / TUNE.squash; w.view.hw = this.w / 2 / S; w.view.hh = this.h / 2 / S / TUNE.squash;
  }
  kick(dir: number, v: number): void { if (this.still) return; this.kx += Math.cos(dir) * v; this.ky += Math.sin(dir) * v; const l = Math.hypot(this.kx, this.ky); if (l > 16) { this.kx *= 16 / l; this.ky *= 16 / l; } }
  get S(): number { return this.scale * this.zoom; }
  apply(c: CanvasRenderingContext2D): void { const S = this.S; c.setTransform(S, 0, 0, S, (this.w * this.dpr) / 2 - (this.x + this.sx) * S, this.h * this.dpr * this.anchorY - (this.y * TUNE.squash + this.sy) * S); }
  toScreen(x: number, y: number): [number, number] { const S = this.S / this.dpr; return [this.w / 2 + (x - this.x) * S, this.h * this.anchorY + (y - this.y) * TUNE.squash * S]; }
}
