// Birlikte oyunun tarayıcı testi: ayrı Chrome oturumları gerçek sunucuda aynı odaya girer ve oynar.
// Kullanım: npm run build && npm run test:coop   (kurulu Chrome gerekir)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '../server/index.mjs';

mkdirSync('shots', { recursive: true });
const PORT = 4187, URL = `http://localhost:${PORT}/`, server = await serve(PORT, fileURLToPath(new globalThis.URL('../dist', import.meta.url)));
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const results = [], errs = [], ok = (what, cond, extra = '') => results.push([what, !!cond, extra]);
async function player(name, size, query, weapon = 'kilic') {
  const touch = size[0] < 1000, cx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch }), p = await cx.newPage(); p.setDefaultTimeout(6000);
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errs.push(name + ': ' + m.text())); p.on('pageerror', (e) => errs.push(name + ': ' + e.stack));
  await p.addInitScript((w) => { if (!localStorage.getItem('kut.meta')) localStorage.setItem('kut.meta', JSON.stringify({ v: 1, intro: true, weapon: w, runs: 1, nodes: { hancer: 1, gurz: 1 }, taught: ['usta', 'eye', 'ult', 'perfect'] })); }, weapon);
  await p.goto(URL + query); await p.waitForTimeout(400); return { p, cx, shot: (n) => p.screenshot({ path: `shots/coop-${name}-${n}.png` }) };
}
const layout = (p) => p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('#app *')) { if (e.closest('.debug')) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || !e.offsetParent || Number(cs.opacity) === 0) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(cs.fontSize) < 14) out.push('küçük yazı: ' + e.textContent.slice(0, 20)); if (own && (r.left < -1 || r.right > innerWidth + 1)) out.push('taşan: ' + e.textContent.slice(0, 20)); if ((e.tagName === 'BUTTON' || e.tagName === 'INPUT') && (r.height < 55.5 || r.width < 55.5)) out.push(`küçük hedef ${Math.round(r.width)}x${Math.round(r.height)}: ${e.textContent.slice(0, 16) || e.className}`); if (e.matches('.big') && r.bottom > innerHeight + 1) out.push('ekran dışında: ' + e.textContent); } return [...new Set(out)]; });
const check = async (n, p) => { const b = await layout(p); ok('düzen: ' + n, !b.length, b.slice(0, 4).join(' | ')); };
const sim = (o) => o.p.evaluate(() => { const g = window.kut, w = g.debugWorld; if (!w?.net) return null; return { me: w.me, room: w.room, stage: w.stage, phase: w.phase, tick: g.play.ls.tick, ahead: g.play.ls.ahead, foes: w.enemies.length, seats: w.seats.map((s) => [s.cfg.name, Math.round(s.player.hp), s.gone, s.player.down]), lag: Math.round(g.play.lag * 1000), crng: w.crng.s }; });

