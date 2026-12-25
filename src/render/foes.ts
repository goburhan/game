import { TUNE } from '../data/tuning';
import type { Enemy } from '../sim/types';
import { drawKenevir } from './leaf';
import { INK, dot, eye, glow, ink, line, part, put, shadow, type Ctx } from './sprites';

const SQ = TUNE.squash;
/** Her düşmanın kenar ışığı; siluetler bununla ayrışır. */
export const FOE_COLOR: Record<string, string> = {
  kormos: '#c06a78', cor: '#e0583a', hortlak: '#9fc070', kozcu: '#ffb45a', boynuzlu: '#e0a860', balbal: '#a8d8c8', albasti: '#e6d2ff', kuzgun: '#8fb0ff', davulcu: '#f0cf72', yarik: '#f07ad0', kukla: '#9a8fd0',
  golge: '#d58cff', ikiz: '#d58cff', tepegoz: '#ffb070', kenevir: '#b4f05a', yelbegen: '#9fe07a', erlik: '#c9a0ff',
};
const P = {
  kBody: () => part('kb', 46, 46, 23, 32, (c) => { ink(c, 'M-13 8C-20-4-15-24 0-26S20-6 13 8C8 13-8 13-13 8Z', '#4a1f28', '#14070c', '#d07a80', -26, 12); line(c, 'M-7-10l4 4 3-5 3 5 4-4M-6 0h12', '#c8705e', 1.8); }),
  kHead: () => part('kh', 54, 46, 27, 30, (c) => { ink(c, 'M-9-13C-15-17-20-18-22-27C-15-25-9-23-5-17ZM9-13C15-17 20-18 22-27C15-25 9-23 5-17Z', '#e8d6c8', '#8a6a70', '#ffffff', -27, -12, 2.2); ink(c, 'M-13-4C-14-15-7-18 0-18S14-15 13-4C10 4 6 9 0 9S-10 4-13-4Z', '#5c2630', '#1c0a10', '#e08a88', -18, 9); eye(c, -5, -4, 2.8, '#ffd23f'); eye(c, 5, -4, 2.8, '#ffd23f'); line(c, 'M-6 3l2 2 2-2 2 2 2-2 2 2 2-2', '#fff', 1.4); }),
  claw: () => part('kc', 40, 26, 6, 13, (c) => { ink(c, 'M-2-4C8-6 16-4 22-6L30-9L25-2L32-1L25 3L29 8L20 5C14 6 6 6-2 4Z', '#4a1f28', '#14070c', '#d07a80', -8, 8, 2.2); }),
  cBody: () => part('cb', 44, 32, 22, 24, (c) => { ink(c, 'M-14 4C-19-6-10-17 0-17S17-9 15 3C8 8-8 8-14 4Z', '#4a1c1a', '#140608', '#d86a50', -17, 7, 2.2, 1.8); ink(c, 'M-8-13l-3-8 7 5ZM0-16l1-8 5 7Z', '#c8b49a', '#5a443c', '#fff0d8', -24, -12, 1.4, 1); line(c, 'M2 0l3 3 3-3 3 3 2-3', '#f4e2cc', 1.6); eye(c, 1, -7, 2, '#ff6a3a'); eye(c, 8, -7, 2, '#ff6a3a'); }),
  cLeg: () => part('cl', 18, 18, 4, 4, (c) => { ink(c, 'M-2-2L5-4L11 9L7 8L3 2L-1 3Z', '#4a1c1a', '#140608', '#b85a48', -4, 9, 1.6, 1); }),
  hBody: () => part('hb', 56, 60, 28, 46, (c) => { ink(c, 'M-12 6C-17-10-20-30-9-37C-2-41 12-40 15-31C18-20 13-6 14 6L8 1L4 8L-1 2L-6 9Z', '#4c5240', '#14160f', '#b8c890', -40, 9, 2.6, 2); line(c, 'M-8-26C-2-22 5-22 11-27M-9-19C-2-15 5-15 11-20M-8-12C-2-8 4-8 10-13', '#c8bfa0', 2.4); line(c, 'M2-32V-8', '#8a8468', 2); line(c, 'M-15-6l6 4M-14 2l7 1', '#2a0808', 3); }),
  hHead: () => part('hh', 44, 44, 20, 30, (c) => { ink(c, 'M-11-4C-13-17-5-23 3-22S15-14 13-3C12 2 9 3 9 7L4 5L1 9L-3 5L-6 6C-7 1-10 0-11-4Z', '#9aa07c', '#3c4030', '#e4ecc0', -22, 9, 2.4, 1.8); dot(c, 0, -7, 4, INK); dot(c, 9, -7, 3.6, INK); eye(c, 0, -7, 1.8, '#b8ff7a'); eye(c, 9, -7, 1.7, '#b8ff7a'); line(c, 'M-1 2l2 2 2-2 2 2 2-2 2 2', '#e8dfc4', 1.5); line(c, 'M-8-15l5 3', '#4a1010', 2.4); }),
  hArm: () => part('ha', 44, 24, 6, 11, (c) => { ink(c, 'M-2-4C8-6 18-5 26-4L34-8L31-2L36-1L31 2L33 7L24 3C14 5 6 5-2 4Z', '#7c8464', '#2c3022', '#c8d49c', -8, 7, 2, 1.4); }),
  zBody: () => part('zb', 50, 60, 25, 50, (c) => { ink(c, 'M-11-38C-15-22-20-8-18 4C-12 0-9 7-4 3C0 8 5 7 7 2C11 7 16 2 18 4C20-8 15-22 11-38Z', '#5a3420', '#1f0f12', '#ffcf8a', -38, 6); line(c, 'M-12-14h24M-14-6h28', '#ff9a3a', 1.8); for (let i = -2; i < 3; i++) dot(c, i * 5, -10, 1.4, '#ffd98a'); }),
  zHead: () => part('zh', 44, 44, 22, 30, (c) => { ink(c, 'M-12-3C-13-13-7-17 0-17S13-13 12-3C10 4 8 9 0 9S-10 4-12-3Z', '#efe0cc', '#9a7a68', '#ffffff', -17, 9); dot(c, -5, -4, 3.6, INK); dot(c, 5, -4, 3.6, INK); eye(c, -5, -4, 1.7, '#ffb347'); eye(c, 5, -4, 1.7, '#ffb347'); line(c, 'M-4 4v3M0 4v4M4 4v3', INK, 1.4); }),
  bBody: () => part('bb', 92, 62, 46, 44, (c) => { ink(c, 'M-34 4C-40-14-30-32-6-34C14-38 34-28 36-10C38 4 26 10 10 10H-20C-28 10-33 8-34 4Z', '#6a4632', '#24141a', '#f3c890', -36, 10, 3); line(c, 'M-22-18l8 8-8 8M-8-20l9 10-9 10M8-20l8 10-8 9', '#f0b45a', 2.2); }),
  bHead: () => part('bh', 76, 62, 30, 34, (c) => { ink(c, 'M-4-12C-16-20-20-30-14-32C-6-24 4-22 8-14ZM10-14C12-26 26-32 42-30C34-24 26-18 20-10Z', '#f7ead2', '#a88a68', '#ffffff', -32, -10, 2.4); ink(c, 'M-10-8C-6-18 12-20 22-12C32-6 34 6 26 12C16 16-4 14-10 6Z', '#7a5238', '#2e1a1e', '#ffd9a0', -18, 14, 2.8); eye(c, 14, -3, 2.9, '#ffd23f'); dot(c, 27, 5, 1.8, INK); line(c, 'M20 10h8', INK, 2); }),
  hoof: () => part('hf', 16, 26, 8, 4, (c) => { ink(c, 'M-4-2H4L5 14H-5Z', '#4a2e28', '#171016', '#c99a70', -2, 14, 2.2); }),
  stone: () => part('st', 66, 92, 33, 82, (c) => { ink(c, 'M-22 4C-28-22-26-52-20-66C-14-78 14-78 20-66C26-52 28-22 22 4C12 9-12 9-22 4Z', '#6f9c94', '#1c3a40', '#e4fff2', -76, 8, 3.2); line(c, 'M-12-56c5-4 9-4 11 0M1-56c3-4 7-4 11 0M0-56v11l-4 3M-7-36c4 3 10 3 14 0', '#0d2026', 2.8); eye(c, -6, -52, 2.2, '#ffe08a'); eye(c, 6, -52, 2.2, '#ffe08a'); line(c, 'M-20-22C-10-14 10-14 20-22M-7-14v12h14v-12', '#e8c46a', 2.4); line(c, 'M14-70l-5 12 6 8-7 12', 'rgba(232,196,106,.7)', 1.6); }),
  fist: () => part('fi', 30, 30, 15, 15, (c) => { ink(c, 'M-10-6C-6-12 6-12 10-6C13 2 9 10 0 10S-13 2-10-6Z', '#7fb0a6', '#23484c', '#eafff6', -11, 10, 2.6); line(c, 'M-4-9v7M2-9v7', '#0d2026', 1.6); }),
  aBody: () => part('ab', 54, 82, 27, 72, (c) => { ink(c, 'M-8-56C-14-36-20-12-22 6C-15 1-12 9-7 4C-3 10 3 10 6 4C11 9 16 2 22 6C20-12 14-36 8-56Z', '#8d6fb5', '#1d1230', '#f6eaff', -56, 8); line(c, 'M-12-20C-4-16 4-16 12-20M-15-8C-5-4 5-4 15-8', '#f0c8ff', 1.8); }),
  aHead: () => part('ah', 58, 80, 29, 26, (c) => { ink(c, 'M-13-2C-15-15-8-20 0-20S15-15 13-2C15 14 21 28 17 46C12 36 13 26 9 14C4 18-4 18-9 14C-13 26-12 36-17 46C-21 28-15 14-13-2Z', '#d9c8ee', '#4a3268', '#ffffff', -20, 46, 2.6); c.fillStyle = '#120a1e'; c.beginPath(); c.ellipse(0, 0, 7, 9, 0, 0, 6.284); c.fill(); eye(c, -3, -1, 2.1, '#ffe08a'); eye(c, 3, -1, 2.1, '#ffe08a'); }),
  rBody: () => part('rb', 36, 26, 18, 13, (c) => { ink(c, 'M-14 2C-8-7 4-8 10-3L17 0L10 3C4 8-8 7-14 2Z', '#3f5590', '#10152c', '#b9ccff', -8, 7, 2); eye(c, 8, -1, 1.6, '#ffe08a'); }),
  rWing: () => part('rw', 34, 26, 4, 20, (c) => { ink(c, 'M-2 0C6-14 16-18 27-15L22-10L25-7L18-5L20-1L12 0L8 4Z', '#34477c', '#0e1228', '#b9ccff', -18, 4, 1.8); }),
  dBody: () => part('db', 62, 60, 31, 48, (c) => { ink(c, 'M-19 4C-28-12-20-36 0-37S28-12 19 4C12 9-12 9-19 4Z', '#5a3038', '#180a10', '#e0a08e', -37, 8, 2.8); line(c, 'M-18-4C-8 2 8 2 18-4', '#f0cf72', 2.6); }),
  drum: () => part('dr', 52, 52, 26, 26, (c) => { ink(c, 'M0-21A21 21 0 1 0 .1-21Z', '#f4dfb4', '#b98a4a', '#ffffff', -21, 21, 3); line(c, 'M0-19V19M-19 0H19', '#8a3a4a', 2.4); line(c, 'M-10-10l4 4M10-10l-4 4M-10 10l4-4M10 10l-4-4', '#3a5a8a', 2.6); c.strokeStyle = '#7a4a2a'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 20, 0, 6.284); c.stroke(); }),
  maw: () => part('mw', 84, 56, 42, 34, (c) => { ink(c, 'M-34 4C-36-10-20-18 0-18S36-10 34 4C30 14 14 18 0 18S-30 14-34 4Z', '#6a2a5e', '#200a22', '#ffb0e6', -18, 18, 3); c.fillStyle = '#12040f'; c.beginPath(); c.ellipse(0, 0, 25, 12, 0, 0, 6.284); c.fill(); c.fillStyle = '#fbe9f4'; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.284, x = Math.cos(a) * 25, y = Math.sin(a) * 12; c.beginPath(); c.moveTo(x - 4 * Math.sin(a) - 2, y + 2); c.lineTo(x * 0.6, y * 0.55); c.lineTo(x + 4 * Math.sin(a) + 2, y - 2); c.fill(); } }),
  tend: () => part('tn', 26, 60, 13, 54, (c) => { ink(c, 'M-6 4C-10-14 4-24-4-46C6-38 12-20 6 4Z', '#8a3a78', '#2a0e2a', '#ffc0ea', -46, 4, 2.2); dot(c, 0, -12, 2, '#ffd0f0'); dot(c, 1, -24, 1.6, '#ffd0f0'); }),
  doll: () => part('do', 44, 66, 22, 60, (c) => { ink(c, 'M-8-34L-18-26L-17-21L-7-25L-10 0L-3 2L0-10L3 2L10 0L7-25L17-21L18-26L8-34Z', '#6a5fae', '#231c4a', '#d8d0ff', -34, 2, 2.2); ink(c, 'M-9-42C-9-52 9-52 9-42S-9-32-9-42Z', '#8378c8', '#352c66', '#e6e0ff', -52, -34, 2.2); line(c, 'M-5-44l4 4M-1-44l-4 4M1-44l4 4M5-44l-4 4M-6-22h12M-5-16h10', '#efeaff', 1.6); }),
};

