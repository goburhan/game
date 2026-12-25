import { TUNE } from '../data/tuning';
import { Rng } from '../sim/rng';
import type { Arena, Enemy } from '../sim/types';
import type { World } from '../sim/world';
import type { Camera } from './camera';
import { dot, glow, ink, makeCanvas, part, put, rgba, type Ctx } from './sprites';

const SQ = TUNE.squash;
/** Bölgenin meşale rengi ve karanlığının koyuluğu. */
export const TORCH = ['#ff8a3a', '#7fe0a0', '#c8a8ff', '#c4f05a'];
const GLOOM = [0.36, 0.36, 0.36, 0.34], TINT = ['7,2,4', '2,5,7', '5,3,11', '3,6,2'];

/** Karanlık katmanı: küçük bir tuvalde biriken ışık delikleri, sahnenin üstüne büyütülerek serilir. */
export class Darkness {
  private map: HTMLCanvasElement; private g: Ctx; private spot: HTMLCanvasElement; private fogTile: HTMLCanvasElement | null = null; private k = 0; private vx = 0; private vy = 0; private vw = 0; private vh = 0;
  constructor() {
    [this.map, this.g] = makeCanvas(8, 8);
    const [s, q] = makeCanvas(128, 128), r = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.34, 'rgba(0,0,0,.94)'); r.addColorStop(0.62, 'rgba(0,0,0,.5)'); r.addColorStop(0.84, 'rgba(0,0,0,.14)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = r; q.fillRect(0, 0, 128, 128); this.spot = s;
  }
  /** Işıkları toplamaya başlar. */
  begin(cam: Camera, w: World, alt: boolean, dt: number): void {
    const f = 0.2, W = Math.ceil(cam.w * f), H = Math.ceil(cam.h * f), g = this.g;
    if (this.map.width !== W || this.map.height !== H) { this.map.width = W; this.map.height = H; }
    const want = GLOOM[w.region]! + (alt ? 0.05 : 0) - (w.phase === 'doors' || w.stage === 'spring' ? 0.16 : w.boss ? 0.1 : w.phase === 'preview' ? 0.12 : 0);
    this.k += (want - this.k) * Math.min(1, dt * 3 + (this.k ? 0 : 1));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.fillStyle = `rgba(${TINT[w.region]},${this.k})`; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    const S = (cam.S / cam.dpr) * f; const v = cam.view; this.vx = v.x; this.vy = v.y * SQ; this.vw = v.hw + 20; this.vh = v.hh * SQ + 20;
    g.setTransform(S, 0, 0, S, (cam.w * f) / 2 - (cam.x + cam.sx) * S, cam.h * f * cam.anchorY - (cam.y * SQ + cam.sy) * S);
  }
  light(x: number, y: number, r: number, a: number): void {
    if (a < 0.02 || Math.abs(x - this.vx) > this.vw + r || Math.abs(y - this.vy) > this.vh + r) return;
    this.g.globalAlpha = Math.min(1, a); this.g.drawImage(this.spot, x - r, y - r * 0.86, r * 2, r * 1.72); }
  end(c: Ctx, W: number, H: number): void { c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(this.map, 0, 0, W, H); }
  /** Yerde sürünen sis. */
  fog(c: Ctx, cam: Camera, region: number, t: number): void {
    if (!this.fogTile) {
      const [cv, q] = makeCanvas(256, 256), r = new Rng(9);
      for (let i = 0; i < 26; i++) { const x = r.range(0, 256), y = r.range(0, 256), R = r.range(26, 74); for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) glow(q, x + a, y + b, R, '#b8b0c0', 0.16, 0.6); }
      this.fogTile = cv;
    }
    const hw = cam.w / 2 / (cam.S / cam.dpr) + 40, hh = cam.h / (cam.S / cam.dpr), size = 620; c.globalAlpha = region === 0 ? 0.3 : 0.42;
    const x0 = Math.floor((cam.x - hw - t * 14) / size) * size + t * 14, y0 = Math.floor((cam.y * SQ - hh) / size) * size;
    for (let x = x0; x < cam.x + hw; x += size) for (let y = y0; y < cam.y * SQ + hh; y += size) c.drawImage(this.fogTile, x, y, size, size);
    c.globalAlpha = 1;
  }
}

