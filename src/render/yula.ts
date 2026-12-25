import { GODS } from '../data/gods';
import { TUNE } from '../data/tuning';
import type { GodId, WeaponId } from '../sim/types';
import { INK, dot, eye, glow, ink, line, part, put, rgba, type Ctx, type Part } from './sprites';

const SQ = TUNE.squash;
export interface YulaLook { cloth: string; cloth2: string; bone: string; bone2: string; trim: string; eye: string; cape: string; cape2: string; rim: string; key: string }
export const LOOK_YULA: YulaLook = { key: 'y', cloth: '#2b3d63', cloth2: '#141a33', bone: '#f3e6cc', bone2: '#a98f6c', trim: '#f0c76a', eye: '#6ff5e0', cape: '#1f9c97', cape2: '#0a3f4c', rim: '#a9fff0' };
/** Birlikte oyunda her koltuğun kendi rengi. İlki tek kişilik oyunun Yula'sıdır. */
export const LOOKS: YulaLook[] = [LOOK_YULA,
  { ...LOOK_YULA, key: 'r', cloth: '#5a2430', cloth2: '#260d16', trim: '#ffb99a', eye: '#ff9a86', cape: '#c2323c', cape2: '#4c0e1c', rim: '#ffc4b4' },
  { ...LOOK_YULA, key: 'g', cloth: '#5a4424', cloth2: '#281a0c', trim: '#fff0b8', eye: '#ffe07a', cape: '#d99a28', cape2: '#5a340c', rim: '#ffeab0' },
  { ...LOOK_YULA, key: 'm', cloth: '#33491f', cloth2: '#141f10', trim: '#e6ffb0', eye: '#b8f56a', cape: '#5fa02e', cape2: '#1c3c14', rim: '#d8ffa8' }];
export const SEAT_COLOR = ['#6ff5e0', '#ff8478', '#ffd060', '#aef06a'];
export const LOOK_SHADE: YulaLook = { key: 's', cloth: '#2a1238', cloth2: '#0d0514', bone: '#8d6aa8', bone2: '#3f2852', trim: '#c86ae0', eye: '#ff6a9a', cape: '#4a1a66', cape2: '#160720', rim: '#d58cff' };

