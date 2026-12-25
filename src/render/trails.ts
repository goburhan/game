import { TUNE } from '../data/tuning';
import { bottlePart } from './leaf';
import { drawNumber, glow, rgba, type Ctx } from './sprites';
import { ghostPart } from './yula';
import { put } from './sprites';

const SQ = TUNE.squash;
export interface Fx { kind: string; x: number; y: number; x2: number; y2: number; r: number; dir: number; arc: number; t: number; life: number; color: string; big: boolean; seed: number; s: string }
export interface Num { x: number; y: number; v: number; t: number; id: number; crit: boolean; color: string; pop: number; big: boolean; text?: string }

const h = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
const easeOut = (q: number): number => 1 - (1 - q) * (1 - q) * (1 - q);

export function zigzag(c: Ctx, x1: number, y1: number, x2: number, y2: number, seed: number, amp: number): void {
  const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 17)), nx = -(y2 - y1), ny = x2 - x1, l = Math.hypot(nx, ny) || 1;
  c.beginPath(); c.moveTo(x1, y1);
  for (let i = 1; i < n; i++) { const t = i / n, o = (h(seed + i * 3.7) - 0.5) * amp * 2; c.lineTo(x1 + (x2 - x1) * t + (nx / l) * o, y1 + (y2 - y1) * t + (ny / l) * o); }
  c.lineTo(x2, y2);
}
function boltStroke(c: Ctx, w: number, a: number, col: string): void { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = rgba(col, 0.32 * a); c.lineWidth = w * 4; c.stroke(); c.strokeStyle = rgba(col, 0.8 * a); c.lineWidth = w * 1.8; c.stroke(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w * 0.8; c.stroke(); }

/** Dört kollu yıldız; asanın mermisi, yerdeki yıldızlar ve takımyıldız bunu kullanır. */
export function star4(c: Ctx, x: number, y: number, r: number, rot: number, col: string, a = 1): void {
  c.save(); c.translate(x, y); c.rotate(rot);
  for (const [k, f] of [[1, rgba(col, 0.9 * a)], [0.6, `rgba(255,255,255,${a})`]] as const) { const R = r * k, q = R * 0.24; c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i++) { const g = i * 0.7854, l = i % 2 ? q : R; c.lineTo(Math.cos(g) * l, Math.sin(g) * l); } c.closePath(); c.fill(); }
  c.restore();
}
/** Silahın ardında kalan kalın hilal iz. */
function slash(c: Ctx, f: Fx, q: number): void {
  const sweep = easeOut(Math.min(1, q * 2.6)), fade = q < 0.35 ? 1 : 1 - (q - 0.35) / 0.65, sgn = f.seed % 2 ? -1 : 1;
  const a0 = f.dir - (f.arc / 2) * sgn, a1 = a0 + f.arc * sgn * sweep, R = f.r, N = 16;
  c.save(); c.translate(f.x, f.y * SQ - 20); c.scale(1, SQ);
  const layer = (r0: number, thick: number, col: string, al: number) => {
    c.fillStyle = rgba(col, al * fade); c.beginPath();
    for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * (i / N); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r0, Math.sin(a) * r0); }
    for (let i = N; i >= 0; i--) { const u = i / N, a = a0 + (a1 - a0) * u, r = r0 - thick * Math.pow(u, 1.4) * (1 - q * 0.6); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
  };
  layer(R, R * (f.big ? 0.62 : 0.46), f.color, 0.42); layer(R * 0.99, R * (f.big ? 0.34 : 0.22), f.color, 0.85); layer(R * 0.98, R * (f.big ? 0.13 : 0.08), '#ffffff', 0.95);
  c.restore();
}
function ellipse(c: Ctx, x: number, y: number, r: number): void { c.beginPath(); c.ellipse(x, y * SQ, Math.max(0.1, r), Math.max(0.1, r * SQ), 0, 0, 6.284); }
function ring(c: Ctx, x: number, y: number, r: number, w: number, col: string, a: number): void { ellipse(c, x, y, r); c.strokeStyle = rgba(col, a * 0.4); c.lineWidth = w * 2.4; c.stroke(); c.strokeStyle = rgba(col, a); c.lineWidth = w; c.stroke(); }

