import { BOONS } from '../data/boons';
import { BOSS_LINES } from '../data/dialogue';
import { CODEX_ENEMIES, ENEMIES } from '../data/enemies';
import { FUSIONS } from '../data/fusions';
import { GODS, GOD_IDS } from '../data/gods';
import { CILE, NODES } from '../data/meta';
import { REGIONS, ROOMS, VENT_NAMES } from '../data/regions';
import { WEAPONS, WEAPON_IDS } from '../data/weapons';
import { drawBoss, drawFoe, sampleFoe } from '../render/foes';
import { svg } from '../render/icons';
import { Cape, LOOK_SHADE, SEAT_COLOR, drawYula, yulaState } from '../render/yula';
import type { Meta, Settings } from '../save/store';
import type { EnemyKind, WeaponId } from '../sim/types';
import type { World } from '../sim/world';
import { btn, clock, el, esc, numbers, powerInfo, rarityName } from './dom';

export interface MenuHost {
  meta: Meta; hasRun: () => boolean; start: () => void; resume: () => void; camp: () => void; unpause: () => void; quit: () => void; buy: (id: string) => boolean; setWeapon: (w: WeaponId) => void; setCile: (n: number) => void; settings: () => void; tap: () => void; talk: () => string; title: () => void; friends: () => void;
}
export function killerName(src: string): string {
  if (src === 'edge') return 'yerdeki kor'; if (src.startsWith('vent')) return VENT_NAMES[Number(src.slice(4))] ?? 'yer ateşi';
  return ENEMIES[src as EnemyKind]?.killer ?? 'karanlık';
}
/** Tam ekran paneller. Aynı anda yalnızca biri açıktır; ayarlar üstüne binebilir. */
export class Menus {
  root = el('div', 'menus'); private stack: HTMLElement[] = [];
  constructor(private h: MenuHost) {}
  clear(): void { this.root.innerHTML = ''; this.stack = []; }
  get any(): boolean { return this.stack.length > 0; }
  private push(cls: string): HTMLElement { const p = el('section', 'panel ' + cls); this.root.append(p); this.stack.push(p); return p; }
  back(): void { this.stack.pop()?.remove(); }
  /** Öbür panelleri kapatıp boş bir panel açar. */
  open(cls: string): HTMLElement { this.clear(); return this.push(cls); }
  private bar(p: HTMLElement, title: string, onBack = () => this.back()): void { const b = btn('iconbtn', svg('back'), () => { this.h.tap(); onBack(); }); b.setAttribute('aria-label', 'Geri'); const t = el('header', 'pbar'); t.append(b, el('h2', '', title)); p.append(t); }