const ICE = () => part('ice', 80, 96, 40, 84, (c) => { c.globalAlpha = 0.8; ink(c, 'M-24 6L-32-20L-24-54L-8-74L12-70L28-48L31-16L22 6Z', 'rgba(230,250,255,.72)', 'rgba(110,190,230,.62)', '#ffffff', -74, 6, 2); line(c, 'M-24-54L-6-34L-10 4M12-70L8-40L28-48M8-40L20-8', 'rgba(255,255,255,.85)', 1.8); });


/** Düşmanı çizer. (x, y) dünya konumudur; kuklalar hazır parçalardan kurulur. */
export function drawFoe(c: Ctx, e: Enemy, x: number, y0: number, time: number): void {
  if (e.hidden) return;
  const y = y0 * SQ, col = FOE_COLOR[e.kind] ?? '#fff', fl = e.flash > 0 ? 1 : 0;
  const big = e.elite ? 1.28 : 1, face = Math.cos(e.face) < 0 ? -1 : 1;
  const wind = e.state === 'windup' ? Math.min(1, e.t / (e.dur || 1)) : 0;
  const sq = e.squash, frozen = e.frozen > 0;
  const T = frozen ? 0 : time + e.id * 1.7, hop = e.moving && !frozen ? 1 : 0;
  let al = 1;
  if (e.spawnT > 0) return;
  if (e.state === 'vanish') al = Math.max(0, 1 - e.t / 0.35);
  if (e.age < 0.9 && !e.boss) al *= Math.min(1, 0.35 + e.age);
  c.globalAlpha = al;
  if (!e.flying) shadow(c, x, y + 1, e.r * 1.25); else shadow(c, x, y + 2, e.r, 0.35);
  if (e.elite) { c.save(); c.translate(x, y); c.scale(1, 0.45); c.strokeStyle = '#ffe28a'; c.lineWidth = 3.4; c.setLineDash([8, 6]); c.lineDashOffset = -time * 24; c.beginPath(); c.arc(0, 0, e.r + 10, 0, 6.284); c.stroke(); c.setLineDash([]); c.restore(); }
  c.globalCompositeOperation = 'lighter'; glow(c, x, y - 20 * big, 40 * big, col, 0.1 + wind * 0.35); c.globalCompositeOperation = 'source-over';
  c.save();
  const jit = wind > 0.55 ? Math.sin(time * 70) * 1.3 : e.stun > 0 ? Math.sin(time * 30) * 1.2 : 0;
  c.translate(x + jit, y);
  c.scale(big * (1 + sq * 0.26 - wind * 0.08), big * (1 - sq * 0.24 + wind * 0.1));
  switch (e.kind) {
    case 'kormos': {
      const w = Math.sin(T * 12) * hop, lunge = e.state === 'recover' ? Math.max(0, 1 - e.t * 4) : 0;
      c.rotate(face * (0.12 * hop + lunge * 0.3 - wind * 0.25));
      for (const k of [-1, 1]) put(c, P.hoof(), k * 6 + w * k * 5, -9 - Math.max(0, w * k) * 4, w * k * 0.4, 0.8, 0.8, fl);
      put(c, P.claw(), -9 * face, -17, face > 0 ? 2.4 - wind * 1.4 - lunge * 2 : 0.7 + wind * 1.4 + lunge * 2, 0.9, face, fl);
      put(c, P.kBody(), 0, -12 + Math.abs(w) * -2, w * 0.08, 1, 1, fl);
      put(c, P.kHead(), face * 3, -34 - Math.abs(w) * 2, face * 0.1 - wind * face * 0.2, 1, 1, fl);
      put(c, P.claw(), 9 * face, -18, face > 0 ? 0.6 - wind * 2.2 + lunge * 1.2 : 2.5 + wind * 2.2 - lunge * 1.2, 1, face, fl);
      break;
    }
    case 'cor': {
      const w = Math.sin(T * 20) * hop, up = Math.abs(w) * 3 + wind * 5;
      c.rotate(face * (0.1 * hop - wind * 0.35));
      for (const [a, k] of [[-9, 1], [-3, -1], [5, 1], [10, -1]] as const) put(c, P.cLeg(), a * face, -4 - Math.max(0, w * k) * 4, w * k * 0.6, face, 1, fl);
      put(c, P.cBody(), 0, -7 - up, w * 0.06, face, 1, fl);
      break;
    }
    case 'hortlak': {
      const w = Math.sin(T * 6) * hop, st = e.state === 'recover' ? Math.max(0, 1 - e.t * 4) : 0;
      c.rotate(face * (0.14 + w * 0.05 - wind * 0.3 + st * 0.35));
      for (const k of [-1, 1]) put(c, P.hoof(), k * 6 + w * k * 5, -9 - Math.max(0, w * k) * 3, w * k * 0.3, 0.85, 0.8, fl);
      put(c, P.hArm(), -5 * face, -34, face > 0 ? 0.5 - wind * 1.7 + st : Math.PI - 0.5 + wind * 1.7 - st, 0.95, face, fl);
      put(c, P.hBody(), 0, -8, w * 0.06, face, 1, fl); put(c, P.hHead(), face * 4, -44, face * 0.12 + Math.sin(T * 2.3) * 0.1, face, 1, fl);
      put(c, P.hArm(), 6 * face, -31, face > 0 ? 0.15 - wind * 2 + st * 0.8 : Math.PI - 0.15 + wind * 2 - st * 0.8, 1, face, fl);
      break;
    }
    case 'kozcu': {
      const h = Math.sin(T * 3) * 3;
      put(c, P.zBody(), 0, -6 + h, Math.sin(T * 2) * 0.05, 1, 1, fl);
      put(c, P.zHead(), face * 2, -46 + h, face * 0.08, face, 1, fl);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const q = (T * 1.8 + i * 0.25) % 1; glow(c, Math.sin(T * 7 + i) * 3, -62 + h - q * 18, 11 * (1 - q) + 2, i % 2 ? '#ffd86a' : '#ff9a3a', 0.9); }
      glow(c, face * 19, -28 + h, 9 + wind * 18, '#ffb347', 0.7 + wind * 0.3); c.globalCompositeOperation = 'source-over';
      dot(c, face * 19, -28 + h, 3 + wind * 4, '#fff0c0');
      break;
    }
    case 'boynuzlu': {
      const ch = e.state === 'charge', w = Math.sin(T * (ch ? 26 : 9)) * hop;
      for (const [a, k] of [[-24, 1], [-14, -1], [14, 1], [24, -1]] as const) put(c, P.hoof(), a * face + w * k * 7, -14 - Math.max(0, w * k) * 4, w * k * 0.5, 1.1, 1.1, fl);
      put(c, P.bBody(), 0, -18 + Math.abs(w) * -2, face * (ch ? 0.1 : -wind * 0.12), face, 1, fl);
      put(c, P.bHead(), face * 24, -26 + wind * 8 + (ch ? 7 : 0), face * (0.1 + wind * 0.4 + (ch ? 0.35 : 0)), face, 1, fl);
      if (e.stun > 0.3) for (let i = 0; i < 3; i++) { const a = T * 5 + i * 2.1; dot(c, face * 24 + Math.cos(a) * 16, -60 + Math.sin(a) * 5, 2.6, '#ffe28a'); }
      break;
    }
    case 'balbal': {
      const w = Math.sin(T * 5) * hop, slam = e.state === 'recover' ? Math.max(0, 1 - e.t * 3) : 0, up = wind * 30 - slam * 24;
      put(c, P.stone(), 0, -2, w * 0.07, 1, 1, fl);
      put(c, P.fist(), -29, -28 - up, 0, 1.1, 1.1, fl); put(c, P.fist(), 29, -28 - up, 0, -1.1, 1.1, fl);
      if (wind > 0) { c.globalCompositeOperation = 'lighter'; glow(c, -29, -28 - up, 22 * wind, '#ffd08a', 0.7); glow(c, 29, -28 - up, 22 * wind, '#ffd08a', 0.7); c.globalCompositeOperation = 'source-over'; }
      break;
    }
    case 'albasti': {
      const h = Math.sin(T * 2.4) * 3, st = e.state === 'recover' ? Math.max(0, 1 - e.t * 4) : 0;
      put(c, P.aBody(), 0, -6 + h, Math.sin(T * 1.7) * 0.05, 1, 1, fl);
      put(c, P.claw(), -9, -44 + h, Math.PI - 0.5 + wind * 1.4 - st * 1.6, 1.15, -1, fl); put(c, P.claw(), 9, -44 + h, 0.5 - wind * 1.4 + st * 1.6, 1.15, 1, fl);
      put(c, P.aHead(), face * 2, -62 + h, face * 0.08 + Math.sin(T * 1.7) * 0.05, 1, 1, fl);
      break;
    }
    case 'kuzgun': {
      const f = Math.sin(T * (e.state === 'charge' ? 6 : 15)), h = -30 + Math.sin(T * 3) * 4 + (e.state === 'charge' ? 14 : 0);
      put(c, P.rWing(), -2 * face, h - 2, (-0.5 - f * 0.7) * face, -0.95 * face, 0.95, fl);
      put(c, P.rBody(), 0, h, 0, face, 1, fl); put(c, P.rWing(), 0, h - 2, (-0.2 + f * 0.7) * face, 1.05 * face, 1.05, fl);
      break;
    }
    case 'davulcu': {
      const w = Math.sin(T * 7) * hop, d = e.state === 'drum' ? Math.abs(Math.sin(e.t * 12)) : 0;
      for (const k of [-1, 1]) put(c, P.hoof(), k * 9 + w * k * 5, -9 - Math.max(0, w * k) * 4, 0, 1, 0.8, fl);
      put(c, P.dBody(), 0, -8, w * 0.05, 1, 1, fl); put(c, P.kHead(), 0, -47, w * 0.05, 0.95, 0.95, fl);
      put(c, P.drum(), face * 20, -26, d * 0.12, 1 + d * 0.08, 1 + d * 0.08, fl);
      put(c, P.claw(), -6 * face, -32, face > 0 ? 0.1 - d : Math.PI - 0.1 + d, 1, face, fl);
      break;
    }
    case 'yarik': {
      const o = 1 + wind * 0.35 + Math.sin(T * 2) * 0.05;
      put(c, P.tend(), -30, 4, -0.4 + Math.sin(T * 2.2) * 0.2, 1, 1, fl); put(c, P.tend(), 31, 4, 0.4 + Math.cos(T * 2) * 0.2, -1, 1, fl);
      put(c, P.maw(), 0, -4, 0, 1, o, fl);
      c.globalCompositeOperation = 'lighter'; glow(c, 0, -6, 24 + wind * 16, '#ff8ade', 0.5 + wind * 0.5); c.globalCompositeOperation = 'source-over';
      if (wind > 0) for (let i = 0; i < 3; i++) dot(c, (i - 1) * 10, -8 - wind * 12, 4 * wind, '#ffd0f0');
      break;
    }
    case 'kukla': c.globalAlpha = al * 0.92; put(c, P.doll(), 0, -2, Math.sin(T * 3) * 0.08, 1, 1, fl); break;
    default: break;
  }
  c.restore();
  if (frozen) { const s = Math.max(0.55, (e.r * big) / 22); put(c, ICE(), x, y + 2, 0, s, s * (e.kind === 'balbal' || e.kind === 'albasti' ? 1.2 : 0.95)); }
  c.globalAlpha = 1;
  if (!e.boss) overlay(c, e, x, y, time, big);
}

