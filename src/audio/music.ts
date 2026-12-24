import { FUSION_BY_ID } from '../data/fusions';
import { REGIONS } from '../data/regions';
import type { GodId } from '../sim/types';
import { pent, type AudioEngine } from './engine';

export interface MusicState { mode: 'camp' | 'run' | 'end'; region: number; boss: boolean; fight: boolean; warped: boolean; counts: Partial<Record<GodId, number>>; fusions: string[]; suret: GodId | null }
type N = [step: number, deg: number, len: number, need: number];
/** Ezgiler: 32 adımlık döngü. `need`, notanın duyulması için gereken lütuf sayısıdır. */
const RIFF: Record<GodId, N[]> = {
  ulgen: [[0, 5, 2, 1], [3, 7, 1, 1], [6, 8, 2, 1], [10, 7, 1, 2], [12, 5, 2, 1], [16, 5, 2, 1], [19, 8, 1, 1], [22, 10, 2, 1], [24, 9, 1, 3], [26, 8, 2, 2], [28, 7, 2, 1], [2, 10, 1, 4], [8, 12, 1, 4], [14, 10, 1, 3], [18, 12, 1, 4], [30, 10, 1, 3], [21, 13, 1, 5], [5, 13, 1, 5]],
  od: [[0, -5, 4, 1], [6, -5, 2, 1], [8, -4, 3, 1], [14, -5, 1, 2], [16, -5, 4, 1], [22, -2, 2, 1], [24, -3, 4, 1], [30, -4, 1, 2], [3, -5, 1, 3], [11, -5, 1, 3], [19, -5, 1, 3], [27, -5, 1, 4], [12, 0, 1, 5], [28, 0, 1, 5]],
  ayaz: [[4, 15, 8, 1], [12, 17, 8, 1], [20, 14, 8, 1], [28, 12, 6, 1], [8, 20, 5, 2], [24, 19, 5, 2], [2, 17, 3, 3], [18, 15, 3, 3], [14, 22, 4, 4], [30, 20, 4, 4], [6, 19, 3, 5], [22, 17, 3, 5]],
  yel: [[0, 10, 7, 1], [8, 12, 4, 1], [12, 11, 4, 1], [16, 13, 8, 1], [26, 10, 5, 1], [6, 11, 2, 2], [24, 12, 2, 2], [10, 13, 2, 3], [14, 10, 2, 3], [22, 15, 3, 4], [30, 9, 2, 4], [4, 13, 2, 5]],
  umay: [[0, 5, 16, 1], [0, 8, 16, 1], [16, 3, 16, 1], [16, 7, 16, 1], [0, 12, 16, 2], [16, 10, 16, 2], [8, 13, 8, 4], [24, 12, 8, 4], [0, 0, 16, 3], [16, -2, 16, 3]],
};
/** Destan motifi: iki çalgı birbirine cevap verir. */
const CALL: N[] = [[0, 10, 2, 0], [2, 12, 2, 0], [4, 13, 3, 0], [8, 12, 2, 0], [10, 15, 5, 0]];
const REPLY: N[] = [[0, 15, 2, 0], [2, 13, 2, 0], [4, 12, 3, 0], [8, 10, 2, 0], [10, 8, 5, 0]];
/** Kampın ezgisi. Erlik’in ikinci evresinde bozularak geri gelir. */
const CAMP: N[] = [[0, 5, 5, 0], [6, 7, 2, 0], [8, 8, 6, 0], [16, 7, 3, 0], [20, 5, 3, 0], [24, 3, 7, 0], [32, 5, 5, 0], [38, 8, 2, 0], [40, 10, 6, 0], [48, 8, 3, 0], [52, 7, 3, 0], [56, 5, 8, 0]];

