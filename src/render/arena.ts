import { REGIONS } from '../data/regions';
import { TUNE } from '../data/tuning';
import { Rng } from '../sim/rng';
import type { Arena } from '../sim/types';
import { oldStains } from './dark';
import { leafShape } from './leaf';
import { INK, dot, glow, ink, line, makeCanvas, mix, part, put, rgba, type Ctx } from './sprites';

const SQ = TUNE.squash;
/** Kilim motifleri: yarım bitmap, dikey eksende aynalanır. */
const MOTIFS: Record<string, string[]> = {
  boynuz: ['.###..', '#...#.', '#.#.#.', '#.##.#', '.#...#', '..####', '....##', '.....#', '..####', '...#.#', '....##', '.....#'],
  goz: ['.....#', '....#.', '...#..', '..#..#', '.#..##', '#..#.#', '.#..##', '..#..#', '...#..', '....#.', '.....#'],
  agac: ['.....#', '...#.#', '..#.##', '.#.#.#', '#.#.##', '.#.#.#', '#.#.##', '.#.#.#', '..#.##', '.....#', '..####'],
  yildiz: ['.....#', '....##', '##.#.#', '.##..#', '..#.##', '######', '..#.##', '.##..#', '##.#.#', '....##', '.....#'],
  yaprak: ['.....#', '.....#', '#...##', '.#..##', '.##.##', '..####', '###.##', '.#####', '...###', '..#.##', '.....#'],
  elibelinde: ['....##', '....##', '.....#', '######', '#....#', '##..##', '....##', '...###', '..####', '.#####', '..#..#'],
};
const REGION_MOTIF: [string, string][] = [['boynuz', 'goz'], ['elibelinde', 'goz'], ['agac', 'yildiz'], ['yaprak', 'goz']];
/** Bölgenin süsleri sırasına değil adına bağlıdır. */
const theme = (region: number): string => REGIONS[region]!.id;

export function motif(c: Ctx, name: string, cx: number, cy: number, cell: number, color: string): void {
  const m = MOTIFS[name]!; c.fillStyle = color;
  const h = m.length;
  for (let y = 0; y < h; y++) for (let x = 0; x < 6; x++) if (m[y]![x] === '#') {
    const yy = cy + (y - h / 2) * cell;
    c.fillRect(cx - (5.5 - x) * cell, yy, cell + 0.3, cell + 0.3);
    if (x < 5) c.fillRect(cx + (4.5 - x) * cell, yy, cell + 0.3, cell + 0.3);
  }
}
export interface Look { base: string; mid: string; accent: string; ground0: string; ground1: string; void0: string; void1: string; rim: string }
export function lookOf(region: number, alt = false): Look {
  if (alt) return { base: '#0b0408', mid: '#3a0f1c', accent: '#ffb347', ground0: '#3c1218', ground1: '#14060a', void0: '#1e0407', void1: '#030102', rim: '#ffcf7a' };
  const [a, b, d] = REGIONS[region]!.pal;
  const g0 = { tamag: '#74403a', duman: '#4c6334', bozkir: '#446a68' }[theme(region)] ?? '#5c5494';
  return { base: a, mid: b, accent: d, ground0: g0, ground1: mix(b, a, 0.12), void0: mix(a, b, 0.35), void1: mix(a, '#000000', 0.45), rim: d };
}

const tiles = new Map<string, HTMLCanvasElement>();
/** Bölge başına bir kez çizilen kilim deseni. */
function kilimTile(region: number, alt: boolean): HTMLCanvasElement {
  const key = region + (alt ? 'a' : '');
  let t = tiles.get(key);
  if (t) return t;
  const [cv, c] = makeCanvas(264, 264);
  const L = lookOf(region, alt), [m1, m2] = REGION_MOTIF[region]!;
  const soft = mix(L.ground0, L.accent, 0.2), dark = mix(L.ground1, L.base, 0.3);
  for (const [x, y, m, col] of [[66, 66, m1, dark], [198, 198, m1, dark], [198, 66, m2, soft], [66, 198, m2, soft]] as const) motif(c, m, x, y, 6, rgba(col, 0.55));
  c.fillStyle = rgba(dark, 0.55);
  // basamaklı baklava çizgileri
  for (let i = 0; i < 22; i++) for (const [ox, oy] of [[0, 0], [132, 132], [132, 0], [0, 132]] as const) {
    const a = i * 6;
    if (i % 3 !== 2) { c.fillRect((ox + a) % 264, (oy + 132 - a + 264) % 264, 6, 6); c.fillRect((ox + a) % 264, (oy + a) % 264, 6, 6); }
  }
  tiles.set(key, cv);
  return cv;
}

