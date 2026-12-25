/** Web Audio çekirdeği: kanallar, sınırlayıcı ve ortak ses üreteçleri. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  music!: GainNode; sfx!: GainNode; /** Başka oyuncuların sesleri: aynı kanal, daha kısık. */ far!: GainNode; filter!: BiquadFilterNode; noise!: AudioBuffer; private limiter!: DynamicsCompressorNode; echo!: GainNode;
  private mv = 0.7; private sv = 0.8;
  onReady: (() => void) | null = null;

  /** İlk dokunuşta çağrılır; iOS sesi ancak böyle açar. */
  unlock(): void {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      const c = new AC(); this.ctx = c;
      this.limiter = c.createDynamicsCompressor(); this.limiter.threshold.value = -9; this.limiter.knee.value = 4; this.limiter.ratio.value = 18; this.limiter.attack.value = 0.002; this.limiter.release.value = 0.14;
      const master = c.createGain(); master.gain.value = 0.85; master.connect(this.limiter); this.limiter.connect(c.destination);
      this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900; this.filter.Q.value = 0.6;
      this.music = c.createGain(); this.filter.connect(this.music); this.music.connect(master);
      this.sfx = c.createGain(); this.sfx.connect(master); this.far = c.createGain(); this.far.gain.value = 0.32; this.far.connect(this.sfx);
      this.echo = c.createGain(); this.echo.gain.value = 0.3; const d = c.createDelay(1); d.delayTime.value = 0.31; const fb = c.createGain(); fb.gain.value = 0.34; const lp = c.createBiquadFilter(); lp.frequency.value = 2300; this.echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.filter);
      const n = c.sampleRate; this.noise = c.createBuffer(1, n, n); const b = this.noise.getChannelData(0); for (let i = 0; i < n; i++) b[i] = Math.random() * 2 - 1;
      this.volumes(this.mv, this.sv);
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start();
      this.resume(); this.onReady?.();
    } catch { this.ctx = null; }
  }
  resume(): void { if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined); }
  suspend(): void { if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => undefined); }
  volumes(m: number, s: number): void { this.mv = m; this.sv = s; if (!this.ctx) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(m * 0.62, t, 0.05); this.sfx.gain.setTargetAtTime(s * 0.8, t, 0.02); }
  openFilter(hz: number, time = 0.25): void { if (this.ctx) this.filter.frequency.setTargetAtTime(hz, this.ctx.currentTime, time); }

  env(t: number, a: number, peak: number, d: number, out: AudioNode): GainNode { const g = this.ctx!.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; }
  tone(type: OscillatorType, f0: number, f1: number, t: number, a: number, peak: number, d: number, out: AudioNode, detune = 0): void {
    if (f0 > 18000) return; // kulağın duymadığı üst sesler (Ayaz Sureti’nin çanları)
    const o = this.ctx!.createOscillator(); o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
    o.connect(this.env(t, a, peak, d, out)); o.start(t); o.stop(t + a + d + 0.03);
  }
  hiss(type: BiquadFilterType, f0: number, f1: number, q: number, t: number, a: number, peak: number, d: number, out: AudioNode): void {
    const s = this.ctx!.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = this.ctx!.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d);
    s.connect(f); f.connect(this.env(t, a, peak, d, out)); s.start(t, Math.random() * 0.8); s.stop(t + a + d + 0.03);
  }
}
const PENTA = [0, 3, 5, 7, 10];
/** Re minör pentatonik: derece → frekans. 0 = re (146,8 Hz). */
export const pent = (deg: number): number => { const o = Math.floor(deg / 5), k = ((deg % 5) + 5) % 5; return 146.83 * Math.pow(2, o + PENTA[k]! / 12); };