const TALL: Record<string, number> = { kormos: 62, cor: 32, hortlak: 74, kozcu: 74, boynuzlu: 66, balbal: 90, albasti: 90, kuzgun: 50, davulcu: 78, yarik: 46, kukla: 62, ikiz: 96 };
export function overlay(c: Ctx, e: Enemy, x: number, y: number, t: number, big: number): void {
  const top = y - (TALL[e.kind] ?? 70) * big;
  if (e.burn > 0) flames(c, x, y - e.r * 0.8, e.r, e.burn, t + e.id);
  if (e.shield > 0) { c.strokeStyle = '#ffe9a8'; c.lineWidth = 2.4; c.fillStyle = 'rgba(255,233,168,.12)'; c.beginPath(); c.ellipse(x, y - 22 * big, e.r * 1.6, 34 * big, 0, 0, 6.284); c.fill(); c.stroke(); }
  if (e.chill > 0 && e.frozen <= 0) flakes(c, x, top - 8, e.chill);
  if (e.shock > 0 && Math.sin(t * 40 + e.id) > 0.4) { c.strokeStyle = '#d8f2ff'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 8, y - 34); c.lineTo(x - 1, y - 24); c.lineTo(x - 5, y - 18); c.lineTo(x + 7, y - 6); c.stroke(); }
  if ((e.hp < e.maxHp || e.elite) && !e.dummy && e.kind !== 'kuzgun' && e.kind !== 'cor') {
    const w = 16 + e.r * 1.1 * big;
    c.fillStyle = 'rgba(5,3,10,.8)'; c.fillRect(x - w / 2 - 1.5, top - 1.5, w + 3, 6); c.fillStyle = e.elite ? '#ffe28a' : '#efe6ff'; c.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.maxHp), 3);
    if (e.elite) { c.fillStyle = '#ffe28a'; c.beginPath(); c.moveTo(x - 7, top - 5); c.lineTo(x - 7, top - 13); c.lineTo(x - 3, top - 9); c.lineTo(x, top - 15); c.lineTo(x + 3, top - 9); c.lineTo(x + 7, top - 13); c.lineTo(x + 7, top - 5); c.fill(); }
  }
}
export function flames(c: Ctx, x: number, y: number, r: number, n: number, t: number): void {
  c.globalCompositeOperation = 'lighter';
  const k = Math.min(6, 2 + Math.ceil(n / 3));
  for (let i = 0; i < k; i++) { const q = (t * 1.7 + i / k) % 1; glow(c, x + Math.sin(i * 2.4 + t * 2) * r * 0.8, y - q * 34, (8 + Math.min(n, 12) * 0.5) * (1 - q * 0.8), i % 2 ? '#ffcf5a' : '#ff9a2e', 0.85 * (1 - q * 0.4)); }
  c.globalCompositeOperation = 'source-over';
}
export function flakes(c: Ctx, x: number, y: number, n: number): void {
  c.strokeStyle = '#eafaff'; c.lineWidth = 1.7;
  for (let i = 0; i < n; i++) { const fx = x + (i - (n - 1) / 2) * 9; c.beginPath(); for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3 + 0.5; c.moveTo(fx - Math.cos(a) * 3.6, y - Math.sin(a) * 3.6); c.lineTo(fx + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6); } c.stroke(); }
}

