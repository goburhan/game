import { emptyInput, type Input, type RunSave } from '../sim/types';
import { World } from '../sim/world';
import { hashText, unpackInput, type Frame, type RunMsg } from './protocol';

/**
 * Sunucudan gelen adımları sırayla dünyaya uygular. Aynı adımları alan her cihaz aynı koşuyu görür.
 * Yeni odaya herkes kayıttan kurulan yeni bir dünyayla girer; sonradan yetişen de aynı kayıttan başlar.
 */
export class Lockstep {
  world: World; tick: number; readonly seat: number;
  /** Bu cihazın son uygulanan girdisinin sıra numarası. */ acked = 0;
  private queue: Frame[]; private sub = 0; private inputs: Input[];
  /** Kuyrukta bekleyen adım sayısı. */ ahead = 0;
  constructor(m: RunMsg, private snap: (tick: number, hash: number, save: RunSave) => void, private changed: (w: World) => void) {
    this.seat = m.seat; this.tick = m.tick; this.queue = m.frames; for (const f of m.frames) this.ahead += f[0];
    this.world = this.adopt(m.save ? World.load(m.save) : new World(m.cfg)); this.inputs = this.world.seats.map(() => emptyInput());
  }
  private adopt(w: World): World { w.me = this.seat; w.begin(); w.cur = w.seats[this.seat]!; return w; }
  get over(): boolean { return this.world.phase === 'dead' || this.world.phase === 'won'; }
  push(f: Frame): void { this.queue.push(f); this.ahead += f[0]; }
  /** Bir adım ilerler; kuyruk boşsa false döner. */
  step(): boolean {
    const f = this.queue[0]; if (!f) return false;
    const w = this.world, first = this.sub === 0, k = f[1];
    if (first && f[2]) for (const [s, kind, a] of f[2]) if (kind > 2) w.setGone(s, kind === 3); else w.command(s, kind === 0 ? a : kind === 1 ? 'reroll' : 'decline');
    this.inputs.forEach((inp, i) => unpackInput(inp, k[i * 4]!, k[i * 4 + 1]!, k[i * 4 + 2]!, first));
    this.acked = k[this.seat * 4 + 3]!;
    w.step(this.inputs); this.tick++; this.ahead--;
    if (++this.sub >= f[0]) { this.sub = 0; this.queue.shift(); }
    if (w.handoff) {
      const text = JSON.stringify(w.handoff), save = JSON.parse(text) as RunSave;
      this.snap(this.tick, hashText(text), save); this.world = this.adopt(World.load(JSON.parse(text) as RunSave)); this.changed(this.world);
    }
    return true;
  }
}
