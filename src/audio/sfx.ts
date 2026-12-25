import type { GameEvent } from '../sim/events';
import type { World } from '../sim/world';
import { pent, type AudioEngine } from './engine';

/** Yalnız sahibinin duyduğu sesler. */
const OWN = new Set(['vigor', 'hurt', 'heal', 'dropTaken', 'perfectDodge', 'ultReady', 'offer', 'boonPicked', 'dash', 'birdDive', 'shieldGain']);
/** Uzaktan, kısık duyulan sesler. */
const FAR = new Set(['swing', 'spin', 'hit', 'kill', 'star', 'bolt', 'strike', 'explode', 'quake', 'freeze', 'shatter', 'pull', 'nova', 'ult', 'suret', 'throw', 'recall', 'shieldHit', 'reflect', 'teleport']);
/** Oyun olaylarını sese çevirir. Üst üste binen aynı ses kısılır. */
export class Sfx {
  private last = new Map<string, number>(); private far = false;
  constructor(private e: AudioEngine) {}
  private gate(name: string, gap: number): number {
    if (this.far) { name = '~' + name; gap *= 1.6; }
    const t = this.e.ctx!.currentTime, l = this.last.get(name) ?? -9, d = t - l;
    if (d < gap * 0.35) return 0; this.last.set(name, t); return d < gap ? 0.45 : d < gap * 2 ? 0.75 : 1;
  }
  event(w: World, ev: GameEvent): void {
    const E = this.e, c = E.ctx; if (!c || c.state !== 'running') return;
    const other = w.net && ev.who !== w.me; if (other && OWN.has(ev.type)) return; this.far = other && FAR.has(ev.type);
    const t = c.currentTime, o = this.far ? E.far : E.sfx, rnd = 0.94 + Math.random() * 0.12;
    let v: number;
    switch (ev.type) {
      case 'swing': if (ev.s === 'shot') { if (!(v = this.gate('shot', 0.06))) return; const n = pent(ev.heavy ? 5 : 10 + ev.y2 * 2); E.tone('triangle', n * 1.5, n, t, 0.003, (ev.heavy ? 0.22 : 0.13) * v, ev.heavy ? 0.3 : 0.13, o); E.hiss('bandpass', ev.heavy ? 900 : 2600, ev.heavy ? 2200 : 4200, 1.6, t, 0.008, (ev.heavy ? 0.34 : 0.17) * v, ev.heavy ? 0.22 : 0.1, o); break; } if (!(v = this.gate('swing', 0.05))) return; E.hiss('bandpass', (ev.heavy ? 700 : 1500) * rnd, ev.heavy ? 240 : 520, 1.1, t, 0.015, (ev.heavy ? 0.5 : 0.28) * v, ev.heavy ? 0.2 : 0.11, o); break;
      case 'spin': if (!(v = this.gate('spin', 0.1))) return; E.hiss('bandpass', 500, 1900, 1.4, t, 0.06, 0.45 * v, 0.2, o); break;
      case 'hit': {
        if (ev.s === 'burn') return;
        const direct = ev.x2 === 0;
        if (direct) {
          if (!(v = this.gate('hit', 0.03))) return;
          const deg = Math.min(16, Math.floor(w.player.combo / 2));
          E.tone('sine', (ev.heavy ? 150 : 190) * rnd, ev.heavy ? 38 : 58, t, 0.002, (ev.heavy ? 0.95 : 0.6) * v, ev.heavy ? 0.24 : 0.12, o);
          E.hiss('highpass', 2600, 1500, 0.7, t, 0.001, (ev.heavy ? 0.4 : 0.25) * v, 0.05, o);
          E.tone('triangle', pent(deg + 5), pent(deg + 5), t, 0.002, 0.17 * v, 0.13, o);
          if (ev.heavy) E.hiss('lowpass', 900, 160, 0.8, t, 0.002, 0.6 * v, 0.2, o);
        } else { if (!(v = this.gate('proc' + ev.s, 0.07))) return; E.tone('triangle', 420 * rnd, 180, t, 0.002, 0.13 * v, 0.07, o); }
        if (ev.flag && (v = this.gate('crit', 0.06))) { E.tone('square', 1760, 2640, t, 0.002, 0.08 * v, 0.11, o); E.tone('sine', 2640, 3520, t + 0.02, 0.002, 0.16 * v, 0.16, o); }
        break;
      }
      case 'streak': E.tone('sawtooth', 73, 110, t, 0.03, 0.22, 0.5, o); E.tone('sine', 98, 36, t, 0.003, 0.8, 0.5, o); break;
      case 'split': if (!(v = this.gate('split', 0.08))) return; E.hiss('bandpass', 700, 240, 2, t, 0.004, 0.34 * v, 0.2, o); break;
      case 'dropTaken': if (!(v = this.gate('dropT', 0.06))) return; E.tone('sine', 330, 495, t, 0.008, 0.14 * v, 0.14, o); break;
      case 'kill': if (!(v = this.gate('kill', 0.05))) return; E.hiss('lowpass', 2400, 200, 1, t, 0.003, 0.42 * v, 0.24, o); E.tone('triangle', 320 * rnd, 60, t, 0.003, 0.34 * v, 0.2, o); break;
      case 'dash': if (ev.id) return; E.hiss('bandpass', 420, 2700, 0.9, t, 0.03, 0.42, 0.14, o); E.tone('sine', 260, 520, t, 0.01, 0.12, 0.1, o); break;
      case 'perfectDodge': E.tone('sine', 130, 32, t, 0.003, 1.1, 0.7, o); E.hiss('lowpass', 1400, 90, 1, t, 0.002, 0.6, 0.35, o); [0, 2, 4, 7].forEach((d, i) => E.tone('triangle', pent(d + 10), pent(d + 10), t + i * 0.035, 0.004, 0.16, 0.45, o)); break;
      case 'hurt': E.tone('sawtooth', 210, 60, t, 0.003, 0.36, 0.24, o); E.hiss('lowpass', 1200, 200, 1, t, 0.002, 0.6, 0.18, o); break;
      case 'shieldHit': if (!(v = this.gate('shield', 0.08))) return; E.tone('sine', ev.flag ? 1300 : 900, ev.flag ? 420 : 860, t, 0.002, 0.2 * v, 0.2, o); break;
      case 'shieldGain': E.tone('sine', pent(10), pent(12), t, 0.03, 0.2, 0.3, o); break;
      case 'star': if (!(v = this.gate('star', 0.05))) return; E.tone('sine', pent(9 + ev.v), pent(9 + ev.v), t, 0.004, 0.1 * v, 0.22, o); if (ev.v >= 7 && this.gate('seven', 1.2)) for (const [i, d] of [15, 17, 20].entries()) E.tone('sine', pent(d), pent(d), t + 0.06 + i * 0.05, 0.004, 0.1, 0.4, o); break;
      case 'bolt': if (ev.s === 'star') { E.tone('triangle', pent(10 + ev.v), pent(10 + ev.v), t, 0.003, 0.17, 0.3, o); E.hiss('highpass', 4200, 2400, 0.9, t, 0.002, 0.13, 0.1, o); break; } if (ev.s !== 'ulgen' || !(v = this.gate('bolt', 0.05))) return; E.hiss('highpass', 5200, 1700, 0.8, t, 0.001, 0.24 * v, 0.1, o); E.tone('square', 1500 * rnd, 240, t, 0.001, 0.07 * v, 0.08, o); break;
      case 'strike': if (!(v = this.gate('strike', 0.09))) return; E.hiss('highpass', 6000, 700, 0.6, t, 0.001, 0.5 * v, 0.2, o); E.tone('sine', 120, 34, t, 0.002, (ev.v > 80 ? 1 : 0.5) * v, 0.36, o); break;
      case 'explode': {
        if (!(v = this.gate('ex' + ev.s, 0.09))) return;
        if (ev.s === 'ice') { E.hiss('highpass', 3800, 7200, 1, t, 0.002, 0.26 * v, 0.18, o); E.tone('sine', 1900, 760, t, 0.002, 0.14 * v, 0.2, o); }
        else if (ev.s === 'wind' || ev.s === 'light') { E.hiss('bandpass', 500, 2400, 1, t, 0.03, 0.4 * v, 0.24, o); if (ev.s === 'light') E.tone('sine', pent(15), pent(17), t, 0.01, 0.14, 0.3, o); }
        else if (ev.s === 'steam') { E.hiss('highpass', 1700, 5200, 0.5, t, 0.01, 0.55 * v, 0.55, o); E.tone('sine', 90, 36, t, 0.003, 0.7 * v, 0.35, o); }
        else if (ev.s === 'star') { E.tone('sine', 170, 44, t, 0.003, 0.6 * v, 0.26, o); E.tone('triangle', pent(12), pent(7), t, 0.003, 0.12 * v, 0.24, o); E.hiss('bandpass', 2600, 500, 1, t, 0.003, 0.3 * v, 0.18, o); }
        else { const b = ev.s === 'meteor' || ev.s === 'drum' ? 1.3 : 1; E.tone('sine', 130, 30, t, 0.003, 0.8 * v * b, 0.42, o); E.hiss('lowpass', 2300, 110, 0.9, t, 0.003, 0.6 * v * b, 0.36, o); }
        break;
      }
      case 'quake': E.tone('sine', 105, 26, t, 0.003, 1.1, 0.55, o); E.hiss('lowpass', 750, 70, 1.2, t, 0.004, 0.9, 0.45, o); break;
      case 'freeze': if (!(v = this.gate('freeze', 0.1))) return; [15, 18, 20].forEach((d, i) => E.tone('sine', pent(d), pent(d), t + i * 0.03, 0.002, 0.12 * v, 0.24, o)); E.hiss('highpass', 6000, 4200, 1, t, 0.002, 0.17 * v, 0.14, o); break;
      case 'shatter': if (!(v = this.gate('shatter', 0.09))) return; E.hiss('highpass', 4300, 2500, 1.5, t, 0.001, 0.46 * v, 0.22, o); for (let i = 0; i < 3; i++) E.tone('sine', 2200 + Math.random() * 2400, 1500, t + i * 0.03, 0.001, 0.09 * v, 0.12, o); break;
      case 'birdDive': if (!(v = this.gate('bird', 0.14))) return; E.tone('sine', 1500 * rnd, 2400, t, 0.01, 0.07 * v, 0.09, o); break;
      case 'heal': [5, 7, 10].forEach((d, i) => E.tone('sine', pent(d), pent(d), t + i * 0.06, 0.02, 0.17, 0.35, o)); break;
      case 'pull': if (!this.gate('pull', 0.1)) return; E.hiss('bandpass', 1900, 340, 1.6, t, 0.08, 0.5, 0.2, o); break;
      case 'nova': E.hiss('bandpass', 260, 2800, 0.8, t, 0.05, 0.48, 0.5, o); E.tone('sine', 90, 44, t, 0.01, 0.6, 0.5, o); break;
      case 'ult': E.tone('sine', 98, 28, t, 0.003, 1.2, 0.85, o); E.hiss('lowpass', 2700, 80, 1, t, 0.003, 0.7, 0.5, o); [0, 5, 7, 10].forEach((d) => E.tone('sawtooth', pent(d), pent(d), t, 0.02, 0.07, 0.8, o)); break;
      case 'suret': for (let i = 0; i < 8; i++) E.tone('triangle', pent(i + 5), pent(i + 5), t + i * 0.045, 0.01, 0.18, 0.6, o); E.tone('sine', 73, 30, t, 0.004, 1.2, 1.2, o); break;
      case 'ultReady': [10, 12, 15].forEach((d, i) => E.tone('triangle', pent(d), pent(d), t + i * 0.07, 0.01, 0.17, 0.35, o)); break;
      case 'telegraph': if (!(v = this.gate('tele', 0.16))) return; E.tone('triangle', 330, 300, t, 0.01, 0.12 * v, 0.14, o); E.tone('triangle', 440, 400, t + 0.09, 0.01, 0.1 * v, 0.12, o); break;
      case 'hazard': if (!(v = this.gate('haz', 0.08))) return; E.tone('sine', ev.heavy ? 95 : 150, 40, t, 0.003, (ev.heavy ? 0.8 : 0.45) * v, 0.25, o); E.hiss('lowpass', 1100, 170, 1, t, 0.002, 0.36 * v, 0.17, o); break;
      case 'shoot': if (!(v = this.gate('shoot', 0.09))) return; E.tone('triangle', 520 * rnd, 210, t, 0.005, 0.16 * v, 0.15, o); break;
      case 'throw': E.hiss('bandpass', 2300, 3400, 2, t, 0.01, 0.4, 0.13, o); break;
      case 'recall': E.hiss('bandpass', 900, 3400, 2, t, 0.05, 0.4, 0.2, o); break;
      case 'charge': E.tone('sawtooth', 55, ev.s ? 120 : 190, t, 0.1, 0.17, ev.s ? 0.4 : 0.8, o); break;
      case 'drum': E.tone('sine', 170, 62, t, 0.003, 0.55, 0.3, o); break;
      case 'wallHit': E.tone('sine', 120, 34, t, 0.002, 0.95, 0.33, o); E.hiss('lowpass', 1500, 140, 1, t, 0.002, 0.7, 0.3, o); break;
      case 'teleport': if (!(v = this.gate('tp', 0.1))) return; E.tone('sine', 950, 190, t, 0.01, 0.15 * v, 0.22, o); break;
      case 'doorsOpen': [0, 3, 5].forEach((d, i) => E.tone('triangle', pent(d + 5), pent(d + 5), t + i * 0.08, 0.02, 0.14, 0.7, o)); E.hiss('lowpass', 340, 130, 1, t, 0.1, 0.5, 0.5, o); break;
      case 'doorEnter': E.hiss('lowpass', 400, 2400, 1, t, 0.12, 0.4, 0.25, o); E.tone('sine', 82, 60, t, 0.02, 0.5, 0.4, o); break;
      case 'offer': E.tone('sine', 73, 73, t, 0.05, 0.5, 1.1, o); break;
      case 'boonPicked': this.pick(ev.flag ? 4 : ev.v); break;
      case 'reward': [5, 8, 10].forEach((d, i) => E.tone('sine', pent(d), pent(d), t + i * 0.05, 0.01, 0.18, 0.5, o)); break;
      case 'rewardTaken': E.tone('sine', pent(10), pent(15), t, 0.01, 0.2, 0.3, o); break;
      case 'bossIntro': case 'shadowMeet': E.tone('sawtooth', 55, 49, t, 0.35, 0.36, 1.7, o); E.tone('sine', 62, 34, t + 0.1, 0.005, 1.1, 1.1, o); E.tone('sine', 62, 30, t + 0.9, 0.005, 1.1, 1.1, o); break;
      case 'bossPhase': E.tone('sawtooth', 73, 36, t, 0.05, 0.4, 1.2, o); E.hiss('lowpass', 1900, 80, 1, t, 0.02, 0.8, 0.9, o); break;
      case 'bossDown': E.tone('sine', 82, 22, t, 0.004, 1.3, 1.9, o); E.hiss('lowpass', 3200, 60, 0.8, t, 0.004, 0.9, 1.5, o); [0, 3, 5, 7, 10].forEach((d, i) => E.tone('triangle', pent(d + 5), pent(d + 5), t + 0.5 + i * 0.09, 0.02, 0.17, 1.2, o)); break;
      case 'glass': if (!(v = this.gate('glass', 0.08))) return; E.hiss('highpass', 5200, 2600, 1.2, t, 0.001, 0.4 * v, 0.2, o); for (let i = 0; i < 4; i++) E.tone('triangle', 2400 + Math.random() * 2600, 1900, t + i * 0.025, 0.001, 0.09 * v, 0.1, o); E.hiss('bandpass', 3800, 1500, 0.6, t + 0.05, 0.03, 0.14 * v, 0.55, o); break;
      case 'smoke': if (!(v = this.gate('smoke', 0.2))) return; E.hiss('bandpass', 420, 1100, 0.8, t, 0.12, 0.5 * v, 1, o); break;
      case 'headFall': E.tone('sawtooth', 190, 48, t, 0.01, 0.33, 0.5, o); break;
      case 'death': E.tone('sine', 110, 26, t, 0.004, 1.2, 1.7, o); [10, 7, 5, 3, 0].forEach((d, i) => E.tone('triangle', pent(d), pent(d), t + 0.2 + i * 0.16, 0.02, 0.17, 0.7, o)); break;
      case 'down': E.tone('sawtooth', 196, 49, t, 0.01, 0.3, 0.9, o); E.tone('sine', 98, 30, t, 0.004, 0.9, 0.8, o); break;
      case 'vigor': [0, 5, 8, 12].forEach((d, i) => E.tone('sine', pent(d), pent(d), t + i * 0.08, 0.01, 0.24, 0.6, o)); break;
      case 'helped': [5, 8, 12].forEach((d, i) => E.tone('triangle', pent(d), pent(d), t + i * 0.07, 0.01, 0.18, 0.5, o)); break;
      case 'vote': E.tone('triangle', pent(7), pent(8), t, 0.01, 0.12, 0.14, o); break;
      case 'revive': for (let i = 0; i < 7; i++) E.tone('triangle', pent(i * 2), pent(i * 2), t + i * 0.05, 0.01, 0.18, 0.7, o); break;
      case 'victory': [0, 5, 7, 10, 12, 15].forEach((d, i) => E.tone('triangle', pent(d + 5), pent(d + 5), t + i * 0.12, 0.02, 0.2, 1.7, o)); break;
      case 'lastKill': E.tone('sine', 88, 34, t, 0.004, 0.9, 0.8, o); break;
      case 'reflect': E.tone('triangle', 1300, 1900, t, 0.002, 0.2, 0.12, o); break;
      case 'dark': E.tone('sine', 220, 40, t, 0.1, 0.5, 1.2, o); break;
      default: break;
    }
  }
  /** Her nadirliğin kendi seçim sesi var; 4 = Destan. */
  private pick(r: number): void {
    const E = this.e, t = E.ctx!.currentTime, o = E.sfx, runs = [[5, 7], [5, 7, 10], [5, 8, 10, 12], [5, 7, 10, 12, 15, 17], [0, 5, 7, 10, 12, 15, 17, 20]][r] ?? [5];
    runs.forEach((d, i) => { E.tone('triangle', pent(d), pent(d), t + i * 0.06, 0.006, 0.2, 0.5 + r * 0.16, o); if (r > 1) E.tone('sine', pent(d + 10), pent(d + 10), t + i * 0.06 + 0.02, 0.006, 0.08, 0.6, o); });
    E.tone('sine', 98, 36, t, 0.004, 0.65 + r * 0.14, 0.5 + r * 0.12, o); if (r > 2) E.hiss('highpass', 5000, 9000, 0.6, t, 0.2, 0.15, 0.7, o);
  }
  ui(kind: 'tap' | 'flip' | 'buy' | 'no' | 'talk'): void {
    const E = this.e; if (!E.ctx || E.ctx.state !== 'running') return; const t = E.ctx.currentTime, o = E.sfx;
    if (kind === 'tap') E.tone('triangle', 520, 700, t, 0.003, 0.15, 0.07, o); else if (kind === 'flip') { E.hiss('bandpass', 1500, 3100, 1.2, t, 0.01, 0.3, 0.08, o); E.tone('triangle', pent(7), pent(8), t, 0.004, 0.09, 0.12, o); }
    else if (kind === 'buy') [5, 7, 10, 15].forEach((d, i) => E.tone('triangle', pent(d), pent(d), t + i * 0.06, 0.01, 0.17, 0.4, o)); else if (kind === 'no') E.tone('triangle', 200, 140, t, 0.004, 0.2, 0.14, o); else for (let i = 0; i < 4; i++) E.tone('triangle', 270 + Math.random() * 130, 230, t + i * 0.07, 0.01, 0.07, 0.06, o);
  }
}