// ───────── Patronlar
/** Tepegöz’ün gözünün kafa parçasındaki yeri. */
const T_EYE = { x: 5, y: -42 };
const B = {
  tBody: () => part('tb', 170, 150, 85, 118, (c) => {
    ink(c, 'M-44 10C-66-14-70-60-52-86C-34-108 34-108 52-86C70-60 66-14 44 10C26 20-26 20-44 10Z', '#4a4058', '#140d1a', '#d8c2e6', -100, 16, 4, 3);
    c.fillStyle = '#b06c50'; c.beginPath(); c.moveTo(-24, -99); c.quadraticCurveTo(0, -62, 24, -99); c.closePath(); c.fill(); line(c, 'M-25-98Q0-60 25-98', '#ffb45a', 3.4);
    line(c, 'M-40-6C-14 8 14 8 40-6', '#ffb45a', 5); c.fillStyle = '#ffb45a'; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * 11 - 5, -10 - Math.abs(i)); c.lineTo(i * 11 + 5, -10 - Math.abs(i)); c.lineTo(i * 11, -22 - Math.abs(i)); c.fill(); }
    line(c, 'M-46-34C-30-26-18-24-8-26M46-34C30-26 18-24 8-26', 'rgba(8,4,12,.6)', 3.4); line(c, 'M-50-72l12 8M50-72l-12 8M-54-56l11 6M54-56l-11 6', '#f7dfc0', 3);
  }),
  /** Sağa dönük dörtte üç yüz: kısa koyu saç, kalın kaş, bıyık ve gür sakal. Göz ayrı çizilir (bkz. T_EYE). */
  tHead: () => part('th', 134, 188, 67, 144, (c) => {
    ink(c, 'M-8-98C-10-116-2-130 12-138C9-124 16-112 14-98Z', '#fbeed6', '#a88868', '#ffffff', -138, -98, 3);
    ink(c, 'M-37-46C-50-58-60-42-52-26C-48-16-40-16-36-22Z', '#d8946e', '#8a4a38', '#ffdcb8', -54, -16, 3); line(c, 'M-43-44C-50-44-50-32-44-28', 'rgba(70,24,20,.75)', 2.6);
    ink(c, 'M-40-46C-42-80-24-94 2-94S45-78 44-48C46-20 40 4 27 17C14 27-10 27-21 17C-36 4-40-18-40-46Z', '#e8a67e', '#a86048', '#ffe6c6', -94, 30, 4, 3);
    c.fillStyle = 'rgba(120,52,44,.42)'; c.beginPath(); c.ellipse(T_EYE.x, T_EYE.y + 1, 29, 23, 0, 0, 6.284); c.fill(); line(c, 'M-17-24C-6-14 16-14 27-24', 'rgba(110,46,40,.6)', 2.6);
    ink(c, 'M-39-38C-42-8-36 14-21 25C-8 34 18 34 29 24C40 13 46-6 44-28C41-14 38-6 32-3C24-9 0-10-7-3C-18 1-27-10-32-38Z', '#4a3024', '#170d0d', '#a87a58', -50, 38, 2.6, 2.4);
    line(c, 'M-34-8l4 9M-28 6l5 8M-17 15l4 8M-3 20l2 8M12 21v8M25 17l-2 7M35 6l-3 8M-36-24l3 8', 'rgba(150,104,74,.6)', 1.8);
    c.fillStyle = '#2a0c10'; c.beginPath(); c.ellipse(14, 9, 14, 5.4, 0, 0, 6.284); c.fill(); line(c, 'M4 13.4C10 16.4 19 16.4 25 13.4', '#c87a68', 3.2);
    c.fillStyle = '#fff3dc'; for (const k of [4, 21]) { c.beginPath(); c.moveTo(k - 2.6, 13); c.lineTo(k + 4.6, 13); c.lineTo(k + 1, 3); c.fill(); }
    ink(c, 'M-9 7C-4-6 8-9 14-4C20-9 33-6 38 6C30 3 21 6 14 3C7 6-1 4-9 7Z', '#5a3c2c', '#241412', '#b58562', -9, 7, 1.6, 1.4);
    ink(c, 'M9-22C4-14 1-8 7-6C11-3 19-3 23-6C29-8 26-14 20-22Z', '#eaa880', '#b86e52', '#ffe6c6', -22, -3, 0.1, 1.6); line(c, 'M5-13C1-8 4-4 9-6M24-13C28-8 25-4 20-6', 'rgba(96,36,32,.85)', 2.4);
    // yanlar kısa kesim, tepe öne ve yana taranmış
    const fade = c.createLinearGradient(0, -78, 0, -26); fade.addColorStop(0, '#33221b'); fade.addColorStop(0.55, 'rgba(60,38,30,.75)'); fade.addColorStop(1, 'rgba(52,33,26,.95)'); c.fillStyle = fade; c.fill(new Path2D('M-40-66C-43-50-42-38-39-26L-31-26C-31-42-28-58-24-74Z'));
    ink(c, 'M-41-62C-47-84-38-104-14-108C-2-116 30-113 42-97C49-90 48-80 44-71C40-80 33-84 24-82C16-90-2-88-10-83C-20-84-26-78-28-69C-32-69-37-66-41-62Z', '#573d2f', '#1c1111', '#b89070', -114, -64, 3.2, 2.6);
    line(c, 'M-34-76C-30-90-20-98-8-101M-22-82C-14-93 0-99 14-101M-4-88C6-97 18-100 30-98M18-86C26-92 34-93 41-89', 'rgba(172,128,96,.6)', 2);
    ink(c, 'M-24-60C-19-73-4-76 5-69C14-76 30-74 37-61C28-66 15-66 5-62C-5-66-15-65-24-60Z', '#3e281f', '#1a0f0e', '#8a6048', -76, -60, 1.6, 1.2);
  }),
  tArm: () => part('ta', 120, 66, 22, 33, (c) => { ink(c, 'M-12-14C14-24 40-20 58-18C74-26 92-16 92 0S74 26 58 18C40 20 14 24-12 14C-18 6-18-6-12-14Z', '#e09c76', '#7a3e30', '#ffe6c6', -24, 24, 4, 3); line(c, 'M34-18v36M42-19v38', '#ffb45a', 3); line(c, 'M74-14c8 2 12 6 12 12M72 0h14', INK, 3); }),
  tLeg: () => part('tl', 48, 54, 24, 10, (c) => { ink(c, 'M-14-6H14L18 34C6 40-12 40-20 34Z', '#4a3c50', '#140d1a', '#c8b0d4', -6, 36, 3.6); line(c, 'M-10 30v5M-2 31v5M6 31v5', '#f7dfc0', 3); }),
  yBody: () => part('ybd', 250, 170, 125, 126, (c) => { ink(c, 'M-74-40C-104-76-116-100-112-118C-92-104-70-84-46-66ZM74-40C104-76 116-100 112-118C92-104 70-84 46-66Z', '#2c6a52', '#0c2a2a', '#c8ffb0', -118, -40, 4, 3); ink(c, 'M-76 14C-100-20-66-70 0-72S100-20 76 14C50 34-50 34-76 14Z', '#3f8a5c', '#0d2c2c', '#d6ffb8', -72, 28, 4.4, 3); line(c, 'M-50 8C-20 22 20 22 50 8M-56-8C-20 8 20 8 56-8M-46-26C-16-12 16-12 46-26', '#e8c46a', 3.4); c.fillStyle = '#e8c46a'; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * 17 - 6, -52 + Math.abs(i) * 6); c.lineTo(i * 17 + 6, -52 + Math.abs(i) * 6); c.lineTo(i * 17, -72 + Math.abs(i) * 6); c.fill(); } }),
  yHead: () => part('yhd', 78, 58, 20, 30, (c) => { ink(c, 'M-6-10C-14-18-16-24-12-26C-4-22 4-20 10-14Z', '#fbeed6', '#a88868', '#ffffff', -26, -10, 2.2); ink(c, 'M-12-8C-2-20 18-18 30-10C44-8 50-2 46 4L22 4C12 14-6 14-12 6Z', '#57a86a', '#14403a', '#e4ffc8', -18, 12, 3); eye(c, 12, -7, 3.4, '#ffd23f'); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(24 + i * 6, 3); c.lineTo(28 + i * 6, 3); c.lineTo(26 + i * 6, 9); c.fill(); } }),
  yJaw: () => part('yjw', 56, 30, 10, 8, (c) => { ink(c, 'M-6-2C6 4 24 2 38 0C34 10 14 14 0 10Z', '#3a7a58', '#0f3030', '#c8ffb0', -4, 12, 2.6); }),
  eBody: () => part('ebd', 120, 160, 60, 138, (c) => { ink(c, 'M-24-104C-34-70-48-30-52 8C-42 0-36 14-26 6C-18 18-8 14 0 8C8 16 20 18 26 6C36 14 44 0 52 8C48-30 34-70 24-104C12-114-12-114-24-104Z', '#3d2a5c', '#0a0512', '#dcc0ff', -108, 14, 4, 3); ink(c, 'M-26-104C-44-106-50-92-46-80C-34-84-24-88-18-96ZM26-104C44-106 50-92 46-80C34-84 24-88 18-96Z', '#5a5468', '#1c1826', '#f4ecff', -106, -80, 3); line(c, 'M0-96V-6M-22-60C-8-52 8-52 22-60M-30-30C-10-20 10-20 30-30', '#c9a0ff', 2.6); c.fillStyle = '#ffd27a'; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * 9 - 4, -40); c.lineTo(i * 9 + 4, -40); c.lineTo(i * 9, -48); c.fill(); } }),
  eHead: () => part('ehd', 104, 104, 52, 76, (c) => { ink(c, 'M-28-24L-38-60L-22-44L-14-70L0-48L14-70L22-44L38-60L28-24Z', '#6a6478', '#15111d', '#ffffff', -70, -24, 3.4, 2.6); ink(c, 'M-20-26C-24-4-16 12 0 14S24-4 20-26C10-32-10-32-20-26Z', '#cbb8d8', '#5a4470', '#ffffff', -30, 14, 3); ink(c, 'M-14 4C-10 26-4 34 0 40C4 34 10 26 14 4C6 10-6 10-14 4Z', '#2a1c3c', '#0a0512', '#c9a0ff', 4, 40, 2.4); c.fillStyle = '#0d0716'; c.beginPath(); c.ellipse(-8, -10, 6, 5, 0.2, 0, 6.284); c.ellipse(8, -10, 6, 5, -0.2, 0, 6.284); c.fill(); eye(c, -8, -10, 2.8, '#ffc34a'); eye(c, 8, -10, 2.8, '#ffc34a'); dot(c, 0, -36, 4, '#ffd27a'); }),
  eScythe: () => part('esc', 190, 100, 40, 62, (c) => { ink(c, 'M-34-3H118V3H-34Z', '#4a3a5c', '#1a1024', '#b8a0d8', -3, 3, 2.6); ink(c, 'M108-6C120-40 96-56 54-54C84-46 98-30 100-4Z', '#efe6ff', '#6a5490', '#ffffff', -56, -2, 3.2); line(c, 'M112-14C110-34 94-46 74-49', '#c9a0ff', 2); }),
  sun: () => part('sun', 180, 180, 90, 90, (c) => { const rr = (a: number, b: number, r0: number, r1: number) => { c.beginPath(); c.arc(0, 0, r1, a, b); c.arc(0, 0, r0, b, a, true); c.closePath(); c.fill(); }; for (let i = 0; i < 12; i++) if (i % 5 !== 2) { c.save(); c.rotate((i / 12) * 6.284); c.fillStyle = 'rgba(255,200,90,.85)'; c.beginPath(); c.moveTo(58, -6); c.lineTo(84, 0); c.lineTo(58, 6); c.fill(); c.restore(); } c.fillStyle = 'rgba(255,214,120,.95)'; rr(0.2, 1.9, 42, 54); rr(2.15, 3.7, 42, 54); rr(4, 5.8, 42, 54); c.fillStyle = 'rgba(255,240,190,.9)'; rr(0.4, 1.5, 32, 36); rr(2.6, 3.9, 32, 36); rr(4.6, 5.6, 32, 36); }),
};
function eyeBall(c: Ctx, x: number, y: number, open: number, tx: number, ty: number, t: number): void {
  c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, 25, 4 + 17 * open, 0, 0, 6.284); c.fill();
  if (open < 0.12) { c.strokeStyle = '#ffcf9a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 19, y); c.quadraticCurveTo(x, y + 6, x + 19, y); c.stroke(); return; }
  c.save(); c.beginPath(); c.ellipse(x, y, 22, 17 * open, 0, 0, 6.284); c.clip();
  c.fillStyle = '#fff8e0'; c.fillRect(x - 30, y - 30, 60, 60); dot(c, x + tx * 7, y + ty * 4, 12, '#3fe0c5'); dot(c, x + tx * 8, y + ty * 5, 6.4, INK); dot(c, x + tx * 8 - 3, y + ty * 5 - 3, 2.4, '#fff'); c.restore();
  c.globalCompositeOperation = 'lighter'; glow(c, x, y, 54 + Math.sin(t * 8) * 6, '#8ffff0', 0.6 * open); c.globalCompositeOperation = 'source-over';
}

