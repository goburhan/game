// Tarayıcıda baştan zafere tam koşu: bot oynar, kartları betik seçer. Yaklaşık 6–10 dakika sürer. Kullanım: node scripts/full-run.mjs [tohum]
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const seed = Number(process.argv[2] ?? 12), s = await preview({ preview: { port: 4200, open: false }, logLevel: 'silent' }), b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const cx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await cx.newPage(), errs = [];
p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript(() => { if (!localStorage.getItem('kut.meta')) localStorage.setItem('kut.meta', JSON.stringify({ v: 1, runs: 1, deaths: 1, intro: true, taught: ['move', 'attack', 'dash'], shadow: { weapon: 'hancer', god: 'od', region: 0, killer: 'balbal', boons: [{ id: 'o_attack', level: 1, rarity: 1, n: 0 }, { id: 'o_dash', level: 1, rarity: 0, n: 0 }] } })); });
await p.goto(`${s.resolvedUrls.local[0]}?debug=1&bot=1&seed=${seed}`); await p.getByRole('button', { name: 'Kamp' }).tap(); await p.getByRole('button', { name: 'Göğe tırman' }).tap(); await p.waitForTimeout(400);
await p.evaluate(() => { window.kut.debugWorld.immortal = true; });
const t0 = Date.now(), seen = new Set(); let room = 0, low = 99;
while (Date.now() - t0 < 14 * 60000) {
  await p.waitForTimeout(700);
  const st = await p.evaluate(() => { const w = window.kut.debugWorld; return { room: w?.room ?? 0, stage: w?.stage, phase: w?.phase, offer: document.querySelector('.offer.on') && w?.offer ? w.offer.kind : '', end: !!document.querySelector('.end'), q: window.kut.quality }; });
  if (st.end) break; low = Math.min(low, 3 - st.q);
  if (st.room !== room) { room = st.room; console.log(`oda ${room} ${st.stage} ${Math.round((Date.now() - t0) / 1000)} sn`); }
  if (st.offer) { await p.waitForTimeout(700); if (!seen.has(st.offer)) { seen.add(st.offer); await p.screenshot({ path: `shots/run-${st.offer}.png` }); } const n = await p.locator('.card').count(); if (n) await p.locator('.card').nth(Math.floor(Math.random() * n)).tap({ timeout: 1500 }).catch(() => {}); else await p.locator('.ghost').last().tap().catch(() => {}); }
  else if (st.phase === 'fight' && [4, 11, 13, 16, 17].includes(room) && !seen.has(room)) { await p.waitForTimeout(1800); seen.add(room); await p.screenshot({ path: `shots/run-oda${room}.png` }); }
}
await p.waitForTimeout(1200); await p.screenshot({ path: 'shots/run-end.png' });
const title = await p.locator('.end h1').textContent().catch(() => 'BİTMEDİ'), meta = await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('kut.meta')); return { wins: m.wins, cileMax: m.cileMax, ember: m.ember, shadow: m.shadow }; });
await p.getByRole('button', { name: 'Kampa dön' }).tap().catch(() => {}); await p.waitForTimeout(900); await p.screenshot({ path: 'shots/run-camp.png' });
console.log(title, `${Math.round((Date.now() - t0) / 1000)} sn`, JSON.stringify(meta), 'teklif türleri', [...seen].filter((x) => typeof x === 'string').join(','), 'konsol', errs.length ? errs.slice(0, 5).join(' | ') : 'temiz');
await b.close(); process.exit(title === 'BİTMEDİ' || errs.length ? 1 : 0);