/** Odada biriken kan, kül ve kemik. Tek tuvale basıldığı için kalabalık arttıkça pahalanmaz. */
export class Gore {
  private cv: HTMLCanvasElement | null = null; private c!: Ctx; private ox = 0; private oy = 0; private any = false;
  private readonly k = 0.62;
  reset(a: Arena): void {
    const w = (a.w + 60) * this.k, h = (a.h * SQ + 60) * this.k;
    if (!this.cv || this.cv.width !== Math.ceil(w) || this.cv.height !== Math.ceil(h)) [this.cv, this.c] = makeCanvas(w, h);
    this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.ox = a.w / 2 + 30; this.oy = (a.h * SQ) / 2 + 30; this.any = false;
    this.c.setTransform(this.k, 0, 0, this.k, this.ox * this.k, this.oy * this.k);
  }
  splat(x: number, y: number, r: number, dir: number, color: string, bones: boolean): void {
    if (!this.cv) return;
    const c = this.c, Y = y * SQ; this.any = true; c.fillStyle = color;
    c.globalAlpha = 0.5 + Math.random() * 0.25;
    c.beginPath(); c.ellipse(x, Y, r * (0.8 + Math.random() * 0.4), r * 0.5, Math.random() * 0.6 - 0.3, 0, 6.284); c.fill();
    for (let i = 0; i < 9; i++) { const a = dir + (Math.random() - 0.5) * 2.2, d = r * (0.6 + Math.random() * 1.9), s = (r * (0.05 + Math.random() * 0.2) * 1.8) / (0.6 + d / r); c.beginPath(); c.ellipse(x + Math.cos(a) * d, Y + Math.sin(a) * d * SQ, s * 1.7, s, a, 0, 6.284); c.fill(); }
    c.globalAlpha = 0.9;
    if (bones) for (let i = 0; i < 3; i++) bone(c, x + (Math.random() - 0.5) * r * 1.8, Y + (Math.random() - 0.5) * r, Math.random() * 6.28, 0.5 + Math.random() * 0.35, i === 0 && Math.random() < 0.5);
    c.globalAlpha = 1;
  }
  /** Yalnız ekranda görünen parçayı basar. */
  draw(c: Ctx, v: { x: number; y: number; hw: number; hh: number }): void {
    if (!this.any || !this.cv) return;
    const k = this.k, x0 = Math.max(0, (v.x - v.hw - 30 + this.ox) * k), y0 = Math.max(0, ((v.y - v.hh) * SQ - 30 + this.oy) * k), x1 = Math.min(this.cv.width, (v.x + v.hw + 30 + this.ox) * k), y1 = Math.min(this.cv.height, ((v.y + v.hh) * SQ + 30 + this.oy) * k);
    if (x1 - x0 > 1 && y1 - y0 > 1) c.drawImage(this.cv, x0, y0, x1 - x0, y1 - y0, x0 / k - this.ox, y0 / k - this.oy, (x1 - x0) / k, (y1 - y0) / k);
  }
}

export function bone(c: Ctx, x: number, y: number, rot: number, s: number, skull: boolean): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (skull) ink(c, 'M-9-2C-10-13 10-13 9-2C9 2 6 3 5 8H-5C-6 3-9 2-9-2ZM-5-3a2.6 2.6 0 1 0 .1 0ZM5-3a2.6 2.6 0 1 0 .1 0Z', '#a8998a', '#4a3c38', '#d8cab8', -12, 8, 1.6, 1);
  else { c.rotate(rot); ink(c, 'M-11-2C-14-6-17-2-14 0C-17 2-14 6-11 2H11C14 6 17 2 14 0C17-2 14-6 11-2Z', '#9a8c7e', '#4a3c38', '#cdbfae', -5, 5, 1.4, 0.9); }
  c.restore();
}

/** Arena köşelerindeki ve uzun duvarların dibindeki mangallar. */
export function torchSpots(a: Arena): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [], n = a.poly.length;
  for (let i = 0; i < n; i++) { const p = a.poly[i]!, l = Math.hypot(p[0], p[1]) || 1; if (Math.abs(p[0]) < 60) continue; out.push({ x: p[0] - (p[0] / l) * 26, y: p[1] - (p[1] / l) * 26 }); }
  for (let i = 0; i < n; i++) {
    const p = a.poly[i]!, q = a.poly[(i + 1) % n]!, len = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.floor(len / 380);
    for (let j = 1; j <= k; j++) { const t = j / (k + 1), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, l = Math.hypot(x, y) || 1; out.push({ x: x - (x / l) * 30, y: y - (y / l) * 30 }); }
  }
  return out;
}
export function drawTorch(c: Ctx, x: number, y0: number, region: number, t: number, i: number): void {
  const y = y0 * SQ, col = TORCH[region]!;
  const p = part('braz', 48, 72, 24, 62, (q) => {
    ink(q, 'M-3-26L-11 6H-6L0-14L6 6H11L3-26Z', '#3a3036', '#0d090c', '#8a7680', -26, 6, 2.2, 1.2);
    ink(q, 'M-17-44C-15-30-8-25 0-25S15-30 17-44C8-39-8-39-17-44Z', '#4a3c40', '#120c10', '#a08a90', -44, -25, 2.4, 1.6);
    for (const k of [-10, 0, 10]) ink(q, `M${k - 2} -36l2 -8l2 8z`, '#b8a894', '#5a4a44', '#e8dcc8', -44, -36, 1, 0.6);
  });
  c.fillStyle = 'rgba(2,1,4,.6)'; c.beginPath(); c.ellipse(x, y + 4, 18, 7, 0, 0, 6.284); c.fill();
  put(c, p, x, y);
  c.globalCompositeOperation = 'lighter';
  for (let j = 0; j < 3; j++) { const q = (t * 1.7 + j * 0.333 + i * 0.37) % 1; glow(c, x + Math.sin(j * 2.3 + t * 4 + i) * 6 * (1 - q), y - 42 - q * 30, 17 * (1 - q) + 3, j % 3 ? col : '#fff0c8', 0.8 * (1 - q * 0.5)); }
  c.globalCompositeOperation = 'source-over';
}

