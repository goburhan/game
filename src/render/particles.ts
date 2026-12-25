import { TUNE } from '../data/tuning';
import { glowSprite, streak, type Ctx } from './sprites';

export const MAX_PARTICLES = 400;
export type PKind = 'spark' | 'glow' | 'chunk' | 'leaf' | 'smoke';
interface P { on: boolean; k: PKind; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; t: number; life: number; size: number; color: string; rot: number; vr: number }

/** Sabit boyutlu parçacık havuzu; dolduğunda en eskisinin üstüne yazar. */
export class Particles {
  private list: P[] = []; private head = 0;
  limit = MAX_PARTICLES;
  constructor(max = MAX_PARTICLES) { this.limit = max; for (let i = 0; i < max; i++) this.list.push({ on: false, k: 'glow', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, t: 0, life: 1, size: 1, color: '#ffffff', rot: 0, vr: 0 }); }
  add(k: PKind, x: number, y: number, z: number, ang: number, sp: number, vz: number, life: number, size: number, color: string, g = 0, drag = 3): void {
    const p = this.list[this.head]!; this.head = (this.head + 1) % Math.max(1, Math.min(this.limit, this.list.length));
    p.on = true; p.k = k; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp; p.vz = vz; p.g = g; p.drag = drag; p.t = 0; p.life = life; p.size = size; p.color = color; p.rot = ang; p.vr = (Math.random() - 0.5) * 9;
  }
  update(dt: number): void {
    for (const p of this.list) {
      if (!p.on) continue;
      p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; }
    }
  }
  draw(c: Ctx, additive: boolean): void {
    for (const p of this.list) {
      if (!p.on) continue;
      const add = p.k === 'spark' || p.k === 'glow';
      if (add !== additive) continue;
      const q = 1 - p.t / p.life, X = p.x, Y = p.y * TUNE.squash - p.z;
      c.globalAlpha = Math.min(1, q * 1.6);
      if (p.k === 'glow') { const r = p.size * (0.4 + q * 0.6); c.drawImage(glowSprite(p.color), X - r, Y - r, r * 2, r * 2); }
      else if (p.k === 'spark') {
        const vx = p.vx, vy = p.vy * TUNE.squash - p.vz, l = Math.min(46, 8 + Math.hypot(vx, vy) * 0.07) * (0.4 + q * 0.6);
        c.save(); c.translate(X, Y); c.rotate(Math.atan2(vy, vx)); c.drawImage(streak(p.color), -l, -p.size / 2, l, p.size); c.restore();
      } else {
        c.save(); c.translate(X, Y); c.rotate(p.rot); c.fillStyle = p.color; const s = p.size * (p.k === 'smoke' ? 1.6 - q : 0.35 + q * 0.65);
        if (p.k === 'smoke') { c.globalAlpha = q * 0.5 * Math.min(1, p.t * 5); const r = s * 1.75; c.drawImage(glowSprite(p.color), -r, -r, r * 2, r * 2); }
        else if (p.k === 'leaf') { c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.7, s, 0); c.quadraticCurveTo(0, s * 0.7, -s, 0); c.fill(); }
        else { c.beginPath(); c.moveTo(-s, s * 0.5); c.lineTo(-s * 0.2, -s); c.lineTo(s, s * 0.2); c.closePath(); c.fill(); }
        c.restore();
      }
    }
    c.globalAlpha = 1;
  }
  clear(): void { for (const p of this.list) p.on = false; }
}