/** Birkaç noktalı ip fiziğiyle dalgalanan pelerin. */
export class Cape {
  x = new Float32Array(15); y = new Float32Array(15); ox = new Float32Array(15); oy = new Float32Array(15);
  private ready = false;
  /** ax, ay: ense; f: yatay bakış; sc: beden ölçeği */
  update(ax: number, ay: number, sc: number, dt: number, wind: number): void {
    const { x, y, ox, oy } = this, seg = 8.6 * sc;
    if (!this.ready || Math.hypot(ax - x[5]!, ay - y[5]!) > 90) {
      for (let i = 0; i < 15; i++) { const s = Math.floor(i / 5) - 1; x[i] = ox[i] = ax + s * 8 * sc; y[i] = oy[i] = ay + (i % 5) * seg; }
      this.ready = true;
    }
    const d = Math.min(dt, 0.034);
    for (let s = 0; s < 3; s++) for (let j = 0; j < 5; j++) {
      const i = s * 5 + j;
      if (j === 0) { x[i] = ax + (s - 1) * 8.5 * sc; y[i] = ay + (s === 1 ? -1 : 1) * sc; ox[i] = x[i]!; oy[i] = y[i]!; continue; }
      const vx = (x[i]! - ox[i]!) * 0.9, vy = (y[i]! - oy[i]!) * 0.9;
      ox[i] = x[i]!; oy[i] = y[i]!;
      x[i]! += vx + (Math.sin(wind * 2.6 + j * 0.8 + s) * 60 + (s - 1) * 46) * d * d * j; y[i]! += vy + 620 * d * d;
    }
    for (let k = 0; k < 3; k++) for (let s = 0; s < 3; s++) for (let j = 1; j < 5; j++) {
      const i = s * 5 + j, p = i - 1, dx = x[i]! - x[p]!, dy = y[i]! - y[p]!, l = Math.hypot(dx, dy) || 1, m = (l - seg) / l;
      const wP = j === 1 ? 0 : 0.5;
      x[i]! -= dx * m * (1 - wP); y[i]! -= dy * m * (1 - wP); x[p]! += dx * m * wP; y[p]! += dy * m * wP;
    }
  }
  draw(c: Ctx, L: YulaLook, sc: number, fire: number, t: number, flash: number): void {
    const { x, y } = this;
    const path = () => { c.beginPath(); c.moveTo(x[0]!, y[0]!); for (let j = 1; j < 5; j++) c.lineTo(x[j]!, y[j]!); c.lineTo((x[4]! + x[9]!) / 2, (y[4]! + y[9]!) / 2 - 4 * sc); c.lineTo(x[9]!, y[9]! + 3 * sc); c.lineTo((x[14]! + x[9]!) / 2, (y[14]! + y[9]!) / 2 - 4 * sc); for (let j = 4; j >= 0; j--) c.lineTo(x[10 + j]!, y[10 + j]!); c.closePath(); };
    c.lineJoin = 'round'; path(); c.lineWidth = 5 * sc; c.strokeStyle = INK; c.stroke();
    const g = c.createLinearGradient(x[5]!, y[5]!, x[9]!, y[9]! + 2); g.addColorStop(0, L.cape2); g.addColorStop(0.75, L.cape); g.addColorStop(1, fire > 0 ? '#ffb347' : L.cape);
    c.fillStyle = flash > 0 ? '#fff' : g; c.fill();
    if (flash > 0) return;
    c.strokeStyle = L.trim; c.lineWidth = 1.8 * sc;
    for (const j of [2.6, 3.4]) { const a = Math.floor(j), f = j - a; c.beginPath(); for (let s = 0; s < 3; s++) { const i = s * 5 + a, px = x[i]! + (x[i + 1]! - x[i]!) * f, py = y[i]! + (y[i + 1]! - y[i]!) * f; if (s) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); }
    c.strokeStyle = rgba(L.rim, 0.7); c.lineWidth = 1.2 * sc; c.beginPath(); c.moveTo(x[0]!, y[0]!); for (let j = 1; j < 5; j++) c.lineTo(x[j]!, y[j]!); c.stroke();
    if (fire > 0) {
      c.globalCompositeOperation = 'lighter';
      for (const s of [4, 9, 14]) for (let k = 0; k < 2 + Math.min(3, fire); k++) { const q = (t * 2.6 + k * 0.37 + s) % 1, r = (3.4 + fire * 0.9) * (1 - q) * sc; glow(c, x[s]! + Math.sin(t * 9 + k * 2 + s) * 3, y[s]! - q * (12 + fire * 3) * sc, r * 2.6, k % 2 ? '#ffcf5a' : '#ff9a2e', 0.9); }
      c.globalCompositeOperation = 'source-over';
    }
  }
}