export function drawFx(c: Ctx, f: Fx, ground: boolean): void {
  const q = Math.min(1, f.t / f.life), out = 1 - q;
  const isGround = f.kind === 'quake' || f.kind === 'scorch' || f.kind === 'fissure';
  if (isGround !== ground) return;
  if (f.kind === 'scorch') { c.globalAlpha = out * 0.6; c.fillStyle = f.color; ellipse(c, f.x, f.y, f.r * (0.8 + q * 0.2)); c.fill(); c.globalAlpha = 1; return; }
  if (f.kind === 'quake') {
    const e = easeOut(Math.min(1, q * 2));
    c.globalAlpha = out; c.strokeStyle = 'rgba(8,4,12,.85)'; c.lineJoin = 'round';
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.284 + f.seed; let x = f.x, y = f.y * SQ; c.lineWidth = 6 * out + 1; c.beginPath(); c.moveTo(x, y); for (let j = 1; j < 5; j++) { const b = a + (h(f.seed + i * 5 + j) - 0.5) * 0.8, l = (f.r * e * j) / 4; x = f.x + Math.cos(b) * l; y = f.y * SQ + Math.sin(b) * l * SQ; c.lineTo(x, y); } c.stroke(); }
    c.globalAlpha = 1; ring(c, f.x, f.y, f.r * e, 8 * out + 1, f.color, out); return;
  }
  if (f.kind === 'fissure') { const e = Math.min(1, q * 5); c.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; c.save(); c.translate(f.x, f.y * SQ); c.scale(1, SQ); c.rotate(f.dir); c.fillStyle = '#0a0510'; c.beginPath(); c.moveTo(-40 * e, 0); c.lineTo(-10, -11 * e); c.lineTo(12, -5 * e); c.lineTo(40 * e, 0); c.lineTo(8, 9 * e); c.lineTo(-14, 6 * e); c.closePath(); c.fill(); c.strokeStyle = f.color; c.lineWidth = 2.4; c.stroke(); c.restore(); c.globalAlpha = 1; return; }

  c.globalCompositeOperation = 'lighter';
  switch (f.kind) {
    case 'slash': slash(c, f, q); break;
    case 'rift': { const e = Math.min(1, q * 5), l = f.r * e, w = 34 * out; c.save(); c.translate(f.x, f.y * SQ - 24); c.rotate(Math.atan2(Math.sin(f.dir) * SQ, Math.cos(f.dir))); for (const [k, col, a] of [[1.7, f.color, 0.4], [1, f.color, 0.9], [0.4, '#ffffff', 1]] as const) { c.fillStyle = rgba(col, a * out); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -w * k, l, 0); c.quadraticCurveTo(l * 0.5, w * k, 0, 0); c.fill(); } c.restore(); break; }
    case 'spin': { const e = easeOut(Math.min(1, q * 1.8)); c.save(); c.translate(f.x, f.y * SQ - 18); c.scale(1, SQ); for (let i = 0; i < 3; i++) { const a = f.dir + e * 5.4 + i * 2.094; for (const [w, col, al] of [[26, f.color, 0.35], [12, f.color, 0.8], [4, '#ffffff', 0.95]] as const) { c.strokeStyle = rgba(col, al * out); c.lineWidth = w * out + 1; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, f.r * (0.72 + 0.2 * e) - w * 0.2, a, a + 1.75); c.stroke(); } } c.restore(); break; }
    case 'bolt': { const sd = f.seed + Math.floor(f.t * 30); zigzag(c, f.x, f.y * SQ - 26, f.x2, f.y2 * SQ - 26, sd, f.big ? 15 : 10); boltStroke(c, (f.big ? 4 : 2.8) * (0.5 + out * 0.5), out, f.color); glow(c, f.x2, f.y2 * SQ - 26, 34, f.color, out); break; }
    case 'beam': { const e = easeOut(Math.min(1, q * 5)), Y = f.y * SQ - 14, X2 = f.x + (f.x2 - f.x) * e, Y2 = Y + (f.y2 - f.y) * SQ * e, w = 16 * out; c.lineCap = 'round'; for (const [k, col, a] of [[1.9, f.color, 0.3], [0.9, f.color, 0.85], [0.35, '#ffffff', 1]] as const) { c.strokeStyle = rgba(col, a * out); c.lineWidth = w * k + 0.5; c.beginPath(); c.moveTo(f.x, Y); c.lineTo(X2, Y2); c.stroke(); } glow(c, f.x, Y, 46, f.color, out); star4(c, f.x, Y, 30 * (0.5 + out * 0.6), q * 1.4, f.color, out); break; }
    case 'cut': { c.strokeStyle = rgba(f.color, out); c.lineWidth = 7 * out; c.lineCap = 'round'; c.beginPath(); c.moveTo(f.x, f.y * SQ - 20); c.lineTo(f.x2, f.y2 * SQ - 20); c.stroke(); c.strokeStyle = `rgba(255,255,255,${out})`; c.lineWidth = 2.5 * out; c.stroke(); break; }
    case 'strike': {
      const sd = f.seed + Math.floor(f.t * 26), y = f.y * SQ; const big = f.r > 80;
      zigzag(c, f.x + (h(f.seed) - 0.5) * 90, y - 620, f.x, y, sd, 26); boltStroke(c, (big ? 9 : 5) * (0.4 + out * 0.6), out, f.color);
      if (big) { zigzag(c, f.x + 40, y - 620, f.x, y, sd + 7, 34); boltStroke(c, 4, out * 0.8, f.color); }
      ring(c, f.x, f.y, f.r * easeOut(q), 5 * out + 0.5, f.color, out); glow(c, f.x, y, f.r * 1.7, f.color, out, 0.7); break;
    }
    case 'boom': {
      const e = easeOut(Math.min(1, q * 1.7));
      glow(c, f.x, f.y * SQ - 8, f.r * (0.9 + e * 0.5), f.color, out, 0.85); glow(c, f.x, f.y * SQ - 8, f.r * 0.6 * (1 - q), '#ffffff', out * 0.9);
      ring(c, f.x, f.y, f.r * e, 9 * out + 0.5, f.color, out);
      if (f.s === 'ice') { c.save(); c.translate(f.x, f.y * SQ); c.scale(1, SQ); for (let i = 0; i < 10; i++) { c.save(); c.rotate((i / 10) * 6.284 + f.seed); c.fillStyle = `rgba(226,248,255,${out * 0.9})`; const a = f.r * (0.25 + e * 0.4), b = f.r * (0.45 + e * 0.55); c.beginPath(); c.moveTo(a, -5 * out); c.lineTo(b, 0); c.lineTo(a, 5 * out); c.fill(); c.restore(); } c.restore(); }
      if (f.s === 'wind') { c.save(); c.translate(f.x, f.y * SQ); c.scale(1, SQ); c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.strokeStyle = rgba(f.color, out); c.lineWidth = 6 * out; c.beginPath(); c.arc(0, 0, f.r * (0.4 + e * 0.5) + i * 4, i * 1.57 + q * 4, i * 1.57 + q * 4 + 1); c.stroke(); } c.restore(); }
      if (f.s === 'drum') for (let i = 1; i < 4; i++) ring(c, f.x, f.y, f.r * Math.max(0, e - i * 0.13), 5 * out, f.color, out * 0.7);
      break;
    }
    case 'nova': { const e = easeOut(q); for (let i = 0; i < 3; i++) ring(c, f.x, f.y, f.r * Math.max(0, e - i * 0.1), (18 - i * 5) * out + 0.5, f.color, out * (1 - i * 0.25)); glow(c, f.x, f.y * SQ, f.r * 0.8, f.color, out * 0.6, 0.7); break; }
    case 'pull': { c.save(); c.translate(f.x, f.y * SQ); c.scale(1, SQ); c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = i * 0.698 + q * 3.2, r = f.r * (1 - easeOut(q)) * (0.7 + h(f.seed + i) * 0.4) + 10; c.strokeStyle = rgba(f.color, Math.sin(q * 3.14) * 0.9); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, r, a, a + 0.75); c.stroke(); } c.restore(); break; }
    case 'perfect': { const e = easeOut(q); ring(c, f.x, f.y, 40 + e * 190, 12 * out + 0.5, '#fff6d8', out); c.save(); c.translate(f.x, f.y * SQ - 26); for (let i = 0; i < 12; i++) { c.rotate(0.5236); c.fillStyle = `rgba(255,246,216,${out})`; c.beginPath(); c.moveTo(30 + e * 50, -3 * out); c.lineTo(60 + e * 120, 0); c.lineTo(30 + e * 50, 3 * out); c.fill(); } c.restore(); break; }
    case 'pillar': { const y = f.y * SQ, w = f.r * (0.3 + out * 0.7); const g = c.createLinearGradient(0, y - 330, 0, y); g.addColorStop(0, rgba(f.color, 0)); g.addColorStop(1, rgba(f.color, 0.85 * out)); c.fillStyle = g; c.fillRect(f.x - w / 2, y - 330, w, 330); c.fillStyle = `rgba(255,255,255,${out * 0.8})`; c.fillRect(f.x - w * 0.12, y - 300 * out, w * 0.24, 300 * out); glow(c, f.x, y, f.r * 1.6, f.color, out, 0.5); break; }
    case 'ghost': c.globalAlpha = out * 0.5; put(c, ghostPart(f.color), f.x, f.y * SQ, Math.cos(f.dir) * 0.35, f.r, f.r); c.globalAlpha = 1; break;
    case 'puff': glow(c, f.x, f.y * SQ - 18, f.r * (0.6 + q), f.color, out * 0.9); break;
    default: break;
  }
  c.globalCompositeOperation = 'source-over';
  if (f.kind === 'lob') {
    const X = f.x + (f.x2 - f.x) * q, G = (f.y + (f.y2 - f.y) * q) * SQ, z = (f.s === 'sun' ? 460 * (1 - q) : Math.sin(q * 3.1416) * 190 + 40 * (1 - q));
    c.fillStyle = 'rgba(3,2,8,.4)'; c.beginPath(); c.ellipse(X, G, 16, 7, 0, 0, 6.284); c.fill();
    if (f.s === 'bira') { c.save(); c.translate(X, G - z); c.rotate((f.x2 < f.x ? -1 : 1) * q * 13 + f.seed); put(c, bottlePart(), 0, 0, 0, 1.05, 1.05); c.restore(); c.globalCompositeOperation = 'lighter'; glow(c, X, G - z, 40, '#ff5a3a', 0.4); c.globalCompositeOperation = 'source-over'; return; }
    if (f.s === 'rock') { c.save(); c.translate(X, G - z); c.rotate(q * 7); c.fillStyle = '#07050b'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785, r = 26 + h(f.seed + i) * 7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.fillStyle = '#8a6a5e'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785, r = 22 + h(f.seed + i) * 7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.fillStyle = 'rgba(255,220,180,.5)'; c.beginPath(); c.ellipse(-7, -9, 9, 6, 0.6, 0, 6.284); c.fill(); c.restore(); }
    else { c.globalCompositeOperation = 'lighter'; const col = f.s === 'seed' ? '#ff8ade' : '#ffcf5a'; glow(c, X, G - z, f.s === 'sun' ? 44 : 26, col, 1); glow(c, X, G - z, 12, '#ffffff', 1); c.globalCompositeOperation = 'source-over'; }
  }
  if (f.kind === 'meteor') {
    const y = f.y * SQ, X = f.x + (1 - q) * 190, Y = y - (1 - q) * 560;
    ellipse(c, f.x, f.y, f.r * (0.4 + q * 0.6)); c.strokeStyle = `rgba(255,190,70,${0.35 + q * 0.5})`; c.lineWidth = 2.5; c.stroke();
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) glow(c, X + i * 13, Y - i * 36, 40 - i * 5, i % 2 ? '#ffcf5a' : '#ff9a2e', 0.9 - i * 0.12); glow(c, X, Y, 22, '#fff2c0', 1); c.globalCompositeOperation = 'source-over';
  }
}

export function drawNum(c: Ctx, n: Num): void {
  const q = n.t / 0.85, s = (n.big ? 30 : n.crit ? 26 : 17) + Math.min(16, Math.log2(1 + n.v / 12) * 3.4);
  c.globalAlpha = q > 0.65 ? Math.max(0, 1 - (q - 0.65) / 0.35) : 1;
  if (n.text) {
    c.font = `700 ${21 * (1 + Math.max(0, n.pop) * 0.4)}px "Palatino Linotype", Palatino, Georgia, serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#07050b'; c.fillStyle = n.color;
    const y = n.y * SQ - 84 - easeOut(Math.min(1, q)) * 22; c.strokeText(n.text, n.x, y); c.fillText(n.text, n.x, y); c.globalAlpha = 1; return;
  }
  drawNumber(c, n.v, n.x, n.y * SQ - 62 - easeOut(Math.min(1, q)) * 26, s * (1 + Math.max(0, n.pop) * 0.6), n.color, n.crit);
  c.globalAlpha = 1;
}
