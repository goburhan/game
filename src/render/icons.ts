/** 48×48 simgeler. Hem DOM (svg) hem tuval (Path2D) aynı yolu kullanır. */
interface Shape { d: string; f?: boolean }
const S = (d: string): Shape => ({ d }); const F = (d: string): Shape => ({ d, f: true });
export const ICONS: Record<string, Shape[]> = {
  ulgen: [F('M28 3 11 27h10l-4 18 20-27H26z')],
  od: [F('M25 3c2 10 14 15 14 28a15 15 0 0 1-30 0c0-8 6-11 8-19 4 3 5 6 5 9 3-5 4-11 3-18z'), S('M24 42c-5 0-7-4-7-7 0-4 4-5 6-10 4 4 8 6 8 11 0 3-3 6-7 6z')],
  ayaz: [S('M24 4v40M7 14l34 20M41 14 7 34'), S('M18 7l6 6 6-6M18 41l6-6 6 6M6 21l8-2-2-8M42 27l-8 2 2 8M42 21l-8-2 2-8M6 27l8 2-2 8')],
  yel: [S('M5 17h24a6 6 0 1 0-6-7M5 25h33a7 7 0 1 1-7 8M5 33h15a5 5 0 1 1-5 6')],
  umay: [F('M24 41C11 35 3 21 4 7c9 2 16 8 20 17C28 15 35 9 44 7c1 14-7 28-20 34z'), S('M24 24v13M16 18l5 9M32 18l-5 9')],
  attack: [F('M40 5 20 25l3 3L43 8z'), S('M14 22l12 12M20 28 7 41M5 37l6 6')],
  asa: [S('M6 43 27 22M12 33l4 4'), F('M33 3l3.4 8.6L45 15l-8.6 3.4L33 27l-3.4-8.6L21 15l8.6-3.4z')],
  special: [S('M24 7a17 17 0 1 1-15 9M9 5v11h11'), F('M24 17l3 6 6 1-5 4 2 7-6-4-6 4 2-7-5-4 6-1z')],
  dash: [S('M8 10l12 14L8 38M20 10l12 14-12 14M32 10l10 14-10 14')],
  ult: [S('M24 5a19 19 0 1 0 .1 0zM24 5v38M5 24h38'), S('M14 14l4 4M34 14l-4 4M14 34l4-4M34 34l-4-4')],
  passive: [S('M24 5l19 19-19 19L5 24z'), F('M24 16l8 8-8 8-8-8z')],
  charm: [S('M14 5c0 7 4 10 10 12 6-2 10-5 10-12'), F('M24 17l15 25H9z')],
  heal: [F('M24 4c8 11 14 18 14 26a14 14 0 0 1-28 0c0-8 6-15 14-26z')],
  ember: [F('M24 4l13 13-5 22-8 5-8-5-5-22z'), S('M17 19l7 6 7-6M24 25v13')],
  bargain: [S('M4 25c7-11 13-14 20-14s13 3 20 14c-7 9-13 12-20 12S11 34 4 25z'), F('M24 15c4 5 4 14 0 19-4-5-4-14 0-19z')],
  elite: [F('M12 18C5 15 4 9 5 4c3 5 8 7 12 8 4-2 10-2 14 0 4-1 9-3 12-8 1 5 0 11-7 14 2 8 0 13-4 16v7l-8 3-8-3v-7c-4-3-6-8-4-16z')],
  boss: [F('M5 13l10 9 9-16 9 16 10-9-4 25H9z')],
  spring: [S('M4 17c5-5 9-5 13 0s9 5 13 0 9-5 14 0M4 29c5-5 9-5 13 0s9 5 13 0 9-5 14 0M10 40c4-4 8-4 11 0s7 4 11 0')],
  pause: [F('M12 8h8v32h-8zM28 8h8v32h-8z')],
  play: [F('M13 6l27 18-27 18z')],
  gear: [S('M24 15a9 9 0 1 0 .1 0z'), S('M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5')],
  book: [S('M24 12C18 7 11 6 5 7v31c6-1 13 0 19 5 6-5 13-6 19-5V7c-6-1-13 0-19 5zM24 12v31')],
  tree: [S('M24 44V22M24 32l-9-8M24 27l9-8'), F('M24 3c8 0 12 5 12 10 5 1 7 5 6 9s-6 6-10 4c-2 3-6 4-8 1-2 3-6 2-8-1-4 2-9 0-10-4s1-8 6-9c0-5 4-10 12-10z')],
  close: [S('M11 11l26 26M37 11 11 37')],
  link: [S('M20 28a9 9 0 0 1 0-12l7-7a9 9 0 0 1 12 12l-4 4M28 20a9 9 0 0 1 0 12l-7 7A9 9 0 0 1 9 27l4-4')],
  group: [S('M17 9a7 7 0 1 0 .1 0zM5 40c0-9 5-14 12-14s12 5 12 14M33 12a6 6 0 1 1-1 12M35 28c5 1 8 5 8 11')],
  lock: [F('M10 21h28v22H10z'), S('M16 21v-6a8 8 0 0 1 16 0v6')],
  reroll: [S('M8 24a16 16 0 0 1 28-10l5 5M41 8v11H30M40 24a16 16 0 0 1-28 10l-5-5M7 40V29h11')],
  hp: [F('M24 42C8 30 4 22 6 14 9 6 19 6 24 14c5-8 15-8 18 0 2 8-2 16-18 28z')],
  life: [S('M24 44c-3-9-13-12-13-23A13 13 0 0 1 37 21c0 11-10 14-13 23z'), F('M24 13l4 8-4 8-4-8z')],
  burn: [F('M24 5c1 9 12 13 12 24a12 12 0 0 1-24 0c0-6 5-9 7-15 3 3 4 5 4 8 2-4 2-10 1-17z')],
  chill: [S('M24 6v36M9 15l30 18M39 15 9 33')],
  star: [F('M24 4l5 14 15 1-12 9 4 15-12-9-12 9 4-15L4 19l15-1z')],
  back: [S('M30 8 14 24l16 16')],
  skull: [F('M24 5c-11 0-18 7-18 17 0 6 3 10 8 12v8h20v-8c5-2 8-6 8-12C42 12 35 5 24 5zm-7 14a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm14 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8z')],
};
export function svg(name: string, cls = ''): string {
  const l = ICONS[name] ?? ICONS.star!;
  return `<svg class="ic ${cls}" viewBox="0 0 48 48" aria-hidden="true">${l.map((s) => (s.f ? `<path d="${s.d}" fill="currentColor"/>` : `<path d="${s.d}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`)).join('')}</svg>`;
}
const paths = new Map<string, { p: Path2D; f: boolean }[]>();
export function drawIcon(c: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, color: string): void {
  let l = paths.get(name);
  if (!l) { l = (ICONS[name] ?? ICONS.star!).map((s) => ({ p: new Path2D(s.d), f: !!s.f })); paths.set(name, l); }
  c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 48, size / 48);
  c.fillStyle = c.strokeStyle = color; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round';
  for (const s of l) if (s.f) c.fill(s.p); else c.stroke(s.p);
  c.restore();
}
