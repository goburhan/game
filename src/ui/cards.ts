import { GODS } from '../data/gods';
import { svg } from '../render/icons';
import type { Card } from '../sim/types';
import type { SeatCmd, World } from '../sim/world';
import { btn, el, numbers, powerInfo, rarityName } from './dom';
import { Preview } from './previews';

const LOCK = 350;
const TAG = { new: 'Yeni', up: 'Yükselt', swap: 'Değiştir', '': '' };
/** Kart töreni: tanrı belirir, kartlar döner, seçilen kart ışığa dönüşüp Yula’ya akar. */
export class Cards {
  root = el('div', 'offer'); private prev: Preview[] = []; private at = 0; private busy = false; private w: World | null = null; onFlip: () => void = () => undefined; onDone: () => void = () => undefined; target: () => [number, number] = () => [0, 0];
  /** Birlikte oyunda seçim sunucu üzerinden herkese gider; yoksa doğrudan uygulanır. */ send: ((c: SeatCmd) => void) | null = null;
  private clock = el('p', 'oclock');
  constructor() { this.root.addEventListener('pointerdown', () => this.root.classList.add('fast')); }
  get open(): boolean { return this.root.classList.contains('on'); }
  private locked(): boolean { return this.busy || performance.now() - this.at < LOCK; }

  show(w: World, reroll = false): void {
    this.w = w; const o = w.offer!; this.busy = false; this.prev = []; this.at = performance.now();
    const r = this.root; r.innerHTML = ''; r.className = `offer on k-${o.kind}${reroll ? ' fast' : ''}`;
    const god = o.god ? GODS[o.god] : null, one = o.cards[0], inf = one ? powerInfo(one.id) : null;
    const col = o.kind === 'fusion' ? inf!.color : o.kind === 'bargain' ? '#b98aff' : o.kind === 'charm' ? '#f0c76a' : god?.color ?? '#c79aff';
    r.style.setProperty('--c', col); r.style.setProperty('--c2', o.kind === 'fusion' ? inf!.color2 : god?.deep ?? '#241433');
    r.append(el('div', 'sil', svg(o.kind === 'bargain' ? 'bargain' : o.kind === 'charm' ? 'charm' : o.kind === 'fusion' ? 'star' : o.kind === 'inherit' ? 'skull' : o.god ?? 'star')));
    const say = god ? god.lines[(w.room + w.boons.length) % god.lines.length]! : '';
    const [t, s] = o.kind === 'fusion' ? ['Destan', inf!.extra] : o.kind === 'bargain' ? ['Erlik’in fısıltısı', one ? 'Vereyim. Karşılığını sonra konuşuruz.' : 'Satacak neyin kaldı ki?'] : o.kind === 'charm' ? ['Silah tılsımı', 'Silahın başka bir şey olmak istiyor.'] : o.kind === 'inherit' ? ['Miras', 'Eski hâlin sana bir şey bırakıyor.'] : [god!.name, say];
    r.append(el('div', 'ohead', `<h2>${t}</h2><p>${s}</p>`));
    const box = el('div', `cards n${o.cards.length}`); r.append(box);
    o.cards.forEach((c, i) => box.append(this.card(w, c, i)));
    const foot = el('div', 'ofoot');
    if (o.canReroll) foot.append(btn('ghost', `${svg('reroll')} Yenile <b>${w.rerolls}</b>`, () => { if (this.locked()) return; if (this.send) { this.busy = true; this.send('reroll'); } else if (this.w!.reroll()) this.show(this.w!, true); }));
    if (o.canDecline) foot.append(btn('ghost', o.kind === 'fusion' ? 'Şimdi değil, kartları göster' : o.cards.length ? 'Reddet <b>+25 can</b>' : 'Devam <b>+25 can</b>', () => { if (this.locked()) return; if (this.send) { this.busy = true; this.send('decline'); if (o.kind !== 'fusion') this.close(); return; } this.w!.decline(); if (this.w!.offer) this.show(this.w!); else this.close(); }));
    r.append(foot); this.clock.textContent = ''; if (this.send) r.append(this.clock);
  }
  private card(w: World, c: Card, i: number): HTMLElement {
    const f = powerInfo(c.id), own = w.boons.find((b) => b.id === c.id), b = el('button', `card r${c.rarity} t-${c.type}`); b.type = 'button';
    b.style.setProperty('--c', f.color); b.style.setProperty('--c2', f.color2); b.style.setProperty('--i', String(i));
    const lvl = c.type === 'boon' && c.level > 1 ? ` · Sv. ${c.level}` : '', l3 = c.type === 'boon' && c.level > 2 ? (f.def as { lvl3?: string }).lvl3 : '';
    const swap = c.tag === 'swap' ? `<div class="swap">${svg('reroll')} ${powerInfo(c.replaces).def.name} yerine${c.level > 1 ? `, seviye ${c.level} korunur` : ''}</div>` : '';
    b.innerHTML = `<div class="pvw"><canvas class="pv"></canvas><i class="gico">${svg(f.icon)}</i></div><div class="ct"><div class="cap"><span>${c.type === 'boon' ? `${f.cap} · ${rarityName(c.rarity)}${lvl}` : f.cap}</span>${c.type === 'boon' ? `<em class="tg ${c.tag}">${TAG[c.tag]}</em>` : ''}</div><h3>${f.def.name}</h3><p>${f.def.desc}</p>${l3 ? `<p class="l3">Seviye 3: ${l3}</p>` : ''}${swap}<dl>${numbers(f.def, c.rarity, c.level, c.fromLevel, own?.rarity)}</dl>${c.type === 'bargain' ? `<p class="cost">${svg('skull')} ${f.extra}</p>` : ''}${c.hint ? `<div class="hint">${svg('star')} ${c.hint}</div>` : ''}</div>`;
    setTimeout(() => { if (b.isConnected) { this.onFlip(); this.prev.push(new Preview(b.querySelector('canvas')!, c, w.weapon, w.region)); } }, this.root.classList.contains('fast') ? 60 + i * 50 : 240 + i * 130);
    b.addEventListener('click', () => this.take(i, b));
    return b;
  }
  private take(i: number, b: HTMLElement): void {
    if (this.locked()) return; this.busy = true;
    const q = b.getBoundingClientRect(), [x, y] = this.target();
    b.style.setProperty('--tx', `${x - q.left - q.width / 2}px`); b.style.setProperty('--ty', `${y - q.top - q.height / 2}px`); b.classList.add('taken'); this.root.classList.add('leaving');
    setTimeout(() => { if (!this.open || !this.busy) return; if (this.send) this.send(i); else this.w?.pick(i); this.close(); }, 330);
  }
  /** Kalan süre: arkadaşlar beklerken yazılır. */
  time(left: number, waiting: number): void { const t = left <= 12 ? `${Math.max(0, Math.ceil(left))} saniye sonra oyun senin yerine seçer` : waiting ? 'Arkadaşların seçti, seni bekliyor' : ''; if (this.clock.textContent !== t) this.clock.textContent = t; }
  close(): void { this.root.classList.remove('on'); this.prev = []; this.root.innerHTML = ''; this.onDone(); }
  frame(dt: number): void { if (this.open) for (const p of this.prev) p.frame(dt); }
}
