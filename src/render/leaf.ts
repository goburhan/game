import { INK, dot, glow, ink, line, part, put, type Ctx, type Part } from './sprites';

/** Yaprağın bir parmağı: dibi başlangıçta, ucu yukarıda, kenarı testere dişli. */
export function fingerPath(len: number, wide: number, teeth = 7): Path2D {
  const p = new Path2D(), at = (q: number): number => wide * (q < 0.42 ? 0.16 + (0.84 * q) / 0.42 : 1 - ((q - 0.42) / 0.58) ** 1.25);
  p.moveTo(-wide * 0.16, 0);
  for (let i = 1; i <= teeth; i++) { const q = i / (teeth + 1); p.lineTo(-at(q) * 1.12, -len * (q + 0.045)); p.lineTo(-at(q) * 0.8, -len * (q + 0.03)); }
  p.lineTo(0, -len);
  for (let i = teeth; i >= 1; i--) { const q = i / (teeth + 1); p.lineTo(at(q) * 0.8, -len * (q + 0.03)); p.lineTo(at(q) * 1.12, -len * (q + 0.045)); }
  p.lineTo(wide * 0.16, 0); p.closePath(); return p;
}
/** Parmakların açısı, boyu ve eni. Alttakiler önce çizilir. */
export const FINGER: [ang: number, len: number, wide: number][] = [[2.02, 92, 17], [-2.02, 92, 17], [1.36, 134, 24], [-1.36, 134, 24], [0.7, 160, 29], [-0.7, 160, 29], [0, 178, 33]];
/** Tek renkte küçük yaprak: süslerde kullanılır. */
export function leafShape(c: Ctx, top: string, bot: string, rim: string): void {
  for (const [a, l, w] of FINGER) { c.save(); c.rotate(a); ink(c, fingerPath(l, w, 5), top, bot, rim, -l, 0, 3, 2); c.restore(); }
  line(c, 'M0 0L0 46', INK, 9); line(c, 'M0 0L0 44', bot, 5);
}

