import { ENEMIES } from '../data/enemies';
import { GOD_IDS } from '../data/gods';
import { ERLIK_ROOM, REGIONS, ROOMS, type LayoutDef } from '../data/regions';
import { TUNE } from '../data/tuning';
import { Rng } from './rng';
import type { Arena, Door, EnemyKind, GodId, RewardKind } from './types';
import { cos, hypot, sin } from './dmath';

/** Ek engeller: oda büyüdükçe orta boş kalmasın. Yerleri düzene bağlıdır, her seferinde aynı çıkar. */
function scatter(def: LayoutDef, region: number, layout: number, size: number, arena: Arena): void {
  const rng = new Rng(7919 + region * 131 + layout * 17), want = Math.round((size * size - 1) * 2.6), used = [...arena.pillars, ...arena.pits, ...arena.vents];
  const bag: ('pillars' | 'pits' | 'vents')[] = ['pillars', 'pillars', 'pillars']; if (def.pits.length) bag.push('pits', 'pits'); if (def.vents.length) bag.push('vents', 'vents');
  for (let k = 0, n = 0; k < 240 && n < want; k++) {
    const x = rng.range(-arena.w / 2, arena.w / 2), y = rng.range(-arena.h / 2, arena.h / 2), kind = bag[n % bag.length]!, r = kind === 'pillars' ? rng.range(30, 44) : rng.range(50, 68);
    if (edgeDist(arena, x, y) < r + 90 || (Math.abs(x) < 170 && y > arena.h / 2 - 330) || used.some((o) => hypot(o.x - x, o.y - y) < o.r + r + 150)) continue;
    const o = { x, y, r }; arena[kind].push(o); used.push(o); n++;
  }
}

export function buildArena(def: LayoutDef, region: number, layout: number, size = 1): Arena {
  const poly = def.poly.map(([x, y]): [number, number] => [x * size, y * size]);
  const edges: Arena['edges'] = [];
  let w = 0, h = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1;
    // köşeler saat yönünde; içe bakan dik
    edges.push({ x: a[0], y: a[1], nx: -dy / l, ny: dx / l });
    w = Math.max(w, Math.abs(a[0]) * 2); h = Math.max(h, Math.abs(a[1]) * 2);
  }
  const c = (l: [number, number, number][]) => l.map(([x, y, r]) => ({ x: x * size, y: y * size, r }));
  const arena: Arena = { w, h, poly, edges, pillars: c(def.pillars), pits: c(def.pits), vents: c(def.vents), region, layout };
  if (size > 1 && layout < 90) scatter(def, region, layout, size, arena);
  return arena;
}

export function edgeDist(a: Arena, x: number, y: number): number {
  let d = Infinity;
  for (const e of a.edges) d = Math.min(d, (x - e.x) * e.nx + (y - e.y) * e.ny);
  return d;
}

/** Daireyi arena içinde tutar. Duvara veya sütuna değdiyse true döner. */
export function collide(a: Arena, o: { x: number; y: number }, r: number, pits: boolean): boolean {
  let hit = false;
  for (const c of a.pillars) {
    const dx = o.x - c.x, dy = o.y - c.y, d = hypot(dx, dy), m = c.r + r;
    if (d < m) { const k = d || 1; o.x = c.x + ((dx || 1) / k) * m; o.y = c.y + (dy / k) * m; hit = true; }
  }
  if (pits) for (const c of a.pits) {
    const dx = o.x - c.x, dy = o.y - c.y, d = hypot(dx, dy), m = c.r + r * 0.4;
    if (d < m) { const k = d || 1; o.x = c.x + ((dx || 1) / k) * m; o.y = c.y + (dy / k) * m; }
  }
  for (let k = 0; k < 2; k++) for (const e of a.edges) {
    const d = (o.x - e.x) * e.nx + (o.y - e.y) * e.ny;
    if (d < r) { o.x += e.nx * (r - d); o.y += e.ny * (r - d); hit = true; }
  }
  return hit;
}

