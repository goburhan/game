// Tarayıcı testi: hata ayıklama paneli olmadan, gerçek çok parmaklı dokunma olaylarıyla oynar.
// Kullanım: npm run build && npm run test:browser   (kurulu Chrome gerekir)
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = await preview({ preview: { port: 4180, strictPort: false, open: false }, logLevel: 'silent' });
const URL = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const results = [];

async function run([W, H]) {
  const name = `${W}x${H}`, errs = [];
  const ok = (what, cond, extra = '') => results.push([name, what, !!cond, extra]);
  const cx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await cx.newPage(); p.setDefaultTimeout(5000);
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
  const cdp = await cx.newCDPSession(p), fingers = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, [x, y]]) => ({ id, x, y })) });
  const down = async (id, x, y) => { fingers.set(id, [x, y]); await send('touchStart'); };
  const move = async (id, x, y) => { fingers.set(id, [x, y]); await send('touchMove'); };
  const up = async (id) => { if (fingers.delete(id)) await send('touchEnd'); };
  const lift = async () => { for (const id of [...fingers.keys()]) await up(id); };
  const mid = async (s) => { const b = await p.locator(s).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const wait = (ms) => p.waitForTimeout(ms);
  const on = (s) => p.evaluate((q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none' && (e.classList.contains('on') || !q.includes('offer')); }, s);
  const room = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('kut.run')).r.room; } catch { return 0; } });
  /** Görünen yazıların boyu, taşma ve dokunma hedefleri. */
  const layout = async (where) => {
    const bad = await p.evaluate(() => {
      const out = [], W = innerWidth, H = innerHeight;
      for (const e of document.querySelectorAll('#app *')) {
        const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || !e.offsetParent || Number(cs.opacity) === 0) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (own && parseFloat(cs.fontSize) < 14) out.push(`küçük yazı ${cs.fontSize}: ${e.textContent.slice(0, 24)}`);
        if (own && (r.left < -1 || r.right > W + 1)) out.push(`yandan taşan: ${e.textContent.slice(0, 24)}`);
        if (own && e.scrollWidth > e.clientWidth + 2 && cs.display !== 'inline') out.push(`sığmayan: ${e.textContent.slice(0, 24)}`);
        if (e.tagName === 'BUTTON' && (r.height < 55.5 || r.width < 55.5)) out.push(`küçük düğme ${Math.round(r.width)}x${Math.round(r.height)}: ${e.textContent.slice(0, 20) || e.className}`);
      }
      const at = document.querySelector('.menus > :last-child, .offer.on'); if (at) for (const b of at.querySelectorAll('.big, .ghost, .card')) { const r = b.getBoundingClientRect(); if (!b.closest('.nodes, .cbody, .sbody, .build') && (r.bottom > H + 1 || r.top < -1)) out.push(`ekran dışında: ${b.textContent.slice(0, 20)}`); }
      return [...new Set(out)];
    });
    ok(`düzen: ${where}`, !bad.length, bad.slice(0, 4).join(' | '));
  };

  await p.goto(URL); await wait(700);
  ok('panel normal oyunda yok', await p.evaluate(() => !document.querySelector('.debug') && !('kut' in window)));
  await layout('ilk ekran');
  await p.getByRole('button', { name: 'Başla' }).tap(); await wait(300); await layout('giriş');
  for (let i = 0; i < 4 && !(await on('.ctl')); i++) { await p.locator('.intro').tap().catch(() => {}); await wait(250); }
  const t0 = Date.now(); ok('koşu başladı', await on('.ctl')); await wait(500); await layout('savaş');
  const sizes = await p.evaluate(() => [...document.querySelectorAll('.cb')].map((e) => [e.dataset.b, e.offsetWidth])); ok('düğme boyları', sizes.every(([b, w]) => w >= (b === 'attack' ? 84 : 56)), JSON.stringify(sizes));

  // üç parmak aynı anda: yürüme, saldırı, atılma
  const A = await mid('.atk'), D = await mid('.dash'), S = await mid('.spec'), J = [W * 0.2, H * 0.72];
  await down(1, ...J); await move(1, J[0] + 10, J[1] - 40); await down(2, ...A); await down(3, ...D); await wait(120);
  const three = await p.evaluate(() => [document.querySelector('.joy').classList.contains('on'), document.querySelector('.atk').classList.contains('on'), document.querySelector('.dash').classList.contains('on'), document.querySelectorAll('.pips .f').length]);
  ok('üç parmak birlikte, atılma harcandı', three[0] && three[1] && three[2] && three[3] < 2, JSON.stringify(three));
  await p.screenshot({ path: `shots/${name}-touch.png` }); await up(3);

  /** Dokunarak savaş: saldırı basılı, çubuk döner, ara sıra atılma ve özel. `stop` doğru dönünce biter. */
  const battle = async (limit, stop) => {
    const s = Date.now(); let i = 0; if (!fingers.has(1)) { await down(1, ...J); } if (!fingers.has(2)) await down(2, ...A);
    while (Date.now() - s < limit) { if (await stop()) { await lift(); return true; } const a = i * 0.8; await move(1, J[0] + Math.cos(a) * 34, J[1] + Math.sin(a) * 34); if (i % 7 === 3) { await down(3, ...D); await up(3); } if (i % 9 === 5) { await down(4, ...S); await up(4); } i++; await wait(140); }
    await lift(); return false;
  };
  const cleared = await battle(60000, () => on('.offer')); const t1 = (Date.now() - t0) / 1000; ok('oda dokunarak temizlendi, ilk güç ≤45 sn', cleared && t1 <= 45, `${t1.toFixed(1)} sn`);
  if (cleared) {
    await wait(900); await layout('kartlar'); await p.screenshot({ path: `shots/${name}-play-cards.png` });
    await p.locator('.card').first().tap(); await wait(900); ok('güç tadımı hemen açıldı', await p.evaluate(() => document.querySelector('.skip').classList.contains('on')));
    await battle(9000, () => p.evaluate(() => !document.querySelector('.skip').classList.contains('on'))); await wait(400); await p.screenshot({ path: `shots/${name}-play-doors.png` });
    // kapıya yürü: kapılar biraz yukarıda açılır; o hizaya çıkıp iki yana tara
    await down(1, ...J); for (const [x, y, ms] of [[0, -44, 620], [-44, 0, 550], [44, 0, 1100], [0, -44, 130], [-44, 0, 1100], [0, 44, 260], [44, 0, 1300], [0, 44, 130], [-44, 0, 1500]]) { if ((await room()) > 1) break; await move(1, J[0] + x, J[1] + y); await wait(ms); } await lift(); await wait(400);
    ok('kapıdan 2. odaya geçildi', (await room()) === 2);
    await p.reload(); await wait(700); const cont = p.getByRole('button', { name: 'Devam et' }); ok('sekme kapanınca koşu duruyor', await cont.count()); await cont.tap(); await wait(600);
    ok('koşu 2. odadan sürüyor, güç yerinde', (await room()) === 2 && (await p.locator('.pow, .pows .pw').count()) >= 1);
  }
  // duraklat, ayarlar, solak düzen
  await p.locator('.pausebtn').tap(); await wait(250); await layout('duraklatma'); await p.getByRole('button', { name: 'Ayarlar' }).tap(); await wait(250); await layout('ayarlar');
  await p.locator('.set', { hasText: 'Solak düzen' }).tap(); await wait(100); await p.locator('.panel >> nth=-1').getByRole('button', { name: 'Geri' }).tap(); await p.getByRole('button', { name: 'Devam' }).tap(); await wait(250);
  const left = await p.evaluate(() => [...document.querySelectorAll('.cb')].map((e) => e.getBoundingClientRect()).every((r) => r.left >= 0 && r.right < innerWidth / 2 + 40 && r.bottom <= innerHeight)); ok('solak düzen düğmeleri sola alır', left); await p.screenshot({ path: `shots/${name}-lefty.png` });
  // ölüm: kıpırdamadan dur
  const dead = await p.waitForSelector('.end', { timeout: 150000 }).then(() => true, () => false); ok('ölünce bitiş ekranı geldi', dead);
  if (dead) { await wait(400); await layout('bitiş'); await p.screenshot({ path: `shots/${name}-play-end.png` }); await p.getByRole('button', { name: 'Tekrar' }).tap(); await wait(500); ok('tek dokunuşla yeni koşu', (await on('.ctl')) && (await room()) === 1);
    await p.locator('.pausebtn').tap(); await p.getByRole('button', { name: 'Koşuyu bırak' }).tap(); await p.getByRole('button', { name: 'Emin misin?' }).tap(); await wait(300); await p.getByRole('button', { name: 'Kampa dön' }).tap(); await wait(400); await layout('kamp'); await p.getByRole('button', { name: 'Fidan', exact: true }).tap(); await wait(250); await layout('fidan');
    const before = await p.locator('.node').count(); await p.locator('.node').first().tap(); await wait(200); ok('fidandan düğüm alınabiliyor', before === 8 && (await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kut.meta')).nodes).length)) === 1);
    await p.locator('.panel >> nth=-1').getByRole('button', { name: 'Geri' }).tap(); await p.getByRole('button', { name: 'Kodeks' }).tap(); await wait(300); await layout('kodeks'); }
  ok('konsolda hata yok', !errs.length, errs.slice(0, 3).join(' | ')); await cx.close();
}
/** Masaüstü: yalnızca klavyeyle bir oda ve hata ayıklama paneli. */
async function desktop() {
  const name = 'klavye', errs = [], ok = (what, cond, extra = '') => results.push([name, what, !!cond, extra]);
  const cx = await browser.newContext({ viewport: { width: 1280, height: 760 } }), p = await cx.newPage(); p.setDefaultTimeout(5000);
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(() => { if (!localStorage.getItem('kut.meta')) localStorage.setItem('kut.meta', JSON.stringify({ v: 1, intro: true })); });
  await p.goto(URL); await p.getByRole('button', { name: 'Başla' }).click(); await p.waitForTimeout(500);
  const pips = () => p.evaluate(() => document.querySelectorAll('.pips .f').length), offer = () => p.evaluate(() => document.querySelector('.offer').classList.contains('on'));
  await p.keyboard.down('KeyW'); await p.waitForTimeout(150); await p.keyboard.press('Space'); await p.waitForTimeout(90); ok('boşluk atılma harcar', (await pips()) < 2); await p.keyboard.up('KeyW');
  await p.keyboard.down('KeyJ'); const t = Date.now(); for (let i = 0; Date.now() - t < 45000 && !(await offer()); i++) { const k = ['KeyW', 'KeyD', 'KeyS', 'KeyA'][i % 4]; await p.keyboard.down(k); await p.waitForTimeout(260); await p.keyboard.up(k); if (i % 5 === 2) await p.keyboard.press('KeyK'); }
  await p.keyboard.up('KeyJ'); ok('oda klavyeyle temizlendi', await offer()); await p.waitForTimeout(900); await p.screenshot({ path: 'shots/desktop-cards.png' }); await p.locator('.card').first().click(); await p.waitForTimeout(700); await p.screenshot({ path: 'shots/desktop-taste.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok('Escape duraklatır', await p.locator('.pause').count()); await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok('Escape sürdürür', !(await p.locator('.pause').count()));
  await p.goto(URL + '?debug=1'); await p.waitForTimeout(400); const c = p.getByRole('button', { name: 'Devam et' }); if (await c.count()) await c.click(); else await p.getByRole('button', { name: 'Kamp' }).click(); await p.waitForTimeout(400);
  await p.locator('.debug button').first().click(); await p.waitForTimeout(150); const txt = await p.locator('.debug').textContent(); ok('hata ayıklama paneli açılıyor', /FPS/.test(txt) && (await p.locator('.debug button').count()) >= 4, (await p.locator('.debug button').allTextContents()).join(', '));
  await p.screenshot({ path: 'shots/desktop-debug.png' }); ok('konsolda hata yok', !errs.length, errs.slice(0, 3).join(' | ')); await cx.close();
}
const sizes = process.argv[2] ? [process.argv[2].split('x').map(Number)] : [[390, 844], [360, 640], [844, 390]];
const guard = (n, f) => f.catch((e) => results.push([n, 'beklenmeyen hata', false, String(e).slice(0, 300)]));
await Promise.all([...sizes.map((s) => guard(s.join('x'), run(s))), ...(process.argv[2] ? [] : [guard('klavye', desktop())])]);
await browser.close(); await new Promise((r) => server.httpServer.close(r));
for (const [n, w, k, x] of results.sort((a, b) => a[0].localeCompare(b[0]))) console.log(k ? 'TAMAM' : 'HATA ', n, w, x);
const bad = results.filter((r) => !r[2]).length; console.log(`${results.length - bad}/${results.length} geçti`); process.exit(bad ? 1 : 0);
