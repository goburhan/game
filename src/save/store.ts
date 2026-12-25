import { ROOMS } from '../data/regions';
import { WEAPON_IDS } from '../data/weapons';
import type { RunSave, ShadowRecord, WeaponId } from '../sim/types';

export const SAVE_VERSION = 1;
const KEY = 'kut.meta', RUN = 'kut.run';
export interface Settings { music: number; sfx: number; vibrate: boolean; shake: number; numbers: boolean; calm: boolean; btn: number; lefty: boolean }
export interface LastRun { killer: string; god: string; bargains: string[]; room: number; won: boolean; shadowBeaten: boolean; weapon: WeaponId; fusions: string[] }
export interface Meta {
  v: number; ember: number; nodes: Record<string, number>; weapon: WeaponId; known: string[]; foes: string[]; shadow: ShadowRecord | null;
  /** Birlikte oyunda görünen ad. */ name: string;
  runs: number; wins: number; deaths: number; cileMax: number; cile: number; heard: string[]; last: LastRun | null; intro: boolean; taught: string[]; settings: Settings; bestTime: number;
}
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export const defaultSettings = (calm = false): Settings => ({ music: 0.7, sfx: 0.8, vibrate: true, shake: calm ? 0 : 0.8, numbers: true, calm, btn: 1, lefty: false });
export const defaultMeta = (calm = false): Meta => ({ v: SAVE_VERSION, ember: 0, nodes: {}, weapon: 'kilic', name: '', known: [], foes: [], shadow: null, runs: 0, wins: 0, deaths: 0, cileMax: 0, cile: 0, heard: [], last: null, intro: false, taught: [], settings: defaultSettings(calm), bestTime: 0 });

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Bilinen alanları türüne bakarak alır; bozuk alan varsayılana döner. */
function merge<T extends object>(def: T, raw: unknown): T {
  if (!isObj(raw)) return def;
  const out = { ...def } as Record<string, unknown>;
  for (const k of Object.keys(def)) {
    const d = (def as Record<string, unknown>)[k], r = raw[k];
    if (r === undefined) continue;
    if (d === null) out[k] = isObj(r) ? r : null;
    else if (Array.isArray(d)) { if (Array.isArray(r)) out[k] = r.filter((x) => typeof x === 'string'); }
    else if (isObj(d)) { if (isObj(r)) out[k] = Object.keys(d).length ? merge(d, r) : Object.fromEntries(Object.entries(r).filter((e) => typeof e[1] === 'number' && Number.isFinite(e[1]))); }
    else if (typeof r === typeof d && (typeof r !== 'number' || Number.isFinite(r))) out[k] = r;
  }
  return out as T;
}
function browserStore(): Store | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }

export class Saves {
  constructor(private s: Store | null = browserStore()) {}
  private read(k: string): unknown { try { const t = this.s?.getItem(k); return t ? JSON.parse(t) : null; } catch { return null; } }
  private write(k: string, v: unknown): boolean { try { this.s?.setItem(k, JSON.stringify(v)); return !!this.s; } catch { return false; } }
  loadMeta(calm = false): Meta {
    const d = defaultMeta(calm), raw = this.read(KEY);
    if (!isObj(raw) || raw.v !== SAVE_VERSION) return d;
    const m = merge(d, raw);
    if (!WEAPON_IDS.includes(m.weapon)) m.weapon = 'kilic';
    if (m.shadow && (!Array.isArray(m.shadow.boons) || typeof m.shadow.region !== 'number' || !WEAPON_IDS.includes(m.shadow.weapon))) m.shadow = null;
    m.name = m.name.slice(0, 12);
    m.cileMax = Math.max(0, Math.min(5, Math.floor(m.cileMax))); m.cile = Math.max(0, Math.min(m.cileMax, Math.floor(m.cile))); m.ember = Math.max(0, m.ember);
    return m;
  }
  saveMeta(m: Meta): boolean { return this.write(KEY, m); }
  saveRun(r: RunSave): boolean { return this.write(RUN, { v: SAVE_VERSION, r }); }
  loadRun(): RunSave | null {
    const o = this.read(RUN);
    if (!isObj(o) || o.v !== SAVE_VERSION || !isObj(o.r)) return null;
    const r = o.r as unknown as RunSave;
    const ok = Number.isInteger(r.room) && r.room >= 1 && r.room <= ROOMS && ['room', 'spring', 'boss'].includes(r.stage) && isObj(r.cfg) && WEAPON_IDS.includes(r.cfg.weapon) && isObj(r.cfg.meta)
      && [r.boons, r.fusions, r.charms, r.bargains, r.gods, r.pickLog].every(Array.isArray) && r.gods.length === 4 && isObj(r.stats) && [r.hp, r.gauge, r.rng, r.crng, r.ember, r.rerolls].every((n) => typeof n === 'number' && Number.isFinite(n)) && r.hp > 0
      && [...r.boons, ...r.fusions].every((b) => isObj(b) && typeof b.id === 'string' && [1, 2, 3].includes(b.level) && [0, 1, 2, 3].includes(b.rarity));
    return ok ? r : null;
  }
  clearRun(): void { try { this.s?.removeItem(RUN); } catch { /* depolama kapalı */ } }
}
