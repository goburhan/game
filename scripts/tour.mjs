// Görsel tur: ?debug=1 kancasıyla ekranları gezer, shots/ klasörüne kaydeder. Kullanım: node scripts/tour.mjs [en] [boy] [adım,adım]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [W, H] = [Number(process.argv[2] ?? 390), Number(process.argv[3] ?? 844)], only = process.argv[4]?.split(',');
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const cx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await cx.newPage(); const errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
p.setDefaultTimeout(4000);
await p.addInitScript(() => { localStorage.setItem('kut.meta', JSON.stringify({ v: 1, ember: 300, nodes: { can: 2, davul: 1, hancer: 1 }, runs: 3, deaths: 2, intro: true, taught: ['move', 'attack', 'dash', 'ult', 'eye', 'usta'], known: ['u_attack', 'o_attack', 'f_yangin'], foes: ['kormos', 'kozcu', 'tepegoz', 'kuzgun', 'golge', 'erlik', 'yelbegen', 'kenevir'], cileMax: 1, last: { killer: 'balbal', god: 'ulgen', bargains: [], room: 8, won: false, shadowBeaten: false, weapon: 'kilic', fusions: [] }, shadow: { weapon: 'kilic', region: 0, god: 'ulgen', killer: 'balbal', boons: [{ id: 'u_attack', level: 2, rarity: 1, n: 0 }, { id: 'o_dash', level: 1, rarity: 1, n: 0 }, { id: 'm_p1', level: 1, rarity: 0, n: 0 }] } })); });
await p.goto('http://localhost:4173/?debug=1&bot=1&seed=77');
await p.waitForTimeout(900);
const wait = (ms) => p.waitForTimeout(ms), shot = async (n) => { await p.screenshot({ path: `shots/${W}x${H}-${n}.png` }); }, want = (n) => !only || only.includes(n);
const ev = (f, a) => p.evaluate(f, a), tap = async (t) => { await p.getByRole('button', { name: t }).first().click(); };
if (want('title')) await shot('title');
await tap('Kamp'); await wait(900); if (want('camp')) await shot('camp');
if (want('tree')) { await tap('Fidan'); await wait(400); await shot('tree'); await tap('Geri'); await wait(200); }
if (want('codex')) { await tap('Kodeks'); await wait(300); await shot('codex'); await tap('Düşmanlar'); await wait(400); await shot('codex2'); await tap('Geri'); await wait(200); }
if (want('settings')) { await tap('Ayarlar'); await wait(300); await shot('settings'); await tap('Geri'); await wait(200); }
await tap('Göğe tırman'); await wait(1100); if (want('room1')) { await shot('room1'); await wait(1900); await shot('room1b'); }
await ev(() => { kut.debugWorld.immortal = true; });
const phase = () => ev(() => kut.debugWorld.phase);
const until = async (ph, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (ph.includes(await phase())) return true; await wait(60); } return false; };
if (want('cards')) { await until(['offer'], 40000); await wait(1100); await shot('cards'); await p.locator('.card').first().click(); await wait(1300); await shot('taste'); await until(['doors']); await wait(700); await shot('doors'); }
const setup = (list) => ev((l) => { const w = kut.debugWorld; if (w.phase === 'offer') { w.offer = null; document.querySelector('.offer').classList.remove('on'); } l.forEach((i) => w.debugBoon(i)); }, list);
const go = async (r, s = 'room', ms = 3500) => { await ev(([r, s]) => kut.debugWorld.debugGoto(r, s), [r, s]); await wait(ms); };
if (want('fusion')) { await setup(['u_attack', 'u_p2', 'o_attack', 'o_dash']); await ev(() => { const w = kut.debugWorld; w.debugGoto(3, 'room'); w.pending = [{ kind: 'boon', god: 'ulgen', bump: 0, min: 0 }]; w.nextOffer(); }); await wait(1300); await shot('fusion'); await p.locator('.card').first().click(); await wait(900); }
if (want('bargain')) { await ev(() => { const w = kut.debugWorld; w.pending = [{ kind: 'bargain' }]; w.nextOffer(); }); await wait(1300); await shot('bargain'); await p.locator('.ghost').first().click(); await wait(300); }
if (want('charm')) { await ev(() => { const w = kut.debugWorld; w.pending = [{ kind: 'charm' }]; w.nextOffer(); }); await wait(1300); await shot('charm'); await p.locator('.card').first().click(); await wait(300); }
if (want('r1')) { await go(4); await shot('r1'); }
if (want('r2')) { await setup(['u_attack', 'o_attack', 'u_dash']); await go(9, 'room', 4200); await shot('r2'); await go(10, 'room', 4200); await shot('r2b'); }
if (want('r3')) { await setup(['m_attack', 'm_p1', 'y_dash', 'a_p1', 'a_special']); await go(15, 'room', 4500); await shot('r3'); await go(21, 'room', 5000); await shot('r3b'); }
if (want('shadow')) { await ev(() => { kut.debugWorld.shadowDone = false; }); await go(5, 'room', 1500); await shot('shadow'); await wait(3500); await shot('shadow2'); }
if (want('spring')) { await go(6, 'spring', 1200); await shot('spring'); }
for (const [n, r] of [['boss1', 6], ['boss2', 12], ['boss3', 18], ['boss4', 24]]) if (want(n)) { await go(r, 'boss', 1500); await shot(n + 'i'); await wait(3300); await shot(n); await wait(1500); await shot(n + 'b'); }
if (want('boss4')) { await ev(() => { const w = kut.debugWorld; w.boss.hp = w.boss.maxHp * 0.49; }); await wait(3600); await shot('boss4p2'); }
if (want('suret')) { await setup(['u_attack', 'u_dash', 'u_special', 'u_ult', 'u_p1']); await ev(() => { const w = kut.debugWorld; if (w.phase === 'fight') w.player.gauge = 1; }); await wait(1300); await shot('suret'); }
if (want('pause')) { await p.getByRole('button', { name: 'Duraklat' }).click(); await wait(400); await shot('pause'); await tap('Devam'); }
if (want('end')) { await ev(() => { const w = kut.debugWorld; w.immortal = false; w.boss = null; w.setPhase('fight'); w.player.hp = 0.1; w.revives = 0; w.fatal('balbal'); }); await wait(3300); await shot('end'); }
const fps = await ev(() => document.querySelector('.debug pre')?.textContent); console.log(W, H, 'hata:', errs.length ? errs : 'yok', '|', fps);
await b.close();