export interface ArenaArt { img: HTMLCanvasElement; ox: number; oy: number; k: number; look: Look }
const DEPTH = 92;

export function paintArena(a: Arena, alt = false, k = 1.35): ArenaArt {
  /** Eski oda boyuna göre alan: süsler odayla birlikte çoğalır. */ const F = Math.max(1, Math.min(4, (a.w * a.h) / 700000));
  const L = lookOf(a.region, alt), rng = new Rng(a.region * 97 + a.layout * 13 + 5);
  const pad = 90, W = a.w + pad * 2, H = a.h * SQ + pad * 2 + DEPTH;
  const [img, c] = makeCanvas(W * k, H * k);
  const ox = W / 2, oy = pad + (a.h * SQ) / 2;
  c.scale(k, k); c.translate(ox, oy);
  const poly = (dy = 0): Path2D => { const p = new Path2D(); a.poly.forEach(([x, y], i) => (i ? p.lineTo(x, y * SQ + dy) : p.moveTo(x, y * SQ + dy))); p.closePath(); return p; };

  // uçurum
  const g = c.createLinearGradient(0, (a.h * SQ) / 2 - 60, 0, (a.h * SQ) / 2 + DEPTH);
  g.addColorStop(0, mix(L.ground1, L.accent, 0.12)); g.addColorStop(0.45, mix(L.base, L.mid, 0.35)); g.addColorStop(1, rgba(L.void1, 0));
  c.fillStyle = g;
  for (let i = 0; i < a.poly.length; i++) {
    const p = a.poly[i]!, q = a.poly[(i + 1) % a.poly.length]!;
    c.beginPath(); c.moveTo(p[0], p[1] * SQ); c.lineTo(q[0], q[1] * SQ); c.lineTo(q[0] * 0.95, q[1] * SQ + DEPTH); c.lineTo(p[0] * 0.95, p[1] * SQ + DEPTH); c.closePath(); c.fill();
  }
  for (let i = 0; i < 46 * Math.sqrt(F); i++) {
    const x = rng.range(-a.w / 2, a.w / 2);
    let yb = -Infinity;
    for (let j = 0; j < a.poly.length; j++) { const p = a.poly[j]!, q = a.poly[(j + 1) % a.poly.length]!; const lo = Math.min(p[0], q[0]), hi = Math.max(p[0], q[0]); if (x >= lo && x <= hi && hi > lo) yb = Math.max(yb, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])); }
    if (!Number.isFinite(yb)) continue;
    const y = yb * SQ, len = rng.range(22, 74);
    line(c, `M${x} ${y} q${rng.range(-9, 9)} ${len * 0.5} ${rng.range(-6, 6)} ${len}`, rgba(i % 5 === 0 ? L.accent : L.base, i % 5 === 0 ? 0.4 : 0.6), rng.range(1.5, 5));
  }

  // zemin
  const top = poly();
  c.save(); c.clip(top);
  const rg = c.createRadialGradient(0, 0, 40, 0, 0, a.h * 0.58);
  rg.addColorStop(0, L.ground0); rg.addColorStop(0.62, mix(L.ground0, L.ground1, 0.7)); rg.addColorStop(1, L.ground1);
  c.fillStyle = rg; c.fillRect(-W / 2, -H / 2 - 40, W, H + 80);
  c.save(); c.scale(1, SQ); c.fillStyle = c.createPattern(kilimTile(a.region, alt), 'repeat')!; c.globalAlpha = 0.42; c.fillRect(-W / 2, -a.h, W, a.h * 2); c.restore();
  // orta madalyon
  c.save(); c.scale(1, SQ);
  const R = Math.min(a.w, a.h) * 0.27;
  for (const [r, col, al, w] of [[R, L.base, 0.5, 26], [R, L.accent, 0.2, 3], [R - 17, L.accent, 0.14, 2], [R * 0.6, L.base, 0.4, 12], [R * 0.6, L.accent, 0.16, 2]] as const) {
    c.strokeStyle = rgba(col, al); c.lineWidth = w; c.beginPath();
    for (let i = 0; i <= 8; i++) { const t = (i / 8) * 6.2832 + 0.3927; c[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r); } c.stroke();
  }
  motif(c, REGION_MOTIF[a.region]![0], 0, 0, Math.max(6, R / 14), rgba(L.accent, 0.2));
  for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * 6.2832); c.translate(0, -R * 0.8); motif(c, 'goz', 0, 0, 3, rgba(L.accent, 0.18)); c.restore(); }
  c.restore();
  // büyük odada zemine serpilen küçük kilimler
  for (let i = 0; i < F * 3.4 - 3; i++) {
    const x = rng.range(-a.w * 0.42, a.w * 0.42), y = rng.range(-a.h * 0.42, a.h * 0.42), r = rng.range(74, 118); if (Math.hypot(x, y) < R + r) continue;
    c.save(); c.scale(1, SQ); c.translate(x, y); c.rotate(rng.range(0, 6.28));
    for (const [q, col, al, w] of [[r, L.base, 0.45, 15], [r, L.accent, 0.2, 2.4], [r * 0.7, L.accent, 0.13, 2]] as const) { c.strokeStyle = rgba(col, al); c.lineWidth = w; c.beginPath(); for (let j = 0; j <= 4; j++) { const t = (j / 4) * 6.2832; c[j ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q * 0.72); } c.closePath(); c.stroke(); }
    motif(c, REGION_MOTIF[a.region]![i % 2]!, 0, 0, r / 17, rgba(L.accent, 0.2)); c.restore();
  }
  // yıpranma ve benek
  for (let i = 0; i < 340 * F; i++) { c.fillStyle = rgba(rng.chance(0.5) ? L.base : L.accent, rng.range(0.04, 0.14)); const s = rng.range(1, 5); c.fillRect(rng.range(-W / 2, W / 2), rng.range(-H / 2, H / 2), s * 1.6, s); }
  for (let i = 0; i < 9 * F; i++) { let x = rng.range(-a.w / 2, a.w / 2), y = rng.range(-a.h / 2, a.h / 2) * SQ, d = `M${x} ${y}`; for (let j = 0; j < 5; j++) { x += rng.range(-34, 34); y += rng.range(-20, 20); d += ` L${x} ${y}`; } line(c, d, rgba(L.base, 0.55), 3); if (a.region === 0 || alt) line(c, d, rgba(L.accent, 0.35), 1); }
  // kırık döşeme taşları
  for (let gy = -a.h / 2; gy < a.h / 2; gy += 58) for (let gx = -a.w / 2 - (Math.round(gy / 58) % 2 ? 38 : 0); gx < a.w / 2; gx += 76) {
    const j = () => rng.range(-7, 7), x = gx, y = gy * SQ, w = 76, h = 58 * SQ;
    c.fillStyle = rgba(rng.chance(0.5) ? '#000000' : L.ground0, rng.range(0.02, 0.13)); c.strokeStyle = rgba('#000000', 0.34); c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(x + j(), y + j()); c.lineTo(x + w + j(), y + j()); c.lineTo(x + w + j(), y + h + j()); c.lineTo(x + j(), y + h + j()); c.closePath(); c.fill(); c.stroke();
  }
  oldStains(c, a, rng);
  // kenar gölgesi
  c.strokeStyle = rgba(L.base, 0.35); for (const w of [90, 56, 30]) { c.lineWidth = w; c.stroke(top); }
  // kilim bordür
  c.lineWidth = 34; c.strokeStyle = rgba(L.base, 0.55); c.stroke(top);
  for (let i = 0; i < a.poly.length; i++) {
    const p = a.poly[i]!, q = a.poly[(i + 1) % a.poly.length]!, dx = q[0] - p[0], dy = (q[1] - p[1]) * SQ, len = Math.hypot(dx, dy), n = Math.max(1, Math.round(len / 22));
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, s = len / n;
    c.fillStyle = rgba(L.accent, 0.26);
    for (let j = 0; j < n; j++) {
      const x = p[0] + ux * (j + 0.5) * s, y = p[1] * SQ + uy * (j + 0.5) * s;
      c.beginPath(); c.moveTo(x - ux * s * 0.42 + nx * 3, y - uy * s * 0.42 + ny * 3); c.lineTo(x + ux * s * 0.42 + nx * 3, y + uy * s * 0.42 + ny * 3); c.lineTo(x + nx * 13, y + ny * 13); c.closePath(); c.fill();
    }
  }
  c.restore();
  c.lineWidth = 7; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(top);
  c.lineWidth = 2.6; c.strokeStyle = rgba(L.rim, 0.5); c.stroke(top);

  for (const p of a.pits) {
    const y = p.y * SQ, ry = p.r * SQ;
    c.fillStyle = INK; c.beginPath(); c.ellipse(p.x, y, p.r + 6, ry + 6, 0, 0, 6.284); c.fill();
    const pg = c.createRadialGradient(p.x, y + ry * 0.7, 2, p.x, y, p.r);
    pg.addColorStop(0, a.region === 0 || alt ? mix(L.accent, L.base, 0.35) : { duman: '#3c5a20', bozkir: '#0e2f38' }[theme(a.region)] ?? '#4a52a0'); pg.addColorStop(0.6, mix(L.mid, L.base, 0.6)); pg.addColorStop(1, L.void1);
    c.fillStyle = pg; c.beginPath(); c.ellipse(p.x, y, p.r, ry, 0, 0, 6.284); c.fill();
    c.strokeStyle = rgba(L.rim, 0.55); c.lineWidth = 2; c.beginPath(); c.ellipse(p.x, y, p.r + 3, ry + 3, 0, 3.4, 6.1); c.stroke();
    for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.28 + 0.2; const x0 = p.x + Math.cos(t) * (p.r + 8), y0 = y + Math.sin(t) * (ry + 7); ink(c, `M${x0 - 9} ${y0 + 4} l4 -10 l9 -1 l6 9 l-6 5 z`, mix(L.mid, L.base, 0.3), L.base, rgba(L.rim, 0.5), y0 - 8, y0 + 8, 1.6, 1.2); }
  }
  for (const v of a.vents) {
    const y = v.y * SQ, ry = v.r * SQ;
    c.fillStyle = rgba(INK, 0.55); c.beginPath(); c.ellipse(v.x, y, v.r, ry, 0, 0, 6.284); c.fill();
    c.strokeStyle = rgba(L.accent, 0.5); c.lineWidth = 2; c.setLineDash([10, 7]); c.beginPath(); c.ellipse(v.x, y, v.r - 5, ry - 4, 0, 0, 6.284); c.stroke(); c.setLineDash([]);
    c.save(); c.translate(v.x, y); c.scale(1, SQ); motif(c, 'yildiz', 0, 0, v.r / 11, rgba(L.accent, 0.4)); c.restore();
  }
  edgeProps(c, a, L, rng);
  return { img, ox, oy, k, look: L };
}