const K = {
  finger: (i: number): Part => { const [, l, w] = FINGER[i]!; return part('kvf' + i, w * 2 + 24, l + 22, w + 12, l + 12, (c) => {
    ink(c, fingerPath(l, w), i % 4 > 1 ? '#5f9c38' : '#6db040', '#163c1c', '#d4f58a', -l, 4, 3.6, 2.6);
    c.save(); c.clip(fingerPath(l, w)); line(c, `M0 0V${-l + 6}`, 'rgba(10,34,14,.75)', 3.4); line(c, `M-0.8 0V${-l + 8}`, 'rgba(200,240,130,.6)', 1.5);
    for (let k = 1; k < 8; k++) { const y = (-l * k) / 8.4, r = w * (1 - Math.abs(k - 3.4) / 7); line(c, `M0 ${y}L${-r} ${y - r * 0.75}M0 ${y}L${r} ${y - r * 0.75}`, 'rgba(12,40,16,.55)', 1.7); }
    // reçine taneleri
    for (let k = 0; k < 9; k++) dot(c, (((k * 37) % 17) / 17 - 0.5) * w * 1.3, -l * (0.16 + k * 0.08), 1.3, 'rgba(244,255,200,.8)');
    c.restore(); }); },
  stem: () => part('kvs', 70, 76, 35, 12, (c) => {
    ink(c, 'M-8-8C-6 8-8 20-12 34C-20 38-28 42-30 54C-22 50-14 48-8 48C-8 54-8 58-4 62C-1 56 1 56 4 62C8 58 8 54 8 48C14 48 22 50 30 54C28 42 20 38 12 34C8 20 6 8 8-8Z', '#6f9440', '#1c3016', '#d4f58a', -8, 60, 3.2, 2.2);
    line(c, 'M-4 0C-3 14-5 26-8 36M4 0C3 14 5 26 8 36', 'rgba(14,34,12,.6)', 1.8); }),
  /** Yüz: tomurcuk gibi kabarık, çatık kaşlı, sırıtık. Gözler ayrı çizilir. */
  face: () => part('kvh', 116, 108, 58, 58, (c) => {
    ink(c, 'M0-50C10-44 16-47 24-40C32-40 36-32 42-26C50-18 47-8 49 2C48 14 42 20 38 28C30 38 18 42 0 44C-18 42-30 38-38 28C-42 20-48 14-49 2C-47-8-50-18-42-26C-36-32-32-40-24-40C-16-47-10-44 0-50Z', '#84c24a', '#1f4a20', '#ecffb0', -50, 44, 4, 3);
    c.fillStyle = 'rgba(16,48,20,.35)'; for (const [x, y, r] of [[-34, 8, 7], [33, 10, 8], [-20, 33, 6], [22, 32, 6], [0, -38, 6]] as const) { c.beginPath(); c.arc(x, y, r, 0, 6.284); c.fill(); }
    line(c, 'M-41-12q4-6 9-7M41-12q-4-6-9-7M-6-42q6-3 12 0', 'rgba(236,255,176,.7)', 2);
    // göz çukurları: uykusuz, morarmış
    c.fillStyle = '#30183a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 19, -7, 17, 14, s * 0.12, 0, 6.284); c.fill(); }
    line(c, 'M-33 6Q-20 14-7 6M33 6Q20 14 7 6', 'rgba(120,60,120,.75)', 2.4);
    // ağız: iri dişli sırıtış
    ink(c, 'M-27 15C-14 20 14 20 27 13C25 28 12 36-1 36C-14 36-25 28-27 15Z', '#3a0a12', '#170308', '#7a1c24', 13, 36, 2.6, 1.2);
    c.fillStyle = '#f6ecc4'; for (const [x, w, h] of [[-19, 8, 7], [-10, 9, 9], [0, 9, 8], [10, 8, 9], [18, 6, 6]] as const) { c.beginPath(); c.moveTo(x - w / 2, 17); c.lineTo(x + w / 2, 17); c.lineTo(x + w * 0.32, 17 + h); c.lineTo(x - w * 0.32, 17 + h); c.fill(); }
    line(c, 'M-33 12q3 5 8 4M33 10q-3 5-8 4', '#14341a', 2.6); }),
  brow: () => part('kvb', 48, 26, 24, 14, (c) => { ink(c, 'M-18-6C-8-12 8-6 19 3C18 9 12 8 8 6C-2 0-12 2-18 3Z', '#2c5a20', '#0e2410', '#b8e070', -10, 8, 2.4, 1.6); }),
  /** Kol: şişeyi tutan sap. */
  arm: () => part('kva', 78, 34, 8, 17, (c) => { ink(c, 'M-2-6C14-10 30-4 46-8C54-12 64-9 66-2C64 8 54 11 46 7C30 4 14 8-2 6Z', '#6f9c3c', '#1c3a18', '#d4f58a', -10, 10, 3, 2); line(c, 'M52-8q6 2 8 6M50 7q6-1 9-4', INK, 2); }),
};
/** Kırmızı Tuborg şişesi: kahverengi cam, kırmızı etiket. Boynu yukarı bakar, dönme noktası gövdenin ortasıdır. */
export const bottlePart = (): Part => part('tuborg', 40, 104, 20, 60, (c) => {
  ink(c, 'M-5-50V-34C-6-25-13-21-13-10V34C-13 38-10 40-6 40H6C10 40 13 38 13 34V-10C13-21 6-25 5-34V-50Z', '#9a5520', '#3c1a0a', '#ffc27a', -50, 40, 3, 1.8);
  ink(c, 'M-6.5-56H6.5L7.5-49H-7.5Z', '#ff3b34', '#a30d14', '#ffb0a0', -56, -49, 2, 1); line(c, 'M-4-50v2M0-50v2M4-50v2', 'rgba(80,0,8,.8)', 1.2);
  // boyun bandı
  c.fillStyle = '#d3131f'; c.beginPath(); c.moveTo(-6.6, -31); c.lineTo(6.6, -31); c.lineTo(9.4, -24); c.lineTo(-9.4, -24); c.fill(); line(c, 'M-6.6-31H6.6M-9.4-24H9.4', '#f4cf6a', 1.1);
  // etiket
  c.fillStyle = '#d3131f'; c.fillRect(-13, -9, 26, 41); line(c, 'M-13-9H13M-13 32H13', '#f4cf6a', 1.8); line(c, 'M-13-5.6H13M-13 28.6H13', 'rgba(255,255,255,.75)', 0.8);
  c.save(); c.translate(0.6, 11.6); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 10.5px "Arial Black", "Segoe UI Black", Roboto, sans-serif'; c.lineWidth = 2.2; c.strokeStyle = '#6a0410'; c.strokeText('TUBORG', 0, 0, 33); c.fillStyle = '#fff'; c.fillText('TUBORG', 0, 0, 33); c.restore();
  c.fillStyle = '#f4cf6a'; c.beginPath(); c.moveTo(-10, -2.6); c.lineTo(-7.5, -5); c.lineTo(-5, -2.6); c.fill();
  line(c, 'M-9-19C-10.5-15-10.5-12-10.5-9V33', 'rgba(255,232,200,.5)', 2);
});