// kurucu dokunmatik ekranda arayüzden kurar
const a = await player('kurucu', [390, 844], '?debug=1&bot=1', 'gurz'); await a.shot('ana'); await a.p.getByRole('button', { name: 'Arkadaşlarla oyna' }).tap(); await a.p.waitForTimeout(250);
await a.p.getByLabel('Adın').fill('Göktürk'); await check('oda kurma', a.p); await a.shot('kapi'); await a.p.getByRole('button', { name: 'Oda kur' }).tap(); await a.p.waitForSelector('.roomcode');
const code = await a.p.locator('.roomcode b').textContent(); ok('oda kodu üretildi', /^[A-Z]{4}$/.test(code), code); const url = await a.p.locator('.url').textContent(); ok('davet adresi ağdaki adres', url.includes('?oda=' + code) && !url.startsWith('localhost'), url);
// ikinci kod yazarak, üçüncü davet bağlantısıyla girer
const b = await player('yazan', [844, 390], '?debug=1', 'asa'); await b.p.getByRole('button', { name: 'Arkadaşlarla oyna' }).tap(); await b.p.getByLabel('Adın').fill('Ayşe'); await b.p.getByLabel('Oda kodu').fill('zzzz'); await b.p.getByRole('button', { name: 'Katıl' }).tap(); await b.p.waitForTimeout(400);
ok('yanlış kod açıklanıyor', /açık bir oda yok/.test(await b.p.locator('.lmsg').textContent())); await b.p.getByLabel('Oda kodu').fill(code.toLowerCase()); await b.p.getByRole('button', { name: 'Katıl' }).tap(); await b.p.waitForSelector('.roomcode'); await check('oda, yatay', b.p); await b.shot('oda');
const c = await player('davetli', [1280, 760], `?debug=1&bot=1&oda=${code}`, 'hancer'); await c.p.getByLabel('Adın').fill('Bora'); ok('davet bağlantısı kodu dolduruyor', (await c.p.getByLabel('Oda kodu').inputValue()) === code); await c.shot('davet'); await c.p.getByRole('button', { name: 'Katıl' }).click(); await c.p.waitForSelector('.roomcode');
await a.p.waitForTimeout(300); const names = await a.p.locator('.mrow b').allTextContents(); ok('üç oyuncu odada', names.join() === 'Göktürk,Ayşe,Bora', names.join()); await check('oda, dikey', a.p); await a.shot('oda');
ok('başlatma yalnız kurucuda', (await b.p.locator('.lfoot .big').count()) === 0); await a.p.getByRole('button', { name: '3 kişiyle başla' }).tap(); await a.p.waitForTimeout(2600);
for (const o of [a, b, c]) await o.shot('savas1');
let s = await Promise.all([a, b, c].map(sim)); ok('üçü de koşuda', s.every((x) => x && x.phase !== 'offer'), JSON.stringify(s.map((x) => x && [x.me, x.tick, x.lag])));
// ortak anda aynı dünya: aynı adımda tohum durumları karşılaştırılır
const trace = (o) => o.p.evaluate(() => new Promise((done) => { const g = window.kut, l = [], ls = g.play.ls, st = ls.step.bind(ls); ls.step = () => { const r = st(); const w = ls.world; if (r && ls.tick % 30 === 0) l.push([ls.tick, w.crng.s, Math.round(w.enemies.reduce((q, e) => q + e.x * 7 + e.y * 3 + e.hp, 0) * 1e6)]); return r; }; setTimeout(() => { ls.step = st; done(l); }, 9000); }));
// bot olmayan oyuncu dokunarak dövüşür
await b.p.keyboard.down('KeyJ'); const walk = (async () => { for (let i = 0; i < 16; i++) { const k = ['KeyW', 'KeyD', 'KeyS', 'KeyA'][i % 4]; await b.p.keyboard.down(k); await b.p.waitForTimeout(500); await b.p.keyboard.up(k); } })();
const t = await Promise.all([a, b, c].map(trace)); await walk; await b.p.keyboard.up('KeyJ'); const M = t.map((l) => new Map(l.map(([k, ...v]) => [k, v.join()]))); let same = 0, diff = 0; for (const [k, v] of M[0]) if (M[1].has(k) && M[2].has(k)) { if (M[1].get(k) === v && M[2].get(k) === v) same++; else diff++; }
ok('üç ekranda aynı dünya', same > 8 && !diff, `${same} ortak an, ${diff} fark`); for (const o of [a, b, c]) await o.shot('savas2');
// b kopar: arkadaşları sürdürür, sayfayı yenileyince kaldığı yere döner
await b.p.goto(URL + 'yok.html'); await a.p.waitForTimeout(1200); s = [await sim(a)]; ok('kopan oyuncu sahneden çekildi', s[0]?.seats[1][2] === true, JSON.stringify(s[0]?.seats)); await a.shot('kopuk');
await b.p.goto(URL + '?debug=1'); await b.p.waitForTimeout(2500); let sb = await sim(b); const sa = await sim(a); ok('sayfayı yenileyen odasına döndü', sb && sb.seats[1][2] === false && Math.abs(sb.tick - sa.tick) < 60, JSON.stringify([sb?.tick, sa?.tick]));
// kart: bot olmayanın seçmesi beklenir
const wait = async (f, ms) => { const e = Date.now() + ms; while (Date.now() < e) { if (await f()) return true; await a.p.waitForTimeout(150); } return false; };
await b.p.keyboard.down('KeyJ'); const got = await wait(async () => (await b.p.locator('.offer.on .card').count()) > 0, 60000); await b.p.keyboard.up('KeyJ'); ok('kart ekranı geldi', got, JSON.stringify(await sim(b)));
const at = (await sim(a)).room;
if (got) { await b.p.waitForTimeout(900); await b.shot('kart'); await a.shot('bekleme'); ok('öbürleri bekliyor', (await sim(a)).phase === 'offer'); await b.p.locator('.card').first().tap(); ok('seçimden sonra kapılar açıldı', await wait(async () => { if ((await b.p.locator('.offer.on .card').count()) > 0) { await b.p.waitForTimeout(450); await b.p.locator('.card').first().tap({ timeout: 400 }).catch(() => 0); } return (await sim(a)).phase === 'doors'; }, 12000)); await a.p.waitForTimeout(1500); await a.shot('kapilar'); await b.shot('kapilar'); }
ok('botlar oy verince sonraki odaya geçildi', await wait(async () => (await sim(a)).room > at, 25000)); await a.p.waitForTimeout(1500); await c.shot('oda2');
// çıkış: ayrılan bitiş ekranına, sonra kampa gider; oda sürer
await b.p.locator('.pausebtn').tap(); await b.p.waitForTimeout(200); ok('menü açıkken koşu sürüyor', /Koşu sürüyor/.test(await b.p.locator('.pause h2').textContent())); await b.p.getByRole('button', { name: 'Koşuyu bırak' }).tap(); await b.p.getByRole('button', { name: 'Emin misin?' }).tap(); await b.p.waitForSelector('.end'); await b.p.waitForTimeout(300); await check('bitiş', b.p); await b.shot('bitis');
s = await Promise.all([a, c].map(sim)); ok('kalanlar oynuyor', s.every((x) => x && x.seats[1][2] === true)); await a.shot('son');
// kalan ikisi yenilince bitiş ve odaya dönüş
for (const o of [a, c]) await o.p.evaluate(() => { const g = window.kut; g.bot = null; });
const end = await wait(async () => (await a.p.locator('.end').count()) > 0, 45000); ok('ikisi de düşünce koşu bitti', end, JSON.stringify(await sim(a)));
if (end) { await a.p.waitForTimeout(300); await check('bitiş, ekip', a.p); await a.shot('bitis'); await a.p.getByRole('button', { name: 'Odaya dön' }).tap(); await a.p.waitForSelector('.roomcode'); ok('odaya dönüldü, yeniden başlatılabilir', (await a.p.locator('.lfoot .big').count()) === 1); }
const real = errs.filter((e) => !/404/.test(e)); ok('konsolda hata yok', !real.length, real.slice(0, 3).join(' | '));
await browser.close(); for (const [w, k, x] of results) console.log(k ? 'TAMAM' : 'HATA ', w, x); const bad = results.filter((r) => !r[1]).length; console.log(`${results.length - bad}/${results.length} geçti`); server.close(); process.exit(bad ? 1 : 0);