function edgeProps(c: Ctx, a: Arena, L: Look, rng: Rng): void {
  const items: [number, number][] = [];
  for (let i = 0; i < a.poly.length; i++) {
    const p = a.poly[i]!, q = a.poly[(i + 1) % a.poly.length]!, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (p[1] < -a.h / 2 + 1 && q[1] < -a.h / 2 + 1) { items.push([p[0], p[1]], [q[0], q[1]]); continue; }
    for (let d = 30; d < len; d += rng.range(52, 96)) { const t = d / len; items.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  items.sort((m, n) => m[1] - n[1]);
  for (const [x, y0] of items) {
    const y = y0 * SQ, s = rng.range(0.7, 1.25), f = rng.chance(0.5) ? 1 : -1;
    c.save(); c.translate(x + (x > 0 ? 7 : -7), y); c.scale(s * f, s);
    if (a.region === 0) {
      if (rng.chance(0.6)) { ink(c, 'M-20 8C-16-14-4-26 4-46c1 14 0 20-3 28 8-6 13-14 15-26 3 18-4 34-16 48z', '#3a1826', '#150910', rgba(L.rim, 0.75), -46, 8, 2.2, 1.4); }
      else { ink(c, 'M-6 6C-12-10-10-26-1-38c-2 14 3 24 9 44z', '#d8c3b4', '#6d4a4c', '#fff2e2', -38, 6, 2.2, 1); }
    } else if (theme(a.region) === 'duman') {
      if (rng.chance(0.62)) { const l = rng.range(26, 44); line(c, `M0 8 Q${rng.range(-6, 6)} ${-l * 0.5} 0 ${-l}`, INK, 6); line(c, `M0 8 Q${rng.range(-6, 6)} ${-l * 0.5} 0 ${-l}`, '#4c7a30', 3); c.save(); c.translate(0, -l); c.scale(0.16, 0.16); leafShape(c, '#6fa83e', '#24441c', '#d6f08a'); c.restore(); }
      else { ink(c, 'M-15 8C-17-2-12-8-6-9C-7-20 7-20 6-9C13-8 17-2 15 8Z', '#6a4a7e', '#221430', rgba('#e0b8ff', 0.8), -20, 8, 2, 1.4); dot(c, -4, -4, 2.4, '#e8d0ff'); dot(c, 6, 0, 1.8, '#e8d0ff'); }
    } else if (theme(a.region) === 'bozkir') {
      for (let i = 0; i < 7; i++) { const b = -12 + i * 4, l = rng.range(16, 34); line(c, `M${b} 6 q${rng.range(-5, 5)} ${-l * 0.6} ${rng.range(-13, 13)} ${-l}`, INK, 5); }
      for (let i = 0; i < 8; i++) { const b = -13 + i * 4, l = rng.range(15, 36); line(c, `M${b} 6 q${rng.range(-5, 5)} ${-l * 0.6} ${rng.range(-13, 13)} ${-l}`, i % 3 ? '#1f4f4a' : rgba(L.accent, 0.7), 2); }
    } else {
      ink(c, 'M-34 10c-6-12 4-20 13-17 2-13 20-16 27-5 10-4 20 4 17 13 6 4 4 11-3 11h-48c-3 0-5 0-6-2z', '#3f3a78', '#15122e', rgba('#c8c0ff', 0.55), -20, 10, 2, 1.6);
      if (rng.chance(0.5)) for (let i = 0; i < 4; i++) { const lx = rng.range(-20, 20), ly = rng.range(-34, -8); ink(c, `M${lx} ${ly} q7 -8 13 -1 q-6 8 -13 1z`, L.accent, '#c78c2e', '#fff7d8', ly - 6, ly + 6, 1.4, 1); }
    }
    c.restore();
  }
}

/** Sütunlar y sırasına girsin diye ayrı çizilir. */
export function drawPillar(c: Ctx, region: number, x: number, y: number, r: number, i: number): void {
  const L = lookOf(region);
  const p = part(`pillar${region}${i % 2}`, 130, 170, 65, 140, (q) => {
    if (region === 0) {
      ink(q, 'M-38 14C-44-6-30-20-26-44c-8-10-12-24-9-40 8 10 13 14 19 18 0-20 6-38 18-54 0 18 4 32 12 44 6-6 10-14 11-24 9 14 8 32-2 46 2 24 14 34 15 58-18 12-56 14-76 2z', '#4a2232', '#160910', '#c9707a', -120, 24, 3, 2.6);
      line(q, 'M-20 10C-14-20-10-40-6-70M4 14C6-20 4-50 8-88M20 10C18-10 14-30 12-46', rgba('#ff5a2c', 0.85), 2.4); eye(q, i % 2);
    } else if (theme(region) === 'duman') {
      ink(q, 'M-24 14C-34 2-26-12-22-26C-28-46-24-70-16-88C-10-98 12-98 18-88C26-68 28-46 22-26C28-12 34 2 24 14C10 22-12 22-24 14Z', '#4a5a34', '#121a10', '#b8d08a', -96, 20, 3, 2.6);
      line(q, 'M-18-70C-6-62 8-62 19-70M-22-46C-8-38 10-38 23-46M-22-22C-8-14 10-14 22-22', INK, 3.4); line(q, 'M-18-72C-6-64 8-64 19-72M-22-48C-8-40 10-40 23-48', rgba('#b4e04a', 0.7), 1.8);
      q.save(); q.translate(0, -92); q.scale(0.27, 0.27); leafShape(q, '#7cb848', '#27491e', '#e0f79a'); q.restore();
    } else if (theme(region) === 'bozkir') {
      ink(q, 'M-26 14C-32-20-30-60-24-90c4-22 40-26 48-2 6 30 8 72 2 102-14 8-40 8-52 0z', '#34504f', '#0c1c20', '#9fbcae', -110, 20, 3, 2.6);
      line(q, 'M-12-84c6-4 20-4 26 0M-10-74h7M7-74h7M1-74v14M-5-52h12', INK, 3); line(q, 'M-18-34c10 10 28 10 36 0M-6-26v14h14v-14', rgba('#e8c46a', 0.9), 2.4);
    } else {
      ink(q, 'M-34 14c6-12 14-20 14-42 0-26-6-44-16-60 12 4 20 12 26 22 0-20 6-38 16-52 0 18 2 30 6 42 6-8 14-12 24-14-12 18-18 36-18 62 0 22 8 30 16 42-20 10-50 10-68 0z', '#80602f', '#271a38', '#e8cf98', -118, 20, 3, 2.6);
      for (const [a, b] of [[-32, -92], [6, -122], [32, -82], [-10, -106], [18, -104]] as const) ink(q, `M${a} ${b} q9 -10 17 -1 q-8 10 -17 1z`, '#ffe9a8', '#d99a34', '#fffbe6', b - 8, b + 8, 1.6, 1);
    }
  });
  c.fillStyle = 'rgba(3,2,8,.5)'; c.beginPath(); c.ellipse(x, y * SQ + 2, r * 1.35, r * 0.72, 0, 0, 6.284); c.fill();
  put(c, p, x, y * SQ + r * 0.35, 0, r / 36, r / 36);
  c.globalCompositeOperation = 'lighter'; glow(c, x, y * SQ - r, r * 2, L.accent, 0.12); c.globalCompositeOperation = 'source-over';
}
function eye(q: Ctx, n: number): void { if (n) { dot(q, -2, -46, 5, '#ffb45a'); dot(q, -2, -46, 2, '#fff'); } }

export function drawGate(c: Ctx, x: number, y: number, open: number, color: string): void {
  const p = part('gate', 92, 118, 46, 104, (q) => {
    ink(q, 'M-40 8V-58C-40-84-22-98 0-98s40 14 40 40V8H24v-62c0-16-10-26-24-26s-24 10-24 26V8z', '#5b4a66', '#1a1222', '#d9c7e6', -98, 8, 3, 2.4);
    for (let i = 0; i < 7; i++) { const t = Math.PI + (i / 6) * Math.PI, cx = Math.cos(t) * 32, cy = -56 + Math.sin(t) * 33; q.save(); q.translate(cx, cy); q.rotate(t + 1.57); q.fillStyle = 'rgba(255,233,168,.75)'; q.beginPath(); q.moveTo(-5, 4); q.lineTo(5, 4); q.lineTo(0, -5); q.fill(); q.restore(); }
    for (const s of [-32, 32]) motif(q, 'goz', s, -22, 1.1, 'rgba(255,233,168,.7)');
  });
  const yy = y * SQ;
  c.fillStyle = 'rgba(3,2,8,.5)'; c.beginPath(); c.ellipse(x, yy + 4, 46, 14, 0, 0, 6.284); c.fill();
  c.fillStyle = '#05030a'; c.beginPath(); c.moveTo(x - 25, yy + 6); c.lineTo(x - 25, yy - 54); c.arc(x, yy - 54, 25, Math.PI, 0); c.lineTo(x + 25, yy + 6); c.fill();
  c.globalCompositeOperation = 'lighter';
  glow(c, x, yy - 34, 46 * open, color, 0.85, 1.35); glow(c, x, yy + 8, 80 * open, color, 0.5, 0.4);
  c.globalCompositeOperation = 'source-over';
  put(c, p, x, yy);
}

const voids = new Map<string, HTMLCanvasElement>();
/** Arenanın altındaki boşluk: bölgeye özgü manzara, yavaş kayan iki katman. */
export function drawVoid(c: Ctx, region: number, alt: boolean, W: number, H: number, cx: number, cy: number, t: number, dpr: number): void {
  const key = region + (alt ? 'a' : ''), L = lookOf(region, alt);
  let v = voids.get(key);
  if (!v) {
    const [cv, q] = makeCanvas(720, 720); const r = new Rng(77 + region);
    const wrap = (x: number, y: number, m: number, f: () => void) => { for (const ax of [-720, 0, 720]) for (const ay of [-720, 0, 720]) if (x + ax > -m && x + ax < 720 + m && y + ay > -m && y + ay < 720 + m) { q.save(); q.translate(x + ax, y + ay); f(); q.restore(); } };
    q.lineCap = 'round';
    if (region === 0 || alt) {
      for (let i = 0; i < 15; i++) { const x = r.range(0, 720), y = r.range(0, 720), a = r.range(-0.6, 0.6), l = r.range(160, 330), w = r.range(12, 36); const b = [r.range(-60, 60), r.range(-60, 60)] as const; wrap(x, y, 380, () => { q.rotate(a); q.strokeStyle = rgba(L.mid, 0.55); q.lineWidth = w; q.beginPath(); q.moveTo(-l / 2, 0); q.bezierCurveTo(-l / 5, b[0], l / 5, b[1], l / 2, 0); q.stroke(); q.strokeStyle = rgba(L.accent, 0.13); q.lineWidth = 2; q.stroke(); }); }
      for (let i = 0; i < 90; i++) { const x = r.range(0, 720), y = r.range(0, 720), s = r.range(1, 3.4); q.fillStyle = rgba(L.accent, r.range(0.2, 0.8)); q.fillRect(x, y, s, s); }
    } else if (theme(region) === 'duman') {
      for (let i = 0; i < 26; i++) { const x = r.range(0, 720), y = r.range(0, 720), s = r.range(50, 130), k = i % 3; wrap(x, y, 260, () => { q.fillStyle = rgba(k ? '#23381c' : '#3a2a48', 0.3); for (const [a, b, d] of [[0, 0, 1], [-0.8, 0.2, 0.7], [0.8, 0.15, 0.75], [0.2, -0.4, 0.6]] as const) { q.beginPath(); q.ellipse(a * s, b * s, d * s, d * s * 0.5, 0, 0, 6.284); q.fill(); } }); }
      for (let i = 0; i < 12; i++) { const x = r.range(0, 720), y = r.range(0, 720), a = r.range(0, 6.28), s = r.range(0.25, 0.6); wrap(x, y, 120, () => { q.globalAlpha = 0.4; q.rotate(a); q.scale(s, s); leafShape(q, '#33532a', '#142010', '#4e7a38'); q.globalAlpha = 1; }); }
    } else if (theme(region) === 'bozkir') {
      for (let i = 0; i < 30; i++) { const x = r.range(0, 720), y = r.range(0, 720), l = r.range(90, 220); wrap(x, y, 240, () => { q.strokeStyle = rgba(L.mid, 0.6); q.lineWidth = r.range(1, 1) * 9; q.beginPath(); q.ellipse(0, 0, l, l * 0.24, 0, 3.3, 6.1); q.stroke(); }); }
      for (let i = 0; i < 150; i++) { q.fillStyle = rgba(i % 6 ? '#9fe0d2' : L.accent, r.range(0.15, 0.7)); const s = r.range(1, 3); q.fillRect(r.range(0, 720), r.range(0, 720), s, s); }
    } else {
      for (let i = 0; i < 120; i++) { q.fillStyle = rgba('#ffffff', r.range(0.2, 0.9)); const s = r.range(1, 3); q.fillRect(r.range(0, 720), r.range(0, 720), s, s); }
      for (let i = 0; i < 13; i++) { const x = r.range(0, 720), y = r.range(0, 720), s = r.range(50, 110), k = i % 2; wrap(x, y, 260, () => { q.fillStyle = rgba(k ? '#37336e' : '#262250', 0.4); for (const [a, b, d] of [[0, 0, 1], [-0.9, 0.2, 0.7], [0.9, 0.18, 0.75], [0.4, -0.35, 0.7], [-0.45, -0.3, 0.62]] as const) { q.beginPath(); q.ellipse(a * s, b * s, d * s, d * s * 0.55, 0, 0, 6.284); q.fill(); } }); }
    }
    v = cv; voids.set(key, v);
  }
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, L.void1); g.addColorStop(0.55, L.void0); g.addColorStop(1, L.void1);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [par, sc, al] of [[0.22, 0.75, 0.5], [0.45, 1.15, 0.9]] as const) {
    const size = 720 * sc * dpr, x0 = -(((cx * par * dpr + t * (theme(region) === 'gok' ? 6 : 1.5) * dpr * par) % size) + size) % size, y0 = -(((cy * par * dpr - (region === 0 ? t * 3 * dpr * par : 0)) % size) + size) % size;
    c.globalAlpha = al;
    for (let x = x0; x < W; x += size) for (let y = y0; y < H; y += size) c.drawImage(v, x, y, size, size);
  }
  c.globalAlpha = 1;
}