/** Can damlası. */
export function drawDrop(c: Ctx, x: number, y0: number, t: number, big: boolean, fade: number): void {
  const y = y0 * SQ, h = 12 + Math.sin(t * 5) * 3, s = big ? 1.4 : 1;
  c.globalAlpha = fade; c.fillStyle = 'rgba(2,1,4,.5)'; c.beginPath(); c.ellipse(x, y, 7 * s, 3 * s, 0, 0, 6.284); c.fill();
  c.globalCompositeOperation = 'lighter'; glow(c, x, y - h, 26 * s, '#ff2a3a', 0.85); c.globalCompositeOperation = 'source-over';
  dot(c, x, y - h, 5.4 * s, '#c81428'); dot(c, x - 1.6 * s, y - h - 1.6 * s, 1.9 * s, '#ffd0c8'); c.globalAlpha = 1;
}

/** Karanlıkta parlayan gözler: [yükseklik, aralık, öne kayma, renk]. */
const EYES: Record<string, [number, number, number, string]> = {
  kormos: [38, 5, 3, '#ff5a2a'], cor: [15, 3.4, 4, '#ff3a2a'], hortlak: [49, 4.4, 6, '#a8ff6a'], kozcu: [50, 5, 2, '#ffb347'], boynuzlu: [27, 4, 36, '#ff5a2a'], balbal: [54, 6, 0, '#ffd070'], albasti: [63, 3.4, 2, '#ff6a8a'], kuzgun: [31, 0.5, 9, '#ff5a4a'], davulcu: [51, 5, 0, '#ffb347'], yarik: [8, 9, 0, '#ff5ac0'],
};
export function drawEyes(c: Ctx, e: Enemy, x: number, y0: number): void {
  const v = EYES[e.kind]; if (!v || e.hidden || e.spawnT > 0 || e.frozen > 0 || e.state === 'vanish') return;
  const big = e.elite ? 1.28 : 1, f = Math.cos(e.face) < 0 ? -1 : 1, y = y0 * SQ - v[0] * big, r = (e.kind === 'cor' || e.kind === 'kuzgun' ? 5.5 : 7.5) * big;
  for (const s of [-1, 1]) glow(c, x + (f * v[2] + s * v[1]) * big, y, r, v[3], 0.95);
}

/** Boyanmış zemine eskiden kalma izler. */
export function oldStains(c: Ctx, a: Arena, rng: Rng): void {
  const F = Math.min(4, (a.w * a.h) / 700000);
  for (let i = 0; i < 16 * F; i++) {
    const x = rng.range(-a.w / 2, a.w / 2), y = rng.range(-a.h / 2, a.h / 2) * SQ, r = rng.range(14, 52);
    c.fillStyle = rgba(i % 3 ? '#2a0408' : '#050305', rng.range(0.25, 0.55));
    c.beginPath(); c.ellipse(x, y, r, r * 0.5, rng.range(-0.4, 0.4), 0, 6.284); c.fill();
    for (let j = 0; j < 6; j++) { const t = rng.range(0, 6.28), d = r * rng.range(0.9, 1.7), s = rng.range(1.5, 6); c.beginPath(); c.ellipse(x + Math.cos(t) * d, y + Math.sin(t) * d * 0.6, s * 1.5, s, t, 0, 6.284); c.fill(); }
  }
  for (let i = 0; i < 13 * F; i++) { const x = rng.range(-a.w / 2, a.w / 2), y = rng.range(-a.h / 2, a.h / 2) * SQ; c.globalAlpha = 0.75; bone(c, x, y, rng.range(0, 6.28), rng.range(0.6, 0.95), i % 3 === 0); if (i % 4 === 0) { bone(c, x + 15, y + 5, rng.range(0, 6.28), 0.7, false); bone(c, x - 9, y + 9, rng.range(0, 6.28), 0.65, false); } c.globalAlpha = 1; }
}
