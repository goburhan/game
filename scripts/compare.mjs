// İki yapıyı yan yana dener: aynı oda ve tohumda ateş–kuş ve buz–yel. Görüntü alır, müzik tayfının farkını ölçer.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const s = await preview({ preview: { port: 4210, open: false }, logLevel: 'silent' }), b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const one = async (name, ids) => {
  const cx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await cx.newPage();
  await p.addInitScript(() => localStorage.setItem('kut.meta', JSON.stringify({ v: 1, runs: 3, intro: true, taught: ['move', 'attack', 'dash'], settings: { sfx: 0 } })));
  await p.goto(s.resolvedUrls.local[0] + '?debug=1&bot=1&seed=5'); await p.getByRole('button', { name: 'Kamp' }).tap(); await p.getByRole('button', { name: 'Göğe tırman' }).tap(); await p.waitForTimeout(500);
  await p.evaluate((ids) => { const w = window.kut.debugWorld; w.immortal = true; for (const i of ids) w.debugBoon(i); w.debugGoto(16, 'room'); }, ids); await p.waitForTimeout(3500); await p.screenshot({ path: `shots/build-${name}-1.png` });
  const spec = await p.evaluate(() => new Promise((done) => { const a = window.kut.audio, an = a.ctx.createAnalyser(); an.fftSize = 2048; a.music.connect(an); const f = new Float32Array(1024), sum = new Array(24).fill(0); let n = 0; const id = setInterval(() => { an.getFloatFrequencyData(f); for (let i = 1; i < 1024; i++) { const k = Math.min(23, Math.floor(Math.log2(i) * 2.4)); if (Number.isFinite(f[i])) sum[k] += 10 ** (f[i] / 20); } if (++n > 160) { clearInterval(id); const t = sum.reduce((x, y) => x + y, 0); done(sum.map((x) => x / t)); } }, 50); }));
  await p.screenshot({ path: `shots/build-${name}-2.png` }); await cx.close(); return spec;
};
const [A, A2, B] = await Promise.all([one('ates-kus', ['o_attack', 'm_special', 'o_dash', 'm_ult', 'o_p1', 'm_p1', 'f_anka']), one('ates-kus-yine', ['o_attack', 'm_special', 'o_dash', 'm_ult', 'o_p1', 'm_p1', 'f_anka']), one('buz-yel', ['a_attack', 'y_special', 'a_dash', 'y_ult', 'a_p1', 'y_p1', 'f_tipi'])]);
const d = (x, y) => x.reduce((q, v, i) => q + Math.abs(v - y[i]), 0) / 2;
console.log('müzik tayfı farkı: aynı yapı', d(A, A2).toFixed(3), '| farklı yapı', d(A, B).toFixed(3)); await b.close(); process.exit(0);
