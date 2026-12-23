import type { Input } from '../sim/types';

const DIR: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
export class Keyboard {
  used = false; private down = new Set<string>(); private hit = new Set<string>();
  constructor(onEsc: () => void) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) { onEsc(); return; }
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (DIR[e.code] || ['KeyJ', 'KeyK', 'KeyL', 'Space'].includes(e.code)) {
        this.used = true;
        if ((e.code === 'Space' || e.code.startsWith('Arrow')) && !(document.activeElement instanceof HTMLButtonElement)) e.preventDefault();
        if (!e.repeat) this.hit.add(e.code); this.down.add(e.code);
      }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.clear());
  }
  clear(): void { this.down.clear(); this.hit.clear(); }
  read(i: Input): void {
    let x = 0, y = 0; for (const k of this.down) { const d = DIR[k]; if (d) { x += d[0]; y += d[1]; } }
    const l = Math.hypot(x, y); if (l > 0) { i.mx = x / l; i.my = y / l; }
    if (this.down.has('KeyJ')) i.attack = true; if (this.down.has('KeyK')) i.special = true;
    if (this.hit.has('KeyJ')) i.attackDown = true; if (this.hit.has('KeyK')) i.specialDown = true; if (this.hit.has('Space')) i.dashDown = true; if (this.hit.has('KeyL')) i.ultDown = true;
    this.hit.clear();
  }
}
