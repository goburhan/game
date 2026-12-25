import { describe, expect, it } from 'vitest';
import { ROOMS } from '../src/data/regions';
import { Bot } from '../src/sim/bot';
import { World } from '../src/sim/world';
import { WEAPON_IDS, cfg, playRun } from './helpers';

/** 20 tohum dört dosyaya bölünür; dosyalar aynı anda koşar. */
export function botRuns(part: number): void {
  describe(`bot baştan sona, bölüm ${part + 1}/4`, () => {
    for (let i = part * 5; i < part * 5 + 5; i++) it(`tohum ${i + 1}`, () => {
      const w = new World(cfg(1000 + i * 37, WEAPON_IDS[(i + (i >> 2)) % WEAPON_IDS.length], { cile: i % 4 === 3 ? 1 + (i % 5) : 0 })); w.immortal = true;
      const fxs = { first: 0, taste: 0, bad: 0 };
      const log = playRun(w, new Bot(0.7), 2000, (x) => {
        for (const e of x.events) { if (e.type === 'boonPicked' && !fxs.first) fxs.first = x.run.time; if (e.type === 'hit' && !Number.isFinite(e.v)) fxs.bad++; }
        if (x.phase === 'taste' && !fxs.taste) fxs.taste = x.run.time;
      });
      expect(w.phase, `oda ${w.room} ${w.stage}`).toBe('won'); expect(w.room).toBe(ROOMS); expect(fxs.bad).toBe(0);
      expect(log.filter((l) => l.stage !== 'spring').length).toBeGreaterThanOrEqual(ROOMS - 1);
      expect(fxs.first).toBeGreaterThan(0); expect(fxs.first).toBeLessThanOrEqual(45); expect(fxs.taste - fxs.first).toBeLessThan(2);
      for (const l of log) expect(l.t, `oda ${l.room} ${l.stage} kilitlendi`).toBeLessThan(300);
    });
  });
}
