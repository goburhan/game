import { BOON_BY_ID } from '../data/boons';
import { GODS } from '../data/gods';
import { TUNE } from '../data/tuning';
import { svg } from '../render/icons';
import { SEAT_COLOR } from '../render/yula';
import type { World } from '../sim/world';
import { btn, el, esc, powerInfo } from './dom';

/** Savaş ekranı: can, lütuf simgeleri, düğmeler, patron çubuğu ve duyurular. */
export class Hud {
  root = el('div', 'hud'); ctl = el('div', 'ctl');
  private hp = el('div', 'hpfill'); private lag = el('div', 'hplag'); private sh = el('div', 'hpsh'); private hpt = el('span', 'hptxt'); private pow = el('div', 'pows');
  private boss = el('div', 'bossbar'); private bossF = el('div', 'bossfill'); private bossN = el('div', 'bossname'); private combo = el('div', 'combo'); private ban = el('div', 'banner'); private rage = el('div', 'rage'); private rageT = 0; private tip = el('div', 'tip'); private mates = el('div', 'mates'); private mk = ''; private skip: HTMLButtonElement; private say = el('div', 'say');
  private b: Record<string, HTMLElement> = {}; private key = ''; private cache = new Map<string, string>(); private banT = 0; private tipT = 0; private sayT = 0; private lagV = 1; private comboV = 0;
  constructor(onPause: () => void, onSkip: () => void) {
    const bar = el('div', 'hpbar'); bar.append(this.lag, this.hp, this.sh, this.hpt); const tl = el('div', 'tl'); tl.append(bar, this.pow);
    this.boss.append(this.bossN, el('div', 'bossback')); this.boss.lastElementChild!.append(this.bossF); this.skip = btn('skip', 'Gücünü dene! <b>Geç ›</b>', onSkip);
    const pause = btn('pausebtn', svg('pause'), onPause); pause.setAttribute('aria-label', 'Duraklat');
    this.root.append(tl, this.mates, pause, this.boss, this.combo, this.rage, this.ban, this.say, this.skip, this.tip);
    this.ctl.innerHTML = `<div class="joyzone"></div><div class="joy"><div class="knob"></div></div><div class="btns"><div class="cb atk" data-b="attack">${svg('attack')}</div><div class="cb dash" data-b="dash">${svg('dash')}<i class="pips"></i></div><div class="cb spec" data-b="special">${svg('special')}<i class="cd"></i><i class="sky"></i></div><div class="cb ult" data-b="ult"><i class="gauge"></i>${svg('ult')}</div></div>`;
    for (const x of this.ctl.querySelectorAll<HTMLElement>('[data-b]')) this.b[x.dataset.b!] = x;
  }
  private css(e: HTMLElement, k: string, v: string): void { const id = e.className.split(' ')[0]! + k; if (this.cache.get(id) === v) return; this.cache.set(id, v); e.style.setProperty(k, v); }
  private cls(e: HTMLElement, k: string, on: boolean): void { if (e.classList.contains(k) !== on) e.classList.toggle(k, on); }
  reset(): void { this.key = ''; this.mk = ''; this.mates.innerHTML = ''; this.cache.clear(); this.lagV = 1; this.ban.className = 'banner'; this.rage.classList.remove('on'); this.tip.classList.remove('on'); this.say.classList.remove('on'); }
  update(w: World, dt: number): void {
    const p = w.player, r = Math.max(0, p.hp / p.maxHp); this.lagV += (r - this.lagV) * (r > this.lagV ? 1 : 1 - Math.exp(-dt * 3));
    this.css(this.hp, '--v', r.toFixed(3)); this.css(this.lag, '--v', this.lagV.toFixed(3)); this.css(this.sh, '--v', Math.min(1, p.shield / p.maxHp).toFixed(3)); this.cls(this.root, 'low', r < 0.3 && p.hp > 0);
    const t = `${Math.ceil(Math.max(0, p.hp))} / ${p.maxHp}`; if (this.hpt.textContent !== t) this.hpt.textContent = t;
    const key = w.boons.map((x) => x.id + x.level + x.rarity).join() + w.fusions.length + w.charms.size + w.bargains.size;
    if (key !== this.key) { this.key = key; this.b.attack!.innerHTML = svg(w.weapon === 'asa' ? 'asa' : 'attack'); const ic = (id: string, lv = 0) => { const i = powerInfo(id); return `<i class="pw${id.startsWith('f_') ? ' fus' : ''}" style="--c:${i.color};--c2:${i.color2}">${svg(i.icon)}${lv > 1 ? `<em>${lv}</em>` : ''}</i>`; }; this.pow.innerHTML = [...w.fusions.map((f) => ic(f.id)), ...w.boons.map((x) => ic(x.id, x.level)), ...[...w.charms].map((c) => ic(c)), ...[...w.bargains].map((c) => ic(c))].join('');
      for (const s of ['attack', 'special', 'dash', 'ult'] as const) { const bn = w.slotBoon(s); this.b[s]!.style.setProperty('--c', bn ? GODS[BOON_BY_ID[bn.id]!.god].color : '#bfe9e2'); } }
    this.css(this.b.special!, '--cd', p.specialCd > 0 ? (p.specialCd / p.specialMax).toFixed(2) : '0'); this.css(this.b.ult!, '--g', p.gauge.toFixed(2)); this.cls(this.b.ult!, 'ready', p.gauge >= 1); this.cls(this.b.ult!, 'suret', p.gauge >= 1 && !!w.suretGod());
    const pips = this.b.dash!.querySelector<HTMLElement>('.pips')!, pk = `${p.dashCharges}/${w.stats.dashCharges}`; if (pips.dataset.k !== pk) { pips.dataset.k = pk; pips.innerHTML = Array.from({ length: w.stats.dashCharges }, (_, i) => `<u class="${i < p.dashCharges ? 'f' : ''}"></u>`).join(''); } this.cls(this.b.dash!, 'empty', p.dashCharges === 0);
    const sky = this.b.special!.querySelector<HTMLElement>('.sky')!, sk = w.weapon === 'asa' ? String(w.stars.length) : ''; if (sky.dataset.k !== sk) { sky.dataset.k = sk; sky.innerHTML = sk ? Array.from({ length: TUNE.asa.max }, (_, i) => `<u class="${i < w.stars.length ? 'f' : ''}"></u>`).join('') : ''; } this.cls(this.b.special!, 'full', w.stars.length >= TUNE.asa.max);
    const bs = w.boss, show = !!bs && bs.hp > 0 && w.phase === 'fight'; this.cls(this.boss, 'on', show); if (show) { this.css(this.bossF, '--v', Math.max(0, bs.hp / bs.maxHp).toFixed(3)); this.cls(this.boss, 'eye', bs.eye > 0); }
    this.cls(this.combo, 'on', p.combo >= 6); if (p.combo !== this.comboV) { this.comboV = p.combo; if (p.combo >= 6) { this.combo.innerHTML = `<b>${p.combo}</b><span>vuruş</span>`; this.combo.style.setProperty('--k', String(Math.min(1.5, 1 + p.combo / 120))); this.combo.classList.remove('hop'); void this.combo.offsetWidth; this.combo.classList.add('hop'); } }
    if (w.net) this.team(w);
    this.cls(this.skip, 'on', w.phase === 'taste'); if (this.rageT > 0 && (this.rageT -= dt) <= 0) this.rage.classList.remove('on');
    if (this.banT > 0 && (this.banT -= dt) <= 0) this.ban.classList.remove('on'); if (this.tipT > 0 && (this.tipT -= dt) <= 0) this.tip.classList.remove('on'); if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.say.classList.remove('on');
  }
  /** Arkadaşların adı, canı ve durumu. */
  private team(w: World): void {
    const l = w.seats.filter((s) => s.i !== w.me), k = l.map((s) => s.i + s.cfg.name).join(); if (k !== this.mk) { this.mk = k; this.mates.innerHTML = l.map((s) => `<div style="--c:${SEAT_COLOR[s.i]}"><i></i><b>${esc(s.cfg.name)}</b></div>`).join(''); }
    l.forEach((s, i) => { const e = this.mates.children[i] as HTMLElement, p = s.player, v = (s.gone ? 0 : Math.max(0, p.hp / p.maxHp)).toFixed(2); if (e.dataset.v !== v) { e.dataset.v = v; e.style.setProperty('--v', v); } this.cls(e, 'down', p.down && !s.gone); this.cls(e, 'gone', s.gone); this.cls(e, 'pick', !!s.offer); });
  }
  /** Kıyım duyurusu: savaşı kesmeden üstte görünüp söner. */
  streak(n: number): void { this.rage.innerHTML = `<b>${n >= 80 ? 'Kıyamet' : n >= 55 ? 'Durdurulamaz' : n >= 35 ? 'Kasırga' : n >= 20 ? 'Kırım' : 'Kıyım'}</b><span>${n} öldürme</span>`; this.rage.classList.remove('on'); void this.rage.offsetWidth; this.rage.classList.add('on'); this.rageT = 1.2; }
  bossName(n: string): void { this.bossN.textContent = n; }
  banner(title: string, sub = '', time = 1.7, cls = ''): void { this.ban.className = 'banner ' + cls; this.ban.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`; void this.ban.offsetWidth; this.ban.classList.add('on'); this.banT = time; }
  hint(text: string, time = 5): void { this.tip.innerHTML = text; this.tip.classList.add('on'); this.tipT = time; }
  clearHint(): void { this.tipT = 0.01; }
  speak(who: string, text: string, time = 3.4): void { this.say.innerHTML = `<b>${who}</b>${text}`; this.say.classList.add('on'); this.sayT = time; }
}
export const TIP = { move: (k: boolean) => (k ? '<b>WASD</b> ile yürü' : '<b>Sol yarıya</b> dokun ve sürükle'), attack: (k: boolean) => (k ? '<b>J</b> tuşunu basılı tut' : '<b>Kılıç</b> düğmesini basılı tut'), dash: (k: boolean) => (k ? 'Kırmızı alan parlayınca <b>Boşluk</b>' : 'Kırmızı alan parlayınca <b>atıl</b>') };
