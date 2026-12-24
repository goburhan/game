// Başarım ve ses ölçümü: kalabalık odada kare süresi, etkin parçacık ve ses çıkış düzeyi. Kullanım: node scripts/perf.mjs [işlemci yavaşlatma çarpanı] [oda] [silah]
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const rate = Number(process.argv[2] ?? 4), room = Number(process.argv[3] ?? 17), weapon = process.argv[4] ?? 'kilic';
const s = await preview({ preview: { port: 4190, open: false }, logLevel: 'silent' }), b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const cx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await cx.newPage();
await p.addInitScript((weapon) => localStorage.setItem('kut.meta', JSON.stringify({ v: 1, weapon, runs: 3, intro: true, taught: ['move', 'attack', 'dash'] })), weapon);
await p.goto(s.resolvedUrls.local[0] + '?debug=1&bot=1&seed=5'); await p.getByRole('button', { name: 'Kamp' }).tap(); await p.getByRole('button', { name: 'Göğe tırman' }).tap(); await p.waitForTimeout(500);
await p.evaluate((room) => { const w = window.kut.debugWorld; w.immortal = true; for (const i of ['u_attack', 'u_p1', 'o_special', 'o_p1', 'm_dash', 'y_ult', 'u_p2']) w.debugBoon(i); w.debugBoon('f_yangin'); w.debugBoon('f_kartal'); w.debugGoto(room, room % 6 ? 'room' : 'boss'); w.player.gauge = 1; }, room);
const c = await cx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate });
const r = await p.evaluate(() => new Promise((done) => {
  const k = window.kut, a = k.audio, an = a.ctx.createAnalyser(); a.limiter.connect(an); const buf = new Float32Array(an.fftSize), T = []; let peak = 0, rms = 0, n = 0, foes = 0, last = performance.now(), t0 = last, voices = 0;
  const f = (t) => { T.push(t - last); last = t; an.getFloatTimeDomainData(buf); let q = 0; for (const v of buf) { q += v * v; peak = Math.max(peak, Math.abs(v)); } rms += Math.sqrt(q / buf.length); n++; foes = Math.max(foes, k.debugWorld.enemies.filter((e) => e.alive).length); if (t - t0 < 12000) requestAnimationFrame(f); else { T.sort((x, y) => x - y); done({ fps: +(1000 * T.length / (t - t0)).toFixed(1), p50: +T[T.length >> 1].toFixed(1), p95: +T[Math.floor(T.length * 0.95)].toFixed(1), p99: +T[Math.floor(T.length * 0.99)].toFixed(1), kalite: k.quality, enCokDusman: foes, sesDurumu: a.ctx.state, tepe: +peak.toFixed(2), rms: +(rms / n).toFixed(3) }); } };
  requestAnimationFrame(f);
}));
console.log(`×${rate} oda ${room}`, JSON.stringify(r)); await b.close(); await new Promise((x) => s.httpServer.close(x)); process.exit(0);