export function drawBoss(c: Ctx, e: Enemy, x: number, y0: number, t: number, px: number, py: number): void {
  const y = y0 * SQ, fl = e.flash > 0 ? 0.75 : 0, face = Math.cos(e.face) < 0 ? -1 : 1, w = e.moving ? 1 : 0, k = Math.min(1, e.atkT / (e.dur || 1));
  const jit = e.state === 'roar' ? Math.sin(t * 60) * 2.5 : 0;
  shadow(c, x, y + 3, e.r * 1.5, 0.55);
  c.save(); c.translate(x + jit, y);
  if (e.kind === 'tepegoz') {
    const st = Math.sin(t * 5) * w, slam = e.state === 'slam', tired = e.eye > 0;
    c.scale(1 + e.squash * 0.05, 1 - e.squash * 0.04);
    for (const s of [-1, 1]) put(c, B.tLeg(), s * 24, -32 - Math.max(0, st * s) * 9, st * s * 0.12, s, 1, fl);
    const up = slam ? (k < 0.85 ? -1.3 * k : 0.7) : 0, by = -34 + Math.abs(st) * -3 + (tired ? 8 : 0);
    const armA = (s: 1 | -1): number => { let a = s > 0 ? 1.1 : Math.PI - 1.1; if (slam) a = s > 0 ? up : Math.PI - up; if (e.state === 'throw' && s === face) a = s > 0 ? -1.4 + k * 2.2 : Math.PI + 1.4 - k * 2.2; if (e.state === 'charge') a = s > 0 ? 0.3 : Math.PI - 0.3; return a + st * 0.12; };
    if (e.state !== 'grab') { put(c, B.tArm(), -44, by - 46, armA(-1), 1, -1, fl); put(c, B.tArm(), 44, by - 46, armA(1), 1, 1, fl); }
    put(c, B.tBody(), 0, by, st * 0.04 + (e.state === 'charge' ? face * 0.2 : 0), 1, 1, fl);
    const hy = by - 86 + (tired ? 12 : 0) + Math.sin(t * 2) * 1.5;
    const hr = face * 0.05 + (tired ? Math.sin(t * 3) * 0.1 : 0), ex0 = T_EYE.x * face;
    put(c, B.tHead(), face * 4, hy, hr, face, 1, fl);
    const dx = px - x, dy = py - y0, l = Math.hypot(dx, dy) || 1;
    eyeBall(c, face * 4 + ex0 * Math.cos(hr) - T_EYE.y * Math.sin(hr), hy + ex0 * Math.sin(hr) + T_EYE.y * Math.cos(hr), tired || e.state === 'gaze' ? 1 : 0.05 + 0.16 * Math.max(0, Math.sin(t * 0.9)), dx / l, dy / l, t);
    if (e.state === 'grab') { const a = Math.atan2(Math.sin(e.ang) * SQ, Math.cos(e.ang)), ex = k < 0.9 ? 0.75 : 2.6; put(c, B.tArm(), -44 * face, by - 46, face > 0 ? Math.PI - 1.1 : 1.1, 1, -face, fl); put(c, B.tArm(), Math.cos(a) * 24, by - 40 + Math.sin(a) * 18, a, ex, Math.cos(a) < 0 ? -1.15 : 1.15, fl); }
  } else if (e.kind === 'kenevir') {
    const dx = px - x, dy = py - y0, l = Math.hypot(dx, dy) || 1;
    drawKenevir(c, { x, t, state: e.state, k, face, phase: e.phase, moving: e.moving, flash: fl, lookX: dx / l, lookY: dy / l, squash: e.squash, ang: e.ang });
  } else if (e.kind === 'yelbegen') {
    const br = Math.sin(t * 2) * 0.02;
    if (e.state === 'tail') { const a = e.ang - 1.75 + 3.5 * Math.max(0, (k - 0.6) / 0.4); c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 30; c.beginPath(); c.moveTo(0, -16); c.quadraticCurveTo(Math.cos(a - 0.6) * 110, Math.sin(a - 0.6) * 86 - 10, Math.cos(a) * 205, Math.sin(a) * 160); c.stroke(); c.strokeStyle = '#3f8a5c'; c.lineWidth = 21; c.stroke(); }
    put(c, B.yBody(), 0, -16, 0, 1 + br, 1 - br + e.squash * -0.03, fl);
    const n = e.heads, order = [...Array(n).keys()].sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of order) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0, bx = u * 88, by = -58 + Math.abs(u) * 26;
      let hx = u * 215 + Math.sin(t * 1.6 + i) * 9, hy = -128 + Math.abs(u) * 78 + Math.cos(t * 1.9 + i * 1.3) * 8, open = 0.12;
      const dx = px - x, dy = (py - y0) * SQ, l = Math.hypot(dx, dy) || 1;
      if (e.state === 'bite' && i === Math.min(n - 1, e.n)) { const q = k > 0.72 ? Math.min(1, (k - 0.72) / 0.2) : -k * 0.25, gx = e.tx - x, gy = (e.ty - y0) * SQ - 14; hx += (gx - hx) * q; hy += (gy - hy) * q; open = q > 0 ? 0.7 : 0.4; }
      else if (e.state === 'breath') { hx += (dx / l) * 24; hy += (dy / l) * 24; open = 0.65; } else if (e.state === 'roar') { hy -= 22; open = 0.7; } else { hx += (dx / l) * 14; hy += (dy / l) * 10; }
      c.lineCap = 'round'; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + u * 70, (by + hy) / 2 - 26, hx, hy); c.strokeStyle = INK; c.lineWidth = 27; c.stroke(); c.strokeStyle = fl ? '#fff' : '#3a7f58'; c.lineWidth = 19; c.stroke(); c.strokeStyle = fl ? '#fff' : '#8fd070'; c.lineWidth = 4; c.setLineDash([3, 9]); c.stroke(); c.setLineDash([]);
      const hf = dx + x - (x + hx) < 0 ? -1 : 1, a = Math.max(-0.7, Math.min(0.9, Math.atan2(dy - hy, Math.abs(dx - hx) + 60)));
      put(c, B.yJaw(), hx, hy + 5, (a + open) * hf, hf, 1, fl); put(c, B.yHead(), hx, hy, (a - open * 0.4) * hf, hf, 1, fl);
      if (e.state === 'breath') { c.globalCompositeOperation = 'lighter'; glow(c, hx + hf * 28, hy + 8, 24 + k * 12, '#ffcf5a', 0.7); c.globalCompositeOperation = 'source-over'; }
    }
  } else {
    if (e.state === 'blink') c.globalAlpha = 0.25;
    const h = Math.sin(t * 1.8) * 4 - 6, ph2 = e.phase === 2;
    c.globalCompositeOperation = 'lighter'; glow(c, 0, -104 + h, ph2 ? 150 : 104, ph2 ? '#ffb347' : '#ffd27a', 0.42); c.globalCompositeOperation = 'source-over';
    put(c, B.sun(), 0, -104 + h, t * (ph2 ? 0.7 : 0.22), ph2 ? 1.35 : 1.1, ph2 ? 1.35 : 1.1);
    let a = face > 0 ? -0.9 : Math.PI + 0.9;
    if (e.state === 'scythe') { const s = e.n % 2 ? -1 : 1, arc = 3; const q = k < 0.86 ? -0.55 - 0.25 * k : -0.75 + 1.4 * Math.min(1, (k - 0.86) / 0.2); a = e.ang + q * arc * s; } else if (e.state === 'cast' || e.state === 'roar') a = -1.57;
    const vx = Math.cos(a), vy = Math.sin(a) * (e.state === 'scythe' ? SQ : 1), r = Math.atan2(vy, vx);
    if (vy < -0.2) put(c, B.eScythe(), vx * 26, -64 + h + vy * 16, r, 1, vx < 0 ? -1 : 1, fl);
    put(c, B.eBody(), 0, h, Math.sin(t * 1.4) * 0.02 + (e.moving ? face * 0.06 : 0), 1, 1, fl); put(c, B.eHead(), face * 3, -106 + h, face * 0.05, 1, 1, fl);
    if (vy >= -0.2) put(c, B.eScythe(), vx * 26, -60 + h + vy * 16, r, 1, vx < 0 ? -1 : 1, fl);
    if (e.state === 'cast') { c.globalCompositeOperation = 'lighter'; glow(c, -34 * face, -84 + h, 34, '#c9a0ff', 0.8); c.globalCompositeOperation = 'source-over'; }
  }
  c.restore(); c.globalAlpha = 1;
  if (e.burn > 0) { flames(c, x, y - e.r * 0.9, e.r, e.burn, t); }
  if (e.chill > 0) flakes(c, x, y - e.r * 2 - 60, e.chill);
}
/** Kodeks ve önizleme için duran örnek düşman. */
export function sampleFoe(kind: Enemy['kind']): Enemy {
  return { id: 3, kind, alive: true, hidden: false, face: 0.5, ang: 0, r: 16, state: 'move', t: 0, dur: 1, atkT: 0, squash: 0, flash: 0, spawnT: 0, age: 9, moving: false, elite: false, boss: false, burn: 0, chill: 0, frozen: 0, shield: 0, shock: 0, stun: 0, hp: 1, maxHp: 1, phase: 1, eye: 1, heads: 7, n: 0, dummy: true, flying: false, tx: 0, ty: 0 } as unknown as Enemy;
}
