import type { Enemy } from './types';

const CELL = 96, N = 26, HALF = (N * CELL) / 2;
/** Düşmanlar için basit uzamsal ızgara; her adımda yeniden kurulur. */
export class Grid {
  private cells: Enemy[][] = Array.from({ length: N * N }, () => []);
  private maxR = 0;
  rebuild(list: Enemy[]): void {
    for (const c of this.cells) c.length = 0;
    this.maxR = 0;
    for (const e of list) {
      if (!e.alive) continue;
      this.maxR = Math.max(this.maxR, e.r);
      this.cells[this.idx(e.y) * N + this.idx(e.x)]!.push(e);
    }
  }
  private idx(v: number): number { return Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL))); }
  /** (x,y) çevresinde r + düşman yarıçapı içindekiler. Geri çağırma düşman öldürebilir. */
  query(x: number, y: number, r: number, cb: (e: Enemy) => void): void {
    const m = r + this.maxR + 24;
    const x0 = this.idx(x - m), x1 = this.idx(x + m), y0 = this.idx(y - m), y1 = this.idx(y + m);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const c = this.cells[j * N + i]!;
      for (let k = 0; k < c.length; k++) {
        const e = c[k]!;
        if (!e.alive || e.hidden || e.spawnT > 0) continue;
        const dx = e.x - x, dy = e.y - y, rr = r + e.r;
        if (dx * dx + dy * dy <= rr * rr) cb(e);
      }
    }
  }
}