function body(L: YulaLook): Part {
  return part('yb' + L.key, 44, 48, 22, 38, (c) => {
    ink(c, 'M-10-29C-13-20-14-6-17 3C-8 7 8 7 17 3C14-6 13-20 10-29C5-33-5-33-10-29Z', L.cloth, L.cloth2, L.rim, -32, 6, 2.6);
    line(c, 'M-14-3C-6 0 6 0 14-3', L.trim, 2.6); line(c, 'M-12-9C-5-7 5-7 12-9', L.trim, 1.2);
    c.fillStyle = L.trim; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 5 - 2, -5.4); c.lineTo(i * 5 + 2, -5.4); c.lineTo(i * 5, -9); c.fill(); }
    dot(c, 0, -21, 4.6, INK); dot(c, 0, -21, 3.4, L.trim); dot(c, 0, -21, 1.6, INK);
    line(c, 'M-9-27L0-21L9-27', L.trim, 1.6);
  });
}
function head(L: YulaLook, back: boolean): Part {
  return part('yh' + L.key + back, 76, 66, 38, 50, (c) => {
    const horn = 'M-5-16C-8-24-17-24-19-34C-17-32-15-31-13-31C-17-36-16-42-13-46C-12-40-9-37-7-31C-6-36-4-38-3-41C-2-34-2-26-2-18Z';
    ink(c, horn, L.bone, L.bone2, '#ffffff', -46, -14, 2.2);
    c.save(); c.scale(-1, 1); ink(c, horn, L.bone, L.bone2, '#ffffff', -46, -14, 2.2); c.restore();
    ink(c, 'M-12-4C-14-16-7-21 0-21S14-16 12-4C11 3 6 6 0 6S-11 3-12-4Z', L.bone, L.bone2, '#ffffff', -21, 8, 2.6);
    line(c, 'M-11-10C-5-14 5-14 11-10', L.trim, 2.4);
    for (const s of [-1, 1]) { line(c, `M${s * 11} -3 v11`, INK, 4); line(c, `M${s * 11} -3 v10`, L.trim, 2); dot(c, s * 11, 9, 2.4, L.cape); }
    if (back) { line(c, 'M-6-6C-2-3 2-3 6-6M0-14V2', L.bone2, 1.6); return; }
    c.fillStyle = '#0c0914'; c.beginPath(); c.ellipse(0, -2, 8.6, 6.6, 0, 0, 6.284); c.fill();
    eye(c, -3.6, -2.4, 1.9, L.eye); eye(c, 3.6, -2.4, 1.9, L.eye);
    line(c, 'M-8 4L-4 6M8 4L4 6', L.trim, 1.6);
  });
}
export function weaponPart(w: WeaponId, L: YulaLook): Part {
  const blade = L.key !== 's' ? ['#f2fbff', '#7fa6c4', '#ffffff'] : ['#d9a0f0', '#5a2a78', '#ffd9ff'];
  if (w === 'kilic') return part('wk' + L.key, 80, 30, 14, 15, (c) => {
    ink(c, 'M8-4C28-9 46-8 60 1C46 5 28 6 8 4Z', blade[0]!, blade[1]!, blade[2]!, -8, 6, 2.2); line(c, 'M14 0C28-3 42-3 52 0', blade[1]!, 1.4);
    ink(c, 'M5-9L9-9L9 9L5 9Z', L.trim, '#8a5a20', '#fff3c0', -9, 9, 2); ink(c, 'M-10-2.6H5V2.6H-10Z', '#5b2f3a', '#2a141c', '#a86a6a', -3, 3, 1.6); dot(c, -10, 0, 3, L.trim);
  });
  if (w === 'hancer') return part('wh' + L.key, 48, 22, 10, 11, (c) => {
    ink(c, 'M6-4C16-7 26-5 34 3C24 4 14 5 6 4Z', blade[0]!, blade[1]!, blade[2]!, -6, 5, 2); line(c, 'M12-1C18-3 24-2 28 0', '#2c3a55', 1.4);
    ink(c, 'M-6-2.4H6V2.4H-6Z', '#2c2238', '#120c1a', '#7a6a9a', -3, 3, 1.5); ink(c, 'M4-6L7-6L7 6L4 6Z', L.trim, '#8a5a20', '#fff3c0', -6, 6, 1.4);
  });
  if (w === 'asa') return part('wa' + L.key, 92, 44, 32, 22, (c) => {
    ink(c, 'M-27-2.4H32V2.4H-27Z', '#7a5238', '#2f1c16', '#d9a870', -3, 3, 1.8); line(c, 'M-18-2.4v4.8M-14-2.4v4.8M8-2.4v4.8', L.trim, 1.6);
    line(c, 'M24 2C22 8 25 11 21 17', L.cape, 2.6); line(c, 'M28 2C28 8 31 10 29 15', '#c8564a', 2.2);
    ink(c, 'M30-3C32-14 42-19 53-15C44-12 41-6 41 0C41 6 44 12 53 15C42 19 32 14 30 3Z', L.bone, L.bone2, '#ffffff', -18, 18, 2.2);
    ink(c, 'M50-9L52.4-2.4L58 0L52.4 2.4L50 9L47.6 2.4L42 0L47.6-2.4Z', '#ffffff', L.eye, '#ffffff', -9, 9, 1.4);
  });
  return part('wg' + L.key, 92, 56, 20, 28, (c) => {
    ink(c, 'M-16-3H44V3H-16Z', '#6b4632', '#2f1c16', '#c79a6a', -3, 3, 2); line(c, 'M-6-3v6M2-3v6M10-3v6', L.trim, 1.6);
    ink(c, 'M40-17L56-21L68-12V12L56 21L40 17C36 6 36-6 40-17Z', L.key !== 's' ? '#9fb0bf' : '#8a5aa8', L.key !== 's' ? '#3c4a5c' : '#2a1238', '#ffffff', -20, 20, 2.8);
    line(c, 'M48-9l6 4v10l-6 4M60-8v16', L.trim, 2.4); dot(c, 54, 0, 3, L.eye);
  });
}