export const inPit = (a: Arena, x: number, y: number): boolean => a.pits.some((c) => hypot(x - c.x, y - c.y) < c.r);

export function freeSpot(a: Arena, rng: Rng, px: number, py: number, minD: number, maxD = 460): { x: number; y: number } {
  let best = { x: 0, y: 0 }, bestScore = -Infinity;
  for (let i = 0; i < 30; i++) {
    const t = rng.range(0, 6.2832), q = rng.range(minD, maxD), far = i > 21, x = far ? rng.range(-a.w / 2, a.w / 2) : px + cos(t) * q, y = far ? rng.range(-a.h / 2, a.h / 2) : py + sin(t) * q;
    if (edgeDist(a, x, y) < 40 || a.pits.some((c) => hypot(x - c.x, y - c.y) < c.r + 24) || a.pillars.some((c) => hypot(x - c.x, y - c.y) < c.r + 28)) continue;
    const d = hypot(x - px, y - py);
    if (d >= minD && d <= maxD) return { x, y };
    const s = -Math.abs(d - (minD + maxD) / 2);
    if (s > bestScore) { bestScore = s; best = { x, y }; }
  }
  return best;
}

export const regionOf = (n: number): number => Math.floor((n - 1) / 6);
export const indexOf = (n: number): number => (n - 1) % 6;

export function enemyCount(n: number, crew = 1): number {
  return Math.round((TUNE.count.from + ((TUNE.count.to - TUNE.count.from) * (n - 1)) / (ROOMS - 2)) * (1 + TUNE.coop.count * (crew - 1)));
}

/** Odanın dalgaları. Her dalga düşman türü listesidir. */
const CAP: Partial<Record<EnemyKind, number>> = { davulcu: 1, yarik: 2, balbal: 2, boynuzlu: 3, albasti: 3, kozcu: 3 };
/** Kalabalığı taşıyan ucuz türler. */
const FODDER: EnemyKind[] = ['kormos', 'cor', 'hortlak', 'kuzgun'];
export const attackerCap = (n: number): number => Math.min(TUNE.attackers.max, TUNE.attackers.from + Math.floor((n - 1) / TUNE.attackers.every));

export function buildWaves(rng: Rng, n: number, crew = 1): EnemyKind[][] {
  const reg = REGIONS[regionOf(n)]!, idx = indexOf(n);
  const pool = reg.rooms[idx]!;
  const total = enemyCount(n, crew);
  const waves = TUNE.wave.min + regionOf(n);
  const out: EnemyKind[][] = [];
  let used = 0;
  for (let k = 0; k < waves; k++) {
    const want = Math.round((total * (k + 1)) / waves) - used;
    const wave: EnemyKind[] = [];
    let left = want;
    // tanıtılan tür ilk dalgada tek başına ya da çift gelir
    if (k === 0) { const f = pool[0]!, c = ENEMIES[f].pack ?? 1; for (let j = 0; j < c; j++) wave.push(f); left -= c; }
    while (left > 0) {
      const ok = pool.filter((x) => wave.filter((y) => y === x).length < Math.ceil((CAP[x] ?? 99) * (1 + 0.5 * (crew - 1))) && (ENEMIES[x].pack ?? 1) <= left + 1);
      const kind = ok.length ? rng.weighted(ok, (x) => (FODDER.includes(x) ? 1.6 : 1)) : 'kormos', c = ENEMIES[kind].pack ?? 1;
      for (let j = 0; j < c; j++) wave.push(kind);
      left -= c;
    }
    used += want;
    out.push(wave);
  }
  return out;
}

export function rollGods(rng: Rng): GodId[] { return rng.shuffle([...GOD_IDS]).slice(0, 4); }

export interface DoorCtx {
  gods: GodId[]; owned: Record<GodId, number>; charmTaken: boolean; hpRatio: number; bargains: number; cile: number;
}