export class Music {
  st: MusicState = { mode: 'camp', region: 0, boss: false, fight: false, warped: false, counts: {}, fusions: [], suret: null };
  private step = 0; private next = 0; private timer: ReturnType<typeof setInterval> | null = null; private curve: Float32Array<ArrayBuffer>;
  constructor(private e: AudioEngine) { this.curve = new Float32Array(new ArrayBuffer(257 * 4)); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; this.curve[i] = Math.tanh(x * 3.4); } }
  start(): void { if (this.timer || !this.e.ctx) return; this.next = this.e.ctx.currentTime + 0.1; this.timer = setInterval(() => this.pump(), 45); }
  set(s: Partial<MusicState>): void { Object.assign(this.st, s); this.e.openFilter(this.st.mode === 'end' || this.st.fight ? 15000 : this.st.mode === 'camp' ? 3400 : 720, this.st.fight ? 0.12 : 0.4); }
  get bpm(): number { const s = this.st; return s.mode === 'camp' ? 84 : REGIONS[s.region]!.tempo + (s.boss ? 8 : 0); }
  private pump(): void {
    const c = this.e.ctx; if (!c || c.state !== 'running') return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    const s16 = 60 / this.bpm / 4;
    while (this.next < c.currentTime + 0.22) { this.play(this.step, this.next + (this.step % 2 ? s16 * 0.1 : 0), s16); this.step = (this.step + 1) % 256; this.next += s16; }
  }
  private play(i: number, t: number, s: number): void {
    const S = this.st, k = i % 16, hot = S.fight || S.mode === 'end';
    this.drum(k, i, t, hot);
    if (S.mode === 'camp') { for (const n of CAMP) if (n[0] === i % 64) this.voice('ulgen', n[1], t, n[2] * s, 0.85, 0); if (i % 64 === 0) this.voice('umay', 0, t, 32 * s, 0.5, 0); return; }
    if (S.warped) for (const n of CAMP) if (n[0] === i % 64) { this.voice('ayaz', n[1], t, n[2] * s, 0.9, -70); this.voice('ulgen', n[1] - 5, t + 0.03, n[2] * s, 0.8, 55); }
    // yeraltının uğultusu: alttan süren pes ses, uzak çan ve gerilimde yarım sesler
    if (i % 32 === 0) { const E = this.e, o = E.filter, L = s * 34; E.tone('sawtooth', 36.7, 36.7, t, 0.6, 0.12, L, o, 7); E.tone('sine', 73.4, 72.6, t, 0.8, 0.2, L, o); E.hiss('lowpass', 210, 120, 1, t, 1, 0.2, L * 0.8, o); }
    if (i % 128 === 64) for (const [m, a] of [[1, 0.13], [2.4, 0.06], [3.9, 0.03]] as const) this.e.tone('sine', 110 * m, 109 * m, t, 0.004, a, 3.2 / m, this.e.echo);
    if (hot && i % 64 === 48) this.e.tone('sawtooth', 77.8, 73.4, t, 0.25, 0.07, s * 14, this.e.filter);
    if (!Object.keys(S.counts).length && k % 8 === 0) this.voice('od', -5, t, s * 5, 0.3, 0);
    const fus = S.fusions.map((f) => FUSION_BY_ID[f]).filter((f) => f !== undefined), bar = Math.floor(i / 16) % 8;
    // Destan cümlesi: her sekiz ölçünün son dördünde söz iki çalgınındır
    if (fus.length && bar >= 4) {
      const f = fus[Math.floor(i / 128) % fus.length]!, who = f.gods[bar % 2]!;
      for (const n of bar % 2 ? REPLY : CALL) if (n[0] === k) this.voice(who, n[1] - (who === 'od' ? 15 : who === 'ulgen' ? 5 : who === 'umay' ? 5 : 0), t, n[2] * s, 1.15, 0);
    }
    for (const g of Object.keys(S.counts) as GodId[]) {
      const c = S.counts[g] ?? 0; if (c <= 0) continue;
      const su = S.suret === g, vol = (0.62 + Math.min(5, c) * 0.09) * (su ? 1.5 : S.suret ? 0.55 : 1) * (fus.length && bar >= 4 ? 0.65 : 1);
      for (const n of RIFF[g]) if (n[0] === i % 32 && n[3] <= c + (su ? 3 : 0)) { this.voice(g, n[1], t, n[2] * s, vol, 0); if (su) this.voice(g, n[1] + 5, t + s * 0.5, n[2] * s, vol * 0.6, 0); }
    }
  }
  private drum(k: number, i: number, t: number, hot: boolean): void {
    const E = this.e, o = E.filter, camp = this.st.mode === 'camp';
    const boom = (v: number, f = 88) => { E.tone('sine', f * 1.5, f * 0.55, t, 0.003, v, 0.42, o); E.tone('triangle', f * 2.7, f, t, 0.002, v * 0.32, 0.12, o); E.hiss('lowpass', 700, 180, 1, t, 0.002, v * 0.3, 0.1, o); };
    const rim = (v: number) => E.hiss('bandpass', 1500, 900, 3, t, 0.001, v, 0.05, o);
    if (camp) { if (k === 0) boom(0.55, 74); if (k === 6) boom(0.3, 82); if (k === 10) rim(0.12); return; }
    if (k === 0) boom(0.95); if (k === 6) boom(0.6, 96); if (k === 10) boom(0.72, 84);
    if (hot) { if (k === 3 || k === 13) boom(0.36, 120); if (k % 4 === 2) rim(0.26); if (k % 2 === 1) E.hiss('highpass', 7000, 7000, 0.7, t, 0.001, 0.06, 0.03, o); }
    if (this.st.boss && hot) { if (k === 8 || k === 14) boom(0.62, 66); if (i % 32 === 0) E.tone('sawtooth', 36.7, 36.7, t, 0.05, 0.22, 1.6, o); }
    if (i % 64 > 59) boom(0.5, 104 + (i % 4) * 9);
  }
  private voice(g: GodId, deg: number, t: number, len: number, vol: number, cents: number): void {
    const E = this.e, c = E.ctx!, f = pent(deg) * Math.pow(2, cents / 1200), o = E.filter;
    if (g === 'ulgen') {
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(f * 9, t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.28); lp.connect(o); lp.connect(E.echo);
      E.tone('sawtooth', f, f, t, 0.003, 0.2 * vol, 0.34 + len * 0.3, lp); E.tone('square', f * 2, f * 2, t, 0.002, 0.045 * vol, 0.12, lp, 6); E.hiss('bandpass', 2600, 2600, 2, t, 0.001, 0.09 * vol, 0.02, o);
    } else if (g === 'od') {
      const ws = c.createWaveShaper(); ws.curve = this.curve; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 5; const gn = c.createGain(); gn.gain.value = 0.42 * vol; ws.connect(lp); lp.connect(gn); gn.connect(o);
      E.tone('sawtooth', f, f, t, 0.006, 0.8, len * 0.95 + 0.05, ws); E.tone('sawtooth', f, f, t, 0.006, 0.5, len * 0.95 + 0.05, ws, 11);
    } else if (g === 'ayaz') {
      for (const [m, a, d] of [[1, 0.15, 1.5], [2.76, 0.07, 0.8], [5.4, 0.035, 0.35]] as const) { E.tone('sine', f * m, f * m, t, 0.002, a * vol, d, o); if (m === 1) E.tone('sine', f, f, t, 0.002, 0.08 * vol, 1.2, E.echo); }
    } else if (g === 'yel') {
      const a = Math.min(0.09, len * 0.3), n = c.createOscillator(); n.type = 'triangle'; n.frequency.setValueAtTime(f * 0.985, t); n.frequency.linearRampToValueAtTime(f, t + a); const l = c.createOscillator(); l.frequency.value = 5.2; const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.011, t + a + 0.2); l.connect(lg); lg.connect(n.frequency);
      const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(0.2 * vol, t + a); gn.gain.setValueAtTime(0.2 * vol, t + Math.max(a, len * 0.75)); gn.gain.linearRampToValueAtTime(0.0001, t + len + 0.08); n.connect(gn); gn.connect(o); gn.connect(E.echo); n.start(t); l.start(t); n.stop(t + len + 0.1); l.stop(t + len + 0.1);
      E.hiss('bandpass', f * 2, f * 2, 5, t, a, 0.09 * vol, len * 0.8, o);
    } else {
      const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(0.15 * vol, t + Math.min(0.4, len * 0.4)); gn.gain.setValueAtTime(0.15 * vol, t + len * 0.7); gn.gain.linearRampToValueAtTime(0.0001, t + len + 0.25); gn.connect(o); gn.connect(E.echo);
      const bus = c.createGain(); for (const [ff, q, a] of [[680, 5, 1], [1150, 7, 0.6], [2700, 9, 0.22]] as const) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = c.createGain(); bg.gain.value = a * 1.5; bus.connect(b); b.connect(bg); bg.connect(gn); }
      for (const d of [-9, 0, 8]) { const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f; os.detune.value = d; const og = c.createGain(); og.gain.value = 0.33; os.connect(og); og.connect(bus); os.start(t); os.stop(t + len + 0.3); }
    }
  }
}