  title(): void {
    this.clear(); const m = this.h.meta, p = this.push('title');
    p.append(el('div', 'logo', '<h1>KUT</h1><p>Ulukayın’ın Külleri</p>'));
    const c = el('nav', 'stackbtns'), run = this.h.hasRun();
    if (run) c.append(btn('big', `${svg('play')} Devam et`, () => { this.h.tap(); this.h.resume(); }));
    c.append(btn(run ? 'mid' : 'big', m.runs || run ? 'Kamp' : `${svg('play')} Başla`, () => { this.h.tap(); if (m.runs || run) this.h.camp(); else this.h.start(); }), btn('mid', `${svg('group')} Arkadaşlarla oyna`, () => { this.h.tap(); this.h.friends(); }), btn('mid', `${svg('gear')} Ayarlar`, () => { this.h.tap(); this.h.settings(); }));
    p.append(c);
  }
  intro(lines: string[], done: () => void): void {
    this.clear(); const p = this.push('intro'); let i = 0; const t = el('p', 'fadein', lines[0]); p.append(t, el('small', '', 'Dokun'));
    p.addEventListener('pointerup', () => { this.h.tap(); if (++i >= lines.length) { this.clear(); done(); } else { t.className = ''; void t.offsetWidth; t.className = 'fadein'; t.textContent = lines[i]!; } });
  }
  /** Kamp düğmelerinin kapladığı yükseklik; sahne buna göre yukarı çekilir. */
  floor(): number { const b = this.stack[0]?.querySelector<HTMLElement>('.campbot'); return b ? b.offsetHeight + 16 : 0; }
  camp(line: string): void {
    this.clear(); const m = this.h.meta, p = this.push('camp');
    const top = el('div', 'camptop'), ember = el('div', 'ember', `${svg('ember')}<b>${m.ember}</b> köz`), gear = btn('iconbtn', svg('gear'), () => { this.h.tap(); this.h.settings(); }), home = btn('iconbtn', svg('back'), () => { this.h.tap(); this.h.title(); }); gear.setAttribute('aria-label', 'Ayarlar'); home.setAttribute('aria-label', 'Ana ekran'); top.append(home, ember, gear); p.append(top);
    const talk = btn('talk', `<b>Ak Ana</b><span>${line}</span>`, () => { const s = talk.querySelector('span')!; if (talk.classList.contains('gone')) { s.textContent = this.h.talk(); talk.classList.remove('gone'); } else talk.classList.add('gone'); this.h.tap(); }); p.append(talk);
    const bot = el('div', 'campbot'), ws = el('div', 'weapons');
    for (const id of WEAPON_IDS) {
      const w = WEAPONS[id], lock = NODES.some((n) => n.id === id) && !m.nodes[id];
      const b = btn(`wpn${m.weapon === id ? ' sel' : ''}${lock ? ' lock' : ''}`, `<b>${w.epithet}</b><small>${lock ? `${svg('lock')} Kilitli` : w.name}</small>`, () => { this.h.tap(); if (lock) { this.tree(); return; } this.h.setWeapon(id); ws.querySelectorAll('.wpn').forEach((x) => x.classList.toggle('sel', x === b)); note.textContent = w.desc; }); ws.append(b);
    }
    const note = el('p', 'note', WEAPONS[m.weapon].desc); bot.append(ws, note);
    if (m.cileMax > 0) { const c = el('div', 'cile'), t = el('span'), set = (n: number) => { this.h.setCile(n); t.innerHTML = `<b>Çile ${m.cile}</b> ${CILE[m.cile]}`; }; const a = btn('iconbtn', '−', () => { this.h.tap(); set(Math.max(0, m.cile - 1)); }), z = btn('iconbtn', '+', () => { this.h.tap(); set(Math.min(m.cileMax, m.cile + 1)); }); a.setAttribute('aria-label', 'Çileyi azalt'); z.setAttribute('aria-label', 'Çileyi artır'); c.append(a, t, z); set(m.cile); bot.append(c); }
    const row = el('div', 'row'); row.append(btn('mid', `${svg('tree')} Fidan`, () => { this.h.tap(); this.tree(); }), btn('mid', `${svg('book')} Kodeks`, () => { this.h.tap(); this.codex(); }));
    bot.append(row, btn('big', 'Göğe tırman', () => { this.h.tap(); this.h.start(); })); p.append(bot);
  }
  tree(): void {
    const m = this.h.meta, p = this.push('tree sheet'); const draw = (): void => {
      p.innerHTML = ''; this.bar(p, 'Fidan', () => this.camp(this.h.talk())); p.append(el('div', 'ember', `${svg('ember')}<b>${m.ember}</b> köz`)); const g = el('div', 'nodes');
      for (const n of NODES) { const l = m.nodes[n.id] ?? 0, max = l >= n.costs.length, cost = n.costs[l] ?? 0; const b = btn(`node${max ? ' max' : ''}${!max && m.ember >= cost ? ' can' : ''}`, `<i>${svg(n.icon)}</i><div><h3>${n.name}</h3><p>${n.desc}</p><small>${l ? n.value(l) : ''}${l && !max ? ' → ' : ''}${max ? '' : n.value(l + 1)}</small><u>${n.costs.map((_, k) => `<s class="${k < l ? 'f' : ''}"></s>`).join('')}</u></div><em>${max ? 'Tamam' : `${svg('ember')}${cost}`}</em>`, () => { if (max) return; if (this.h.buy(n.id)) draw(); else { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); } }); g.append(b); }
      p.append(g); };
    draw();
  }
  codex(): void {
    const m = this.h.meta, p = this.push('codex sheet'); this.bar(p, 'Kodeks'); const tabs = el('div', 'tabs'), body = el('div', 'cbody'); p.append(tabs, body);
    const known = (id: string) => m.known.includes(id);
    const views: [string, () => void][] = [
      [`Lütuflar`, () => { for (const g of GOD_IDS) { body.append(el('h3', 'gh', `<i style="color:${GODS[g].color}">${svg(g)}</i>${GODS[g].name} <small>${GODS[g].title}</small>`)); for (const b of BOONS.filter((x) => x.god === g)) { const k = known(b.id); body.append(el('div', `ci${k ? '' : ' un'}`, `<i style="--c:${GODS[g].color}">${svg(b.slot)}</i><div><b>${k ? b.name : '???'}</b><p>${k ? b.desc : 'Henüz bulunmadı.'}</p></div>`)); } } }],
      [`Destanlar`, () => { for (const f of FUSIONS) { const k = known(f.id); body.append(el('div', `ci fus${k ? '' : ' un'}`, `<i style="--c:${GODS[f.gods[0]].color}">${svg(f.gods[0])}</i><i style="--c:${GODS[f.gods[1]].color}">${svg(f.gods[1])}</i><div><b>${k ? f.name : '???'}</b><p>${k ? f.desc : `${GODS[f.gods[0]].name} ile ${GODS[f.gods[1]].name} buluşunca.`}</p></div>`)); } }],
      [`Düşmanlar`, () => { for (const e of CODEX_ENEMIES) { const k = m.foes.includes(e), d = el('div', `ci foe${k ? '' : ' un'}`, `<canvas width="150" height="150"></canvas><div><b>${k ? ENEMIES[e].name : '???'}</b><p>${k ? ENEMIES[e].lore : 'Henüz karşılaşmadın.'}</p></div>`); body.append(d); foePic(d.querySelector('canvas')!, e); } }],
    ];
    const count = [`${BOONS.filter((b) => known(b.id)).length}/${BOONS.length}`, `${FUSIONS.filter((b) => known(b.id)).length}/${FUSIONS.length}`, `${CODEX_ENEMIES.filter((e) => m.foes.includes(e)).length}/${CODEX_ENEMIES.length}`];
    views.forEach(([n, f], i) => { const b = btn(i ? '' : 'sel', `${n}<small>${count[i]}</small>`, () => { this.h.tap(); tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b)); body.innerHTML = ''; body.scrollTop = 0; f(); }); tabs.append(b); }); views[0]![1]();
  }
  settings(s: Settings, change: () => void): void {
    const p = this.push('settings sheet'); this.bar(p, 'Ayarlar'); const b = el('div', 'sbody'); p.append(b);
    const range = (n: string, k: 'music' | 'sfx' | 'shake' | 'btn', lo: number, hi: number) => { const r = el('label', 'set', `<span>${n}</span><output>%${Math.round(s[k] * 100)}</output>`), i = el('input'); i.type = 'range'; i.min = String(lo * 100); i.max = String(hi * 100); i.step = '5'; i.value = String(s[k] * 100); i.addEventListener('input', () => { s[k] = Number(i.value) / 100; r.querySelector('output')!.textContent = `%${i.value}`; change(); }); r.append(i); b.append(r); };
    const tog = (n: string, k: 'vibrate' | 'numbers' | 'calm' | 'lefty', d = '') => { const r = el('label', 'set tog', `<span>${n}${d ? `<small>${d}</small>` : ''}</span>`), i = el('input'); i.type = 'checkbox'; i.checked = s[k]; i.addEventListener('change', () => { s[k] = i.checked; change(); this.h.tap(); }); r.append(i, el('i', 'sw')); b.append(r); };
    range('Müzik', 'music', 0, 1); range('Efekt', 'sfx', 0, 1); range('Ekran sarsıntısı', 'shake', 0, 1); range('Düğme boyutu', 'btn', 0.9, 1.25);
    if (typeof navigator.vibrate === 'function') tog('Titreşim', 'vibrate'); tog('Hasar sayıları', 'numbers'); tog('Azaltılmış hareket', 'calm', 'Parlama ve sarsıntıyı kısar'); tog('Solak düzen', 'lefty', 'Düğmeler sola geçer');
  }
  private build(w: World): string {
    const row = (id: string, r: 0 | 1 | 2 | 3, l: number, cap: string) => { const f = powerInfo(id); return `<div class="bi" style="--c:${f.color};--c2:${f.color2}"><i>${svg(f.icon)}</i><div><b>${f.def.name}</b><small>${cap}</small><p>${f.def.desc}${l > 2 && 'lvl3' in f.def ? ` <em>${(f.def as { lvl3: string }).lvl3}</em>` : ''}</p>${f.def.nums ? `<dl>${numbers(f.def, r, l, 0)}</dl>` : ''}${f.cap === 'Pazarlık' ? `<p class="cost">${f.extra}</p>` : ''}</div></div>`; };
    const l = [...w.fusions.map((f) => row(f.id, 3, 1, 'Destan')), ...w.boons.map((x) => row(x.id, x.rarity, x.level, `${powerInfo(x.id).cap} · ${rarityName(x.rarity)} · Seviye ${x.level}`)), ...[...w.charms].map((c) => row(c, 2, 1, 'Tılsım')), ...[...w.bargains].map((c) => row(c, 3, 1, 'Pazarlık'))];
    return l.length ? l.join('') : '<p class="note">Henüz bir gücün yok. İlk oda seni bekliyor.</p>';
  }
  pause(w: World): void {
    this.clear(); const p = this.push('pause sheet'); p.append(el('header', 'pbar', `<h2>${w.net ? 'Koşu sürüyor' : 'Durdu'}</h2><small>${REGIONS[w.region]!.name} · ${w.stage === 'boss' ? 'Patron' : w.stage === 'spring' ? 'Pınar' : `${w.idx + 1}. oda`} · ${clock(w.run.time)}</small>`));
    p.append(el('div', 'build', this.build(w))); const r = el('div', 'pfoot'); let sure = false; const q = btn('mid', 'Koşuyu bırak', () => { this.h.tap(); if (!sure) { sure = true; q.textContent = 'Emin misin?'; q.classList.add('warn'); return; } this.h.quit(); });
    const row = el('div', 'row'); row.append(btn('mid', `${svg('gear')} Ayarlar`, () => { this.h.tap(); this.h.settings(); }), q); r.append(btn('big', `${svg('play')} Devam`, () => { this.h.tap(); this.h.unpause(); }), row); p.append(r);
  }
  end(w: World, won: boolean, ember: number, quit: boolean, room: (() => void) | null = null): void {
    this.clear(); const r = w.run, p = this.push(`end sheet${won ? ' won' : ''}`);
    p.append(el('div', 'endhead', won ? '<h1>Güneş geri geldi</h1><p>Ulukayın’ın külleri yeşeriyor.</p>' : `<h1>${w.net && !quit ? 'Köklere döndünüz' : 'Köklere döndün'}</h1><p>${quit ? 'Yolu yarıda bıraktın.' : `Seni düşüren: <b>${killerName(r.killer)}</b>`}</p>`));
    const g = w.mainGod(), ids = [...w.fusions.map((f) => f.id), ...w.boons.map((b) => b.id), ...w.charms, ...w.bargains];
    p.append(el('div', 'song', `<div class="bars">${Array.from({ length: 22 }, (_, i) => `<i style="--d:${((i * 37) % 11) / 10}s;--c:${ids.length ? powerInfo(ids[i % ids.length]!).color : '#bfe9e2'}"></i>`).join('')}</div><b>Bu koşunun şarkısı</b>${g ? `<small>${GOD_IDS.filter((x) => w.godCount(x) > 0).map((x) => GODS[x].instrument).join(' · ')}</small>` : '<small>Yalnız davul</small>'}`));
    p.append(el('div', 'endpow', ids.map((id) => { const f = powerInfo(id); return `<span style="--c:${f.color}">${svg(f.icon)} ${f.def.name}</span>`; }).join('')));
    p.append(el('div', 'stats', [['En yüksek vuruş', Math.round(r.maxHit)], ['En uzun kombo', r.maxCombo], ['Süre', clock(r.time)], ['Öldürme', r.kills], ['Kusursuz kaçış', r.perfects], ['Oda', `${Math.min(ROOMS, w.room)} / ${ROOMS}`]].map(([a, b]) => `<div><b>${b}</b><small>${a}</small></div>`).join('')));
    if (w.net) p.append(el('div', 'crew', w.seats.map((s) => `<div style="--c:${SEAT_COLOR[s.i]}"><b>${esc(s.cfg.name)}</b><span><em>${s.run.kills}</em> öldürme</span><span><em>${Math.round(s.run.maxHit)}</em> en sert vuruş</span></div>`).join('')));
    p.append(el('div', 'ember gain', `${svg('ember')}<b>+${ember}</b> köz`)); const f = el('div', 'pfoot'); f.append(room ? btn('big', 'Odaya dön', () => { this.h.tap(); room(); }) : btn('big', `${svg('reroll')} Tekrar`, () => { this.h.tap(); this.h.start(); }), btn('mid', 'Kampa dön', () => { this.h.tap(); this.h.camp(); })); p.append(f);
  }
}
function foePic(cv: HTMLCanvasElement, k: EnemyKind): void {
  const c = cv.getContext('2d')!; const big = k === 'yelbegen' ? 0.52 : k === 'tepegoz' ? 0.52 : k === 'kenevir' ? 0.43 : k === 'erlik' ? 0.72 : k === 'kuzgun' ? 2 : 1.35; c.setTransform(big, 0, 0, big, 75, k === 'yelbegen' ? 134 : 136); const e = sampleFoe(k);
  if (k === 'golge') { const s = yulaState(); s.look = LOOK_SHADE; s.face = 0.9; const cp = new Cape(); for (let i = 0; i < 30; i++) cp.update(0, -42, 1, 0.03, 1); drawYula(c, s, cp); } else if (BOSS_LINES[k]) { e.r = ENEMIES[k].r; drawBoss(c, e, 0, 0, 1.2, 60, 90); } else { e.r = ENEMIES[k].r; e.flying = !!ENEMIES[k].flying; drawFoe(c, e, 0, 0, 1.2); }
}