export interface YulaState {
  x: number; y: number; face: number; run: number; phase: number; weapon: WeaponId; look: YulaLook; sc: number;
  /** savuruş: 0–1 ilerleme, yoksa -1 */
  atk: number; wind: number; arc: number; step: number; mode: 'none' | 'arc' | 'smash' | 'spin' | 'charge' | 'cast' | 'aim';
  counts: Partial<Record<GodId, number>>; suret: GodId | null; flash: number; squash: number; t: number; dash: number; hurt: number; armed: boolean;
}
export const yulaState = (): YulaState => ({ x: 0, y: 0, face: 1.2, run: 0, phase: 0, weapon: 'kilic', look: LOOK_YULA, sc: 1, atk: -1, wind: 0, arc: 2.5, step: 0, mode: 'none', counts: {}, suret: null, flash: 0, squash: 0, t: 0, dash: 0, hurt: 0, armed: true });

const ease = (k: number): number => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

export function drawYula(c: Ctx, s: YulaState, cape: Cape | null): void {
  const L = s.look, X = s.x, Y = s.y * SQ, back = Math.sin(s.face) < -0.35, flip = Math.cos(s.face) < 0 ? -1 : 1;
  const sc = s.sc, bob = Math.abs(Math.sin(s.phase)) * 3.2 * s.run, sway = Math.sin(s.phase) * s.run;
  const lean = flip * (s.run * 0.16 + s.dash * 0.5) * Math.abs(Math.cos(s.face)) + s.hurt * -0.3 * flip;
  const breathe = Math.sin(s.t * 2.6) * 0.7 * (1 - s.run);
  const sx = sc * (1 + s.squash * 0.22 + s.dash * 0.1), sy = sc * (1 - s.squash * 0.2 - s.dash * 0.12);
  const fl = s.flash;
  const g = (id: GodId) => s.counts[id] ?? 0;

  if (s.suret) { c.globalCompositeOperation = 'lighter'; glow(c, X, Y - 30 * sc, 86 * sc, GODS[s.suret].color, 0.5 + Math.sin(s.t * 9) * 0.1); c.globalCompositeOperation = 'source-over'; }
  if (g('yel')) swirl(c, X, Y, g('yel'), s.t, sc);
  if (g('umay') && !back) wings(c, X, Y - 32 * sc - bob, g('umay'), s.t, sc);

  // silah açısı
  let wa = s.face, off = 13, armed = s.mode !== 'none' || s.atk >= 0;
  const dirSign = s.step % 2 ? -1 : 1;
  if (s.mode === 'arc') {
    const k = s.atk, w = s.wind;
    const rel = k < w ? -0.5 - 0.22 * ease(k / w) : -0.72 + 1.3 * ease((k - w) / 0.26);
    wa = s.face + rel * Math.min(s.arc, 3.6) * dirSign; off = 15;
  } else if (s.mode === 'smash') { const k = s.atk, w = s.wind; wa = k < w ? -1.57 - flip * 0.7 * ease(k / w) : s.face; off = k < w ? 6 : 20; }
  else if (s.mode === 'aim') { const k = s.atk, w = s.wind, up = s.step === 2 && k < w; wa = up ? -1.57 - flip * 0.6 * ease(k / w) : s.face; off = up ? 6 : k < w ? 4 : 18 - 12 * ease((k - w) / 0.6); }
  else if (s.mode === 'spin') wa = s.face + s.atk * 6.283 * 1.6;
  else if (s.mode === 'charge') wa = -1.57 - flip * (0.5 + Math.sin(s.t * 40) * 0.04 * s.atk);
  else if (s.mode === 'cast') { wa = -1.57; off = 8; }
  const staff = s.weapon === 'asa';
  if (!armed && staff) { wa = -1.57 - flip * 0.24 + sway * 0.07; off = 10; } else if (!armed) { wa = flip > 0 ? 2.35 - sway * 0.25 : 0.79 + sway * 0.25; off = 10; }
  const vx = Math.cos(wa), vy = armed ? Math.sin(wa) * (s.mode === 'charge' || s.mode === 'cast' ? 1 : SQ) : Math.sin(wa);
  const hx = armed ? vx * off : flip * (staff ? -15 : -10) + sway * 3, hy = -24 + (armed ? vy * off * 0.8 : 4);
  const wp = weaponPart(s.weapon, L), wr = Math.atan2(vy, vx);
  const weaponBehind = armed ? vy < -0.25 : !back;

  const drawArm = (hand: 1 | -1, tx: number, ty: number): void => {
    const x0 = hand * 9, y0 = -30;
    c.strokeStyle = INK; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + tx) / 2 + hand * 3, (y0 + ty) / 2 + 4, tx, ty); c.stroke();
    c.strokeStyle = fl > 0 ? '#fff' : L.cloth; c.lineWidth = 5; c.stroke(); dot(c, tx, ty, 3.2, fl > 0 ? '#fff' : L.trim);
  };
  const drawWeapon = (): void => {
    if (!s.armed) return;
    put(c, wp, hx, hy, wr, 1, vx < 0 ? -1 : 1, fl);
    if (staff) { c.globalCompositeOperation = 'lighter'; glow(c, hx + Math.cos(wr) * 50, hy + Math.sin(wr) * 50, (armed ? 26 : 15) + Math.sin(s.t * 7) * 2, L.eye, armed ? 0.95 : 0.6); c.globalCompositeOperation = 'source-over'; }
    if (s.weapon === 'hancer') { const b = armed ? s.face - (wa - s.face) * 0.7 : 0; const ox = armed ? Math.cos(b) * 12 : flip * 11, oy = -24 + (armed ? Math.sin(b) * 9 : 4), r2 = armed ? Math.atan2(Math.sin(b) * SQ, Math.cos(b)) : flip > 0 ? 0.9 : 2.24; put(c, wp, ox, oy, r2, 1, Math.cos(r2) < 0 ? -1 : 1, fl); }
  };

  if (cape && !back) cape.draw(c, L, sc, g('od'), s.t, fl);
  c.save(); c.translate(X, Y - bob * sc + breathe * 0.4); c.rotate(lean); c.scale(sx, sy);
  // bacaklar
  for (const k of [-1, 1]) {
    const st = Math.sin(s.phase + (k > 0 ? 0 : Math.PI)) * s.run, fx = k * 5 + st * 9 * Math.cos(s.face), fy = -1 + bob - Math.max(0, st) * 5;
    c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.moveTo(k * 5, -14); c.lineTo(fx, fy); c.stroke();
    c.strokeStyle = fl > 0 ? '#fff' : L.cloth2; c.lineWidth = 5.6; c.stroke(); c.strokeStyle = fl > 0 ? '#fff' : L.bone2; c.lineWidth = 5.6; c.beginPath(); c.moveTo(fx - 1, fy); c.lineTo(fx + flip * 3, fy); c.stroke();
  }
  if (weaponBehind) { drawWeapon(); drawArm(1, hx * 0.92, hy); }
  put(c, body(L), 0, -10, 0, 1 + s.squash * 0.05, 1, fl);
  if (g('ayaz')) crystals(c, g('ayaz'), s.t);
  put(c, head(L, back), sway * 0.8, -42 + breathe * 0.5, lean * -0.4 + sway * 0.05, flip, 1, fl);
  if (g('ulgen')) arcs(c, g('ulgen'), s.t);
  if (!weaponBehind) { drawArm(1, hx * 0.92, hy); drawWeapon(); }
  c.restore();
  if (cape && back) cape.draw(c, L, sc, g('od'), s.t, fl);
  if (g('umay') && back) wings(c, X, Y - 32 * sc - bob, g('umay'), s.t, sc);
}

