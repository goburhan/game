import { describe, expect, it } from 'vitest';
import { Saves, defaultMeta, type Store } from '../src/save/store';
import { WEAPON_IDS } from '../src/data/weapons';
import { World } from '../src/sim/world';
import { Bot } from '../src/sim/bot';
import { cfg, fight, playRun } from './helpers';

const mem = (): Store & { d: Map<string, string> } => { const d = new Map<string, string>(); return { d, getItem: (k) => d.get(k) ?? null, setItem: (k, v) => { d.set(k, v); }, removeItem: (k) => { d.delete(k); } }; };
const midRun = (seed: number): World => { const w = new World(cfg(seed, 'hancer')); w.immortal = true; playRun(w, new Bot(0.8), 90); return w; };

describe('kayıt', () => {
  it('meta yazılır ve aynen okunur', () => {
    const s = new Saves(mem()), m = defaultMeta(); m.ember = 42; m.nodes.can = 2; m.known.push('u_attack'); m.settings.btn = 1.3; m.shadow = { weapon: 'gurz', boons: [{ id: 'o_attack', level: 2, rarity: 1, n: 0 }], god: 'od', region: 1, killer: 'balbal' };
    expect(s.saveMeta(m)).toBe(true); expect(s.loadMeta()).toEqual(m);
  });
  it('koşu kaydı oda başından aynı sonuçla sürer', () => {
    const s = new Saves(mem()), a = midRun(21); expect(a.room).toBeGreaterThan(2); s.saveRun(a.snapshot!);
    const r = s.loadRun()!; expect(r).toBeTruthy();
    const go = (): World => { const w = new World(r.cfg, JSON.parse(JSON.stringify(r))); w.immortal = true; w.begin(); return w; };
    const x = go(), y = go(); expect(x.room).toBe(a.snapshot!.room); expect(x.boons.map((b) => b.id + b.level)).toEqual(a.snapshot!.boons.map((b) => b.id + b.level)); expect(x.fusions.length).toBe(a.snapshot!.fusions.length);
    expect(fight(x, 20).digest).toBe(fight(y, 20).digest); s.clearRun(); expect(s.loadRun()).toBeNull();
  });
  it('bozuk, eski ve eksik kayıtlar oyunu çökertmez', () => {
    const good = JSON.parse(JSON.stringify(midRun(4).snapshot!)) as Record<string, unknown>;
    const bad: string[] = ['', '{', 'null', '[]', '7', '"x"', '{"v":0}', '{"v":99,"r":{}}', '{"v":1}', '{"v":1,"r":null}'];
    for (const k of Object.keys(good)) for (const v of [null, 'x', -5, {}, [], [null], [{ id: 'yok', level: 1, rarity: 0, n: 0 }]]) bad.push(JSON.stringify({ v: 1, r: { ...good, [k]: v } }));
    let kept = 0;
    for (const t of bad) {
      const st = mem(); st.d.set('kut.run', t); st.d.set('kut.meta', t); const s = new Saves(st); const m = s.loadMeta(); expect(m.settings.btn).toBe(1); expect(m.v).toBe(1);
      const r = s.loadRun(); if (r) { kept++; const w = new World(r.cfg, r); w.begin(); const l = fight(w, 1.5); expect(l.bad, t.slice(0, 80)).toBe(0); }
    }
    expect(kept).toBeLessThan(bad.length / 2);
    const m = defaultMeta() as unknown as Record<string, unknown>;
    for (const k of Object.keys(m)) for (const v of [null, 'x', -5, {}, [], [null, 3]]) { if (k === 'v') continue; const st = mem(); st.d.set('kut.meta', JSON.stringify({ ...m, [k]: v })); const o = new Saves(st).loadMeta(); expect(typeof o.ember).toBe('number'); expect(Array.isArray(o.known)).toBe(true); expect(typeof o.settings.music).toBe('number'); expect(WEAPON_IDS).toContain(o.weapon); }
  });
  it('depolama kapalıyken ya da doluyken hata fırlatmaz', () => {
    const boom = (): never => { throw new Error('kapalı'); }; const s = new Saves({ getItem: boom, setItem: boom, removeItem: boom });
    expect(s.loadMeta().ember).toBe(0); expect(s.loadRun()).toBeNull(); expect(s.saveMeta(defaultMeta())).toBe(false); s.clearRun(); expect(new Saves(null).loadMeta().v).toBe(1);
  });
});
