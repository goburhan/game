import type { Input } from '../sim/types';

type Btn = 'attack' | 'dash' | 'special' | 'ult';
/** Yüzer joystick ve dört düğme. Her parmak kendi işaretçisiyle izlenir. */
export class Touch {
  used = false; private joy = -1; private jx = 0; private jy = 0; private vx = 0; private vy = 0;
  private held = new Map<number, Btn>(); private hit = new Set<Btn>(); private base: HTMLElement; private knob: HTMLElement;
  constructor(private root: HTMLElement) {
    this.base = root.querySelector('.joy')!; this.knob = root.querySelector('.knob')!;
    const zone = root.querySelector<HTMLElement>('.joyzone')!;
    zone.addEventListener('pointerdown', (e) => {
      if (this.joy !== -1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); this.used = this.used || e.pointerType !== 'mouse'; this.joy = e.pointerId; this.capture(zone, e.pointerId); this.jx = e.clientX; this.jy = e.clientY; this.vx = this.vy = 0; this.show(true);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joy) return; e.preventDefault();
      const R = 54; let dx = e.clientX - this.jx, dy = e.clientY - this.jy; const d = Math.hypot(dx, dy);
      if (d > R) { this.jx += dx * (1 - R / d) * 0.6; this.jy += dy * (1 - R / d) * 0.6; dx = e.clientX - this.jx; dy = e.clientY - this.jy; }
      const l = Math.hypot(dx, dy), m = Math.min(1, l / R), k = m < 0.14 ? 0 : Math.min(1, (m - 0.14) / 0.5); this.vx = l ? (dx / l) * k : 0; this.vy = l ? (dy / l) * k : 0; this.show(true, Math.min(l, R) * (l ? dx / l : 0), Math.min(l, R) * (l ? dy / l : 0));
    });
    const end = (e: PointerEvent) => { if (e.pointerId === this.joy) { this.joy = -1; this.vx = this.vy = 0; this.show(false); } };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(t, end);
    for (const b of root.querySelectorAll<HTMLElement>('[data-b]')) {
      const id = b.dataset.b as Btn;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.used = this.used || e.pointerType !== 'mouse'; this.capture(b, e.pointerId); this.held.set(e.pointerId, id); this.hit.add(id); b.classList.add('on'); });
      const up = (e: PointerEvent) => { if (this.held.delete(e.pointerId) && ![...this.held.values()].includes(id)) b.classList.remove('on'); };
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, up);
    }
  }
  private capture(el: HTMLElement, id: number): void { try { el.setPointerCapture(id); } catch { /* işaretçi çoktan kalkmış */ } }
  private show(on: boolean, kx = 0, ky = 0): void { this.base.classList.toggle('on', on); if (on) { this.base.style.transform = `translate(${this.jx}px,${this.jy}px)`; this.knob.style.transform = `translate(${kx}px,${ky}px)`; } }
  clear(): void { this.joy = -1; this.vx = this.vy = 0; this.held.clear(); this.hit.clear(); this.show(false); for (const b of this.root.querySelectorAll('.on')) b.classList.remove('on'); }
  read(i: Input): void {
    if (this.vx || this.vy) { i.mx = this.vx; i.my = this.vy; }
    for (const b of this.held.values()) { if (b === 'attack') i.attack = true; if (b === 'special') i.special = true; }
    if (this.hit.has('attack')) i.attackDown = true; if (this.hit.has('special')) i.specialDown = true; if (this.hit.has('dash')) i.dashDown = true; if (this.hit.has('ult')) i.ultDown = true;
    this.hit.clear();
  }
}