export interface LeafPose { x: number; t: number; state: string; k: number; face: number; phase: number; moving: boolean; flash: number; lookX: number; lookY: number; squash: number; ang: number }
/** Kenevir Baba. Çizimin orijini ayaklarının dibidir. */
export function drawKenevir(c: Ctx, o: LeafPose): void {
  const { t, state, k, face, flash: fl } = o, ph2 = o.phase === 2, reel = state === 'charge', big = state === 'inhale' ? 1 + k * 0.1 : state === 'exhale' ? 1.08 - k * 0.08 : 1;
  const step = o.moving && !reel ? Math.sin(t * 7) : 0, cy = -88 - Math.abs(step) * 4 + (state === 'dizzy' ? 6 : 0) + Math.sin(t * 2.1) * 2, lean = step * 0.06 + (state === 'dizzy' ? Math.sin(t * 4) * 0.16 : 0) + (state === 'throw' ? face * (k < 0.45 ? -0.18 * k * 2 : 0.14) : 0);
  // arkadan vuran sisli ışık
  c.globalCompositeOperation = 'lighter'; glow(c, 0, cy - 24, ph2 ? 230 : 190, ph2 ? '#ff5a3a' : '#a8e04a', ph2 ? 0.34 : 0.28); c.globalCompositeOperation = 'source-over';
  put(c, K.stem(), 0, cy + 28, -lean * 0.6, 1, (-cy - 28) / 58, fl);
  c.save(); c.translate(0, cy); c.rotate(lean + (reel ? t * 15 : 0)); c.scale(1 + o.squash * 0.05, 1 - o.squash * 0.04);
  const spread = state === 'cast' || state === 'fan' ? 1 + 0.14 * Math.sin(Math.min(1, k) * Math.PI) : state === 'inhale' ? 1 - 0.18 * k : state === 'dizzy' ? 0.94 : 1;
  FINGER.forEach(([a], i) => {
    const flick = state === 'fan' && k > 0.7 ? Math.sin(t * 30 + i) * 0.05 : 0, sway = Math.sin(t * 1.9 + i * 1.3) * 0.045 + flick, s = 1 + Math.sin(t * 2.3 + i) * 0.02 + (state === 'cast' ? 0.12 * Math.min(1, k) : 0);
    put(c, K.finger(i), Math.sin(a) * 12, -Math.cos(a) * 12 - 4, a * spread + sway, s, s, fl);
  });
  c.scale(big * 0.86, big * 0.86); put(c, K.face(), 0, 0, 0, 1, 1, fl); if (!reel) eyes(c, o, ph2);
  c.restore();
  if (reel) { c.save(); c.translate(0, cy); c.strokeStyle = 'rgba(212,245,138,.55)'; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { c.lineWidth = 7 - i; const a = t * 15 + i * 1.26; c.beginPath(); c.arc(0, 0, 122 + i * 9, a, a + 0.8); c.stroke(); } c.restore(); return; }
  // kollar: önde olan şişeyi tutar
  const hx = face * 34, hy = cy + 22, thrown = state === 'throw' && k > 0.5, up = state === 'throw' ? (k < 0.5 ? -1.9 * k * 2 : 0.5) : state === 'roar' ? -1.3 : state === 'aim' ? -0.7 : Math.sin(t * 2) * 0.08 - 0.15, a = face > 0 ? up : Math.PI - up;
  put(c, K.arm(), -hx, hy, face > 0 ? Math.PI - 0.55 : 0.55, 0.9, face > 0 ? -1 : 1, fl);
  if (!thrown) put(c, bottlePart(), hx + Math.cos(a) * 56, hy + Math.sin(a) * 56 - 38, face * (0.16 + (state === 'throw' ? k * 0.9 : 0)), 0.98, 0.98, fl * 0.6);
  put(c, K.arm(), hx, hy, a, 1, face > 0 ? 1 : -1, fl);
  // nefes çekerken ağza dolan, sonra tüten duman
  if (state === 'inhale') { const col = '#dff0b8'; for (let i = 0; i < 9; i++) { const q = (t * 1.6 + i / 9) % 1, r = 120 * (1 - q), b = o.ang + (((i * 37) % 11) / 11 - 0.5) * 1.6; c.globalAlpha = q * 0.55; dot(c, Math.cos(b) * r, cy + 26 + Math.sin(b) * r * 0.78, 5 + 9 * (1 - q), col); } c.globalAlpha = 1; }
  if (state === 'dizzy') for (let i = 0; i < 4; i++) { const b = t * 4 + i * 1.57; c.save(); c.translate(Math.cos(b) * 52, cy - 62 + Math.sin(b) * 13); c.scale(0.24, 0.24); c.rotate(Math.sin(t * 6 + i) * 0.4); put(c, bottlePart(), 0, 0); c.restore(); }
}
function eyes(c: Ctx, o: LeafPose, hot: boolean): void {
  const lid = o.state === 'dizzy' ? 0.35 : o.state === 'roar' || hot ? 0.95 : 0.62 + Math.sin(o.t * 0.8) * 0.05, blink = Math.sin(o.t * 1.3) > 0.985 ? 0.1 : 1, open = lid * blink;
  for (const s of [-1, 1]) {
    const x = s * 19, y = -7;
    c.save(); c.beginPath(); c.ellipse(x, y, 14, 11.5, 0, 0, 6.284); c.clip();
    c.fillStyle = '#ff2418'; c.fillRect(x - 16, y - 14, 32, 28);
    c.fillStyle = '#ff7a5e'; c.beginPath(); c.ellipse(x - 2, y - 3, 8, 5, 0, 0, 6.284); c.fill();
    // kan çanağı damarlar
    c.strokeStyle = '#8c0408'; c.lineWidth = 1.3; for (let i = 0; i < 7; i++) { const b = i * 0.9 + s; c.beginPath(); c.moveTo(x + Math.cos(b) * 14, y + Math.sin(b) * 12); c.lineTo(x + Math.cos(b + 0.25) * 8, y + Math.sin(b + 0.25) * 6); c.stroke(); }
    const px = o.state === 'dizzy' ? Math.cos(o.t * 9 + s) * 5 : o.lookX * 5, py = o.state === 'dizzy' ? Math.sin(o.t * 9 + s) * 4 : o.lookY * 4;
    dot(c, x + px, y + 1 + py, 5, '#1a0204'); dot(c, x + px - 1.6, y - 1 + py, 1.6, '#fff');
    // ağır göz kapağı
    const h = 23 * (1 - open); c.fillStyle = '#4c8a34'; c.fillRect(x - 16, y - 13, 32, h); line(c, `M${x - 15} ${y - 13 + h}h30`, '#143418', 2.4);
    c.restore(); c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y, 14, 11.5, 0, 0, 6.284); c.stroke();
    put(c, K.brow(), x, y - 14 + (hot ? 2 : 0), s * (hot ? 0.36 : 0.16), -s, 1);
  }
  c.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) glow(c, s * 19, -7, (hot ? 46 : 34) + Math.sin(o.t * 7) * 4, '#ff2a1a', (hot ? 0.75 : 0.5) * Math.max(0.3, open)); c.globalCompositeOperation = 'source-over';
}
/** Yerdeki yaprak parmağının uyarı çizimi; dış hattı vuruş alanıyla aynıdır. */
export function leafHazard(c: Ctx, len: number, w: number, ang: number, width: (q: number) => number): void {
  const cs = Math.cos(ang), sn = Math.sin(ang), at = (q: number, s: number): void => { const v = (w / 2) * width(q) * s; c.lineTo(cs * len * q - sn * v, sn * len * q + cs * v); };
  c.beginPath(); for (let i = 0; i <= 14; i++) at(i / 14, 1); for (let i = 14; i >= 0; i--) at(i / 14, -1); c.closePath();
}
/** Yaprağın hangi yana döneceğini gösteren kıvrık oklar; uyarı doldukça o yana kayar. */
export function spinArrows(c: Ctx, len: number, ang: number, s: number, k: number, col: string): void {
  c.save(); c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = 0.45 + 0.5 * k;
  for (const q of [0.45, 0.78]) {
    const r = len * q, a0 = ang + s * (32 / r + 0.05 + k * 0.06), a1 = a0 + (s * 40) / r, x = Math.cos(a1) * r, y = Math.sin(a1) * r, d = a1 + (s * Math.PI) / 2;
    c.beginPath(); c.arc(0, 0, r, a0, a1, s < 0); c.stroke();
    c.beginPath(); c.moveTo(x - Math.cos(d - 0.7) * 15, y - Math.sin(d - 0.7) * 15); c.lineTo(x, y); c.lineTo(x - Math.cos(d + 0.7) * 15, y - Math.sin(d + 0.7) * 15); c.stroke();
  }
  c.restore();
}
/** Dönen parmağın ardında kalan iz ve yaprak damarı. */
export function spinTrail(c: Ctx, len: number, w: number, ang: number, s: number, width: (q: number) => number, col: string): void {
  c.save(); c.fillStyle = col;
  for (let i = 1; i <= 3; i++) { c.globalAlpha = 0.2 - i * 0.045; leafHazard(c, len, w, ang - s * i * 0.06, width); c.fill(); }
  c.globalAlpha = 0.55; c.strokeStyle = '#5a0a08'; c.lineWidth = 3; c.lineCap = 'round'; const cs = Math.cos(ang), sn = Math.sin(ang);
  c.beginPath(); c.moveTo(cs * len * 0.12, sn * len * 0.12); c.lineTo(cs * len * 0.9, sn * len * 0.9);
  for (let q = 0.28; q < 0.8; q += 0.13) for (const v of [-1, 1]) { const o = w * 0.32 * width(q + 0.06) * v; c.moveTo(cs * len * q, sn * len * q); c.lineTo(cs * len * (q + 0.07) - sn * o, sn * len * (q + 0.07) + cs * o); }
  c.stroke(); c.restore(); leafHazard(c, len, w, ang, width);
}
