import { BARGAINS } from '../data/bargains';
import { BOONS } from '../data/boons';
import { FUSIONS } from '../data/fusions';
import { REGIONS, ROOMS } from '../data/regions';
import { CHARMS } from '../data/weapons';
import type { World } from '../sim/world';
import { btn, el } from './dom';

/** ?debug=1 ile açılan geliştirici paneli. */
export class Debug {
  root = el('div', 'debug'); private info = el('pre'); private t = 0; private n = 0;
  constructor(private w: () => World | null) {
    const sel = el('select'); for (const p of [...BOONS, ...FUSIONS, ...CHARMS, ...BARGAINS]) { const o = el('option'); o.value = p.id; o.textContent = `${p.id} ${p.name}`; sel.append(o); }
    const god = btn('', 'Ölümsüz: kapalı', () => { const w = this.w(); if (w) { w.immortal = !w.immortal; god.textContent = `Ölümsüz: ${w.immortal ? 'açık' : 'kapalı'}`; } });
    const jump = (r: number, s: 'room' | 'boss') => () => { const w = this.w(); if (w && w.phase !== 'offer') w.debugGoto(r, s); };
    const box = el('div'); box.append(btn('', 'Odayı temizle', () => this.w()?.debugClear()), btn('', 'Sonraki oda', () => { const w = this.w(); if (w && w.phase !== 'offer') w.debugGoto(Math.min(ROOMS - 1, w.room + (w.idx === 4 ? 2 : 1)), 'room'); }), ...REGIONS.map((_, i) => btn('', `Patron ${i + 1}`, jump(i * 6 + 6, 'boss'))), god, btn('', 'Tecelli dolu', () => { const w = this.w(); if (w) w.player.gauge = 1; }), sel, btn('', 'Lütuf ver', () => this.w()?.debugBoon(sel.value)));
    box.hidden = true; this.root.append(btn('', 'DEBUG', () => { box.hidden = !box.hidden; }), this.info, box);
  }
  frame(dt: number, quality: number): void { this.t += dt; this.n++; if (this.t < 0.5) return; const w = this.w(); this.info.textContent = `${Math.round(this.n / this.t)} FPS k${quality}${w ? ` oda ${w.room} ${w.phase} d${w.enemies.length} e${w.fxProcessed}` : ''}`; this.t = 0; this.n = 0; }
}