/** Bir sonraki oda için kapılar. En az biri her zaman tanrı lütfudur. */
export function rollDoors(rng: Rng, nextRoom: number, c: DoorCtx): { reward: RewardKind; god: GodId | null }[] {
  const idx = indexOf(nextRoom), region = regionOf(nextRoom);
  const pickGod = (not: GodId[]): GodId => {
    const l = c.gods.filter((g) => !not.includes(g));
    return rng.weighted(l.length ? l : c.gods, (g) => (c.owned[g] > 0 ? TUNE.godBias : 1));
  };
  const first = pickGod([]);
  const doors: { reward: RewardKind; god: GodId | null }[] = [{ reward: 'boon', god: first }];
  const used: GodId[] = [first];
  // Can kapısı sık çıkar; her bölgenin üçüncü odasından önce kesindir.
  const wantHp = idx === 2 || rng.chance(0.45), n = wantHp || rng.chance(0.55) ? 3 : 2;
  const wantCharm = region < 2 && !c.charmTaken && idx >= 1 && (idx >= 4 || rng.chance(0.4));
  if (wantCharm) doors.push({ reward: 'charm', god: null });
  if (wantHp) doors.push({ reward: 'hp', god: null });
  while (doors.length < n) {
    const has = (k: RewardKind) => doors.some((d) => d.reward === k);
    const opts: [RewardKind, number][] = [
      ['boon', doors.filter((d) => d.reward === 'boon').length > 1 ? 0 : 46],
      ['elite', nextRoom < 3 || has('elite') ? 0 : 16 + (c.cile === 1 || c.cile === 5 ? 14 : 0)],
      ['bargain', nextRoom < 4 || nextRoom > ERLIK_ROOM || has('bargain') || c.bargains >= 4 ? 0 : 16],
      ['heal', has('heal') || c.hpRatio > 0.95 ? 0 : c.hpRatio < 0.5 ? 26 : 10],
      ['ember', has('ember') ? 0 : 12],
    ];
    const kind = rng.weighted(opts, (o) => o[1])[0];
    const god = kind === 'boon' || kind === 'elite' ? pickGod(used) : null;
    if (god) used.push(god);
    doors.push({ reward: kind, god });
  }
  return rng.shuffle(doors);
}

/**
 * Kapılar oyuncuların biraz yukarısında yerden yükselir; geniş odada duvara kadar yürünmez.
 * Uygun yer çıkmazsa ya da yer verilmezse üst duvara dizilirler.
 */
export function placeDoors(a: Arena, list: { reward: RewardKind; god: GodId | null }[], to: Door['to'], at?: { x: number; y: number }[]): Door[] {
  if (at?.length) {
    const mx = at.reduce((s, p) => s + p.x, 0) / at.length, my = at.reduce((s, p) => s + p.y, 0) / at.length, gap = 150;
    const fits = (x: number, y: number): boolean => edgeDist(a, x, y) > 70 && !a.pillars.some((c) => hypot(x - c.x, y - c.y) < c.r + 74) && !a.pits.some((c) => hypot(x - c.x, y - c.y) < c.r + 70) && !at.some((p) => hypot(x - p.x, y - p.y) < 110);
    for (const dy of [-230, -290, -180, -360, -440, 200, 260, 330, -540]) for (const dx of [0, -60, 60, -120, 120, -190, 190, -270, 270, -360, 360]) {
      const l = list.map((d, i) => ({ x: mx + dx + (i - (list.length - 1) / 2) * gap, y: my + dy, reward: d.reward, god: d.god, to }));
      if (l.every((d) => fits(d.x, d.y))) return l;
    }
  }
  const topY = -a.h / 2 + 30;
  const half = Math.max(...a.poly.filter((p) => p[1] < -a.h / 2 + 1).map((p) => p[0]));
  const span = Math.min(150, (half * 2 - 40) / Math.max(1, list.length - 1 || 1));
  return list.map((d, i) => ({ x: (i - (list.length - 1) / 2) * span, y: topY, reward: d.reward, god: d.god, to }));
}
