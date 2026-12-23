/** Önceden çizilen parçalar, ışık lekeleri ve rakamlar. Hepsi kodla üretilir. */
export type Ctx = CanvasRenderingContext2D;
export const RES = 2.2;
export const INK = '#07050b';

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
export interface Part { img: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number; ox: number; oy: number }
const parts = new Map<string, Part>();
/** (ox, oy) dönme noktasıdır; çizim fonksiyonunda orijin orasıdır. */
export function part(key: string, w: number, h: number, ox: number, oy: number, draw: (c: Ctx) => void): Part {
  let p = parts.get(key);
  if (p) return p;
  const [img, c] = makeCanvas(w * RES, h * RES);
  c.scale(RES, RES); c.translate(ox, oy); c.lineJoin = c.lineCap = 'round';
  draw(c);
  const [white, wc] = makeCanvas(img.width, img.height);
  wc.drawImage(img, 0, 0); wc.globalCompositeOperation = 'source-in'; wc.fillStyle = '#fff'; wc.fillRect(0, 0, white.width, white.height);
  p = { img, white, w, h, ox, oy };
  parts.set(key, p);
  return p;
}
export function put(c: Ctx, p: Part, x: number, y: number, rot = 0, sx = 1, sy = 1, flash = 0): void {
  c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy);
  c.drawImage(p.img, -p.ox, -p.oy, p.w, p.h);
  if (flash > 0) { const a = c.globalAlpha; c.globalAlpha = a * flash; c.drawImage(p.white, -p.ox, -p.oy, p.w, p.h); c.globalAlpha = a; }
  c.restore();
}

/** Koyu silüet: kalın kontur, üstten aşağı dolgu ve sol üstten vuran kenar ışığı. */
export function ink(c: Ctx, d: string | Path2D, top: string, bot: string, rim: string, y0 = -30, y1 = 30, lw = 2.6, rimW = 2.4): Path2D {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  c.lineWidth = lw * 2; c.strokeStyle = INK; c.stroke(p);
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, top); g.addColorStop(1, bot);
  c.fillStyle = g; c.fill(p);
  c.save(); c.clip(p); c.translate(1.3, 1.8);
  c.lineWidth = rimW * 2; c.strokeStyle = rim; c.globalAlpha = 0.95;
  // kenar ışığı: yolun kendisi kaydırılıp tersinden kesilir
  const inv = new Path2D(); inv.rect(-400, -400, 800, 800); inv.addPath(p);
  c.fillStyle = rim; c.fill(inv, 'evenodd');
  c.restore();
  return p;
}
export function line(c: Ctx, d: string, color: string, w: number): void { c.strokeStyle = color; c.lineWidth = w; c.stroke(new Path2D(d)); }
export function dot(c: Ctx, x: number, y: number, r: number, color: string): void { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 6.284); c.fill(); }
export function eye(c: Ctx, x: number, y: number, r: number, color: string): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.globalAlpha = 0.6; c.fillStyle = g; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); c.restore();
  dot(c, x, y, r, color); dot(c, x, y, r * 0.45, '#fff');
}

const rgbCache = new Map<string, [number, number, number]>();
export function rgb(hex: string): [number, number, number] {
  let v = rgbCache.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v); }
  return v;
}
export const rgba = (hex: string, a: number): string => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export function mix(a: string, b: string, k: number): string {
  const x = rgb(a), y = rgb(b), f = (i: number) => Math.round(x[i]! + (y[i]! - x[i]!) * k).toString(16).padStart(2, '0');
  return '#' + f(0) + f(1) + f(2);
}

const glows = new Map<string, HTMLCanvasElement>();
export function glowSprite(color: string): HTMLCanvasElement {
  let g = glows.get(color);
  if (!g) {
    const [cv, c] = makeCanvas(96, 96);
    const gr = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, rgba(color, 0.95)); gr.addColorStop(0.22, rgba(color, 0.5)); gr.addColorStop(0.55, rgba(color, 0.14)); gr.addColorStop(1, rgba(color, 0));
    c.fillStyle = gr; c.fillRect(0, 0, 96, 96); g = cv; glows.set(color, g);
  }
  return g;
}
export function glow(c: Ctx, x: number, y: number, r: number, color: string, a = 1, sq = 1): void {
  if (r <= 0 || a <= 0.01) return;
  const o = c.globalAlpha; c.globalAlpha = o * Math.min(1, a); c.drawImage(glowSprite(color), x - r, y - r * sq, r * 2, r * 2 * sq); c.globalAlpha = o;
}
const streaks = new Map<string, HTMLCanvasElement>();
export function streak(color: string): HTMLCanvasElement {
  let s = streaks.get(color);
  if (!s) {
    const [cv, c] = makeCanvas(64, 12);
    const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.7, rgba(color, 0.95)); g.addColorStop(1, '#ffffff');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(50, 0, 64, 6); c.quadraticCurveTo(50, 12, 0, 6); c.fill();
    s = cv; streaks.set(color, s);
  }
  return s;
}

const DIG = 40;
const digits = new Map<string, HTMLCanvasElement[]>();
function digitSet(color: string): HTMLCanvasElement[] {
  let d = digits.get(color);
  if (!d) {
    d = [...'0123456789!'].map((ch) => {
      const [cv, c] = makeCanvas(DIG, DIG * 1.3);
      c.font = `900 ${DIG}px "Arial Black", "Segoe UI Black", Roboto, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = INK; c.strokeText(ch, DIG / 2, DIG * 0.68); c.fillStyle = color; c.fillText(ch, DIG / 2, DIG * 0.68);
      return cv;
    });
    digits.set(color, d);
  }
  return d;
}
export function drawNumber(c: Ctx, n: number, x: number, y: number, size: number, color: string, bang: boolean): void {
  const s = String(Math.max(1, Math.round(n))) + (bang ? '!' : ''), set = digitSet(color), w = size * 0.68;
  let px = x - ((s.length - 1) * w) / 2;
  for (const ch of s) { c.drawImage(set[ch === '!' ? 10 : +ch]!, px - size / 2, y - size * 0.65, size, size * 1.3); px += w; }
}
export function shadow(c: Ctx, x: number, y: number, r: number, a = 0.5): void {
  c.fillStyle = `rgba(3,2,8,${a})`; c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, 6.284); c.fill();
}