function arcs(c: Ctx, n: number, t: number): void {
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  const f = Math.floor(t * 18), k = Math.min(5, n);
  const h = (i: number) => { const v = Math.sin((f + i) * 91.7) * 43758.5; return v - Math.floor(v); };
  for (let a = 0; a < Math.min(3, 1 + (k >> 1)); a++) {
    const y = -78 - a * 5 + h(a) * 3;
    c.beginPath(); c.moveTo(-14, y); for (let i = 1; i < 6; i++) c.lineTo(-14 + i * 4.7, y + (h(i + a * 9) - 0.5) * (9 + k * 1.6)); c.lineTo(14, y);
    c.strokeStyle = 'rgba(143,211,255,.55)'; c.lineWidth = 4 + k * 0.4; c.stroke(); c.strokeStyle = '#eefaff'; c.lineWidth = 1.4; c.stroke();
  }
  glow(c, 0, -80, 16 + k * 5, '#8fd3ff', 0.5 + h(3) * 0.3); c.restore();
}
function crystals(c: Ctx, n: number, t: number): void {
  const s = 0.7 + Math.min(5, n) * 0.16;
  for (const k of [-1, 1]) {
    const p = part('cry', 34, 40, 17, 34, (q) => { ink(q, 'M-9 2L-12-12L-7-17L-3 0Z', '#eefcff', '#6fb7d8', '#ffffff', -18, 2, 1.8); ink(q, 'M3 2L8-14L13-10L10 2Z', '#eefcff', '#6fb7d8', '#ffffff', -14, 2, 1.8); ink(q, 'M-5 3L-3-24L2-30L6-20L5 3Z', '#ffffff', '#7cc4e6', '#ffffff', -30, 3, 1.8); });
    put(c, p, k * 12, -36, k * 0.5, s * k, s);
  }
  c.globalCompositeOperation = 'lighter'; glow(c, -13, -46, 12 * s, '#d6f4ff', 0.35 + Math.sin(t * 3) * 0.1); glow(c, 13, -46, 12 * s, '#d6f4ff', 0.35 + Math.cos(t * 3) * 0.1); c.globalCompositeOperation = 'source-over';
}
function swirl(c: Ctx, x: number, y: number, n: number, t: number, sc: number): void {
  c.save(); c.translate(x, y); c.scale(sc, sc * 0.42); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  const k = Math.min(5, n);
  for (let i = 0; i < 2 + k; i++) { const a = t * (7 + i) + i * 2.1, r = 12 + i * 5; c.strokeStyle = `rgba(125,255,184,${0.75 - i * 0.07})`; c.lineWidth = 3.4 - i * 0.25; c.beginPath(); c.arc(0, -i * 3, r, a, a + 2.1); c.stroke(); }
  c.restore();
}
function wings(c: Ctx, x: number, y: number, n: number, t: number, sc: number): void {
  const k = 0.62 + Math.min(5, n) * 0.13, flap = Math.sin(t * 4) * 0.1;
  const p = part('wing', 74, 74, 8, 50, (q) => {
    for (let i = 0; i < 6; i++) { q.save(); q.rotate(-1.15 + i * 0.36); const g = q.createLinearGradient(0, 0, 58, 0); g.addColorStop(0, 'rgba(255,240,250,.9)'); g.addColorStop(0.5, 'rgba(255,179,230,.75)'); g.addColorStop(1, 'rgba(255,140,220,0)'); q.fillStyle = g; const l = 58 - i * 5; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(l * 0.5, -9, l, 0); q.quadraticCurveTo(l * 0.5, 7, 0, 0); q.fill(); q.restore(); }
  });
  c.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) put(c, p, x + s * 5 * sc, y, s * flap, s * k * sc, k * sc);
  glow(c, x, y, 30 * k * sc, '#ffb3e6', 0.4); c.globalCompositeOperation = 'source-over';
}
export function ghostPart(color: string): Part {
  return part('gh' + color, 80, 104, 40, 96, (c) => {
    c.fillStyle = color; c.fill(new Path2D('M-16 0C-15-14-12-30-11-40C-13-50-12-58-6-61C-12-66-18-72-18-80C-14-78-8-72-4-63H4C8-72 14-78 18-80C18-72 12-66 6-61C12-58 13-50 11-40C12-30 15-14 16 0Z'));
  });
}
