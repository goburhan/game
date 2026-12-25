import { NODES } from '../data/meta';
import { WEAPONS, WEAPON_IDS } from '../data/weapons';
import type { RoomInfo } from '../net/protocol';
import { svg } from '../render/icons';
import { SEAT_COLOR } from '../render/yula';
import type { Meta } from '../save/store';
import type { WeaponId } from '../sim/types';
import { btn, el, esc } from './dom';

export interface LobbyHost {
  meta: Meta; tap(): void; back(): void; setName(n: string): void; setWeapon(w: WeaponId): void;
  create(): void; join(code: string): void; start(): void; leave(): void;
}
export const codeText = (s: string): string => s.toLocaleUpperCase('en').replace(/[^A-Z]/g, '').slice(0, 4);
/** Arkadaşlara verilecek adres. */
export function shareUrl(r: RoomInfo): string { const u = new URL(location.href); u.search = ''; u.hash = ''; const base = r.url && /^https?:/.test(r.url) ? r.url + u.pathname : u.href; return `${base}?oda=${r.code}`; }

/** "Arkadaşlarla oyna" ekranı: oda kurma, kodla girme ve oda içinde bekleme. */
export class Lobby {
  private msg = ''; private code = ''; private sent = 0;
  constructor(private h: LobbyHost, private open: (cls: string) => HTMLElement) {}

  /** Oda yokken: ad, silah, oda kur ya da kod gir. */
  gate(code = '', msg = '', busy = false): void {
    this.code = code || this.code; this.msg = msg; const p = this.head('Arkadaşlarla oyna', () => this.h.back()), b = el('div', 'lbody'); p.append(b);
    const name = el('input', 'field'); name.type = 'text'; name.maxLength = 12; name.placeholder = 'Adın'; name.value = this.h.meta.name; name.autocomplete = 'off'; name.spellcheck = false; name.setAttribute('aria-label', 'Adın');
    name.addEventListener('input', () => this.h.setName(name.value.trim()));
    const nl = el('label', 'lrow', '<span>Adın</span>'); nl.append(name); b.append(nl, el('span', 'cap2', 'Silahın'), this.weapons());
    const make = btn('big', busy ? 'Bağlanıyor' : 'Oda kur', () => { this.h.tap(); this.h.create(); }); make.disabled = busy;
    const inp = el('input', 'field code'); inp.type = 'text'; inp.placeholder = 'KOD'; inp.value = this.code; inp.maxLength = 8; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocapitalize', 'characters'); inp.setAttribute('aria-label', 'Oda kodu');
    const go = btn('mid', 'Katıl', () => { this.h.tap(); if (this.code.length === 4) this.h.join(this.code); else { note.textContent = 'Oda kodu 4 harftir.'; inp.focus(); } }); go.disabled = busy;
    inp.addEventListener('input', () => { inp.value = this.code = codeText(inp.value); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    const row = el('div', 'joinrow'); row.append(inp, go); const note = el('p', 'lmsg', esc(this.msg)); note.setAttribute('role', 'status');
    if (this.code) b.append(el('span', 'cap2', 'Arkadaşının odası'), row, note, el('span', 'or', 'ya da'), make); else b.append(make, el('span', 'or', 'ya da arkadaşının kodunu yaz'), row, note);
  }
  /** Odadayken: kod, davet ve oyuncular. */
  room(r: RoomInfo, msg = ''): void {
    const host = r.you === r.host, p = this.head('Oda', () => this.h.leave()), b = el('div', 'lbody'); p.append(b);
    b.append(el('div', 'roomcode', `<small>Oda kodu</small><b>${esc(r.code)}</b>`));
    const url = shareUrl(r), copy = btn('mid', `${svg('link')} Bağlantıyı kopyala`, () => { this.h.tap(); void share(url).then((k) => { copy.innerHTML = k ? 'Kopyalandı' : 'Adresi elle yaz'; clearTimeout(this.sent); this.sent = window.setTimeout(() => { copy.innerHTML = `${svg('link')} Bağlantıyı kopyala`; }, 1800); }); });
    b.append(copy, el('p', 'url', esc(url.replace(/^https?:\/\//, ''))));
    const list = el('div', 'mlist'); for (let i = 0; i < r.max; i++) { const m = r.players[i]; list.append(m ? el('div', `mrow${m.here ? '' : ' off'}`, `<i style="--c:${SEAT_COLOR[i]}"></i><b>${esc(m.name)}</b><span>${WEAPONS[m.weapon].name}${i === r.host ? ' · oda sahibi' : ''}${i === r.you ? ' · sen' : ''}${m.here ? '' : ' · koptu'}</span>`) : el('div', 'mrow empty', '<i></i><span>Boş yer</span>')); } b.append(list, this.weapons());
    if (r.cile > 0) b.append(el('p', 'note', `Koşu, oda sahibinin seçtiği Çile ${r.cile} ile oynanır.`));
    const f = el('div', 'lfoot'); p.append(f); const n = r.players.filter((x) => x.here).length;
    if (msg) f.append(el('p', 'lmsg', esc(msg)));
    if (r.run) f.append(el('p', 'note', 'Koşu sürüyor. Bittiğinde sıradakine katılırsın.'));
    else if (host) f.append(btn('big', n > 1 ? `${n} kişiyle başla` : 'Tek başına başla', () => { this.h.tap(); this.h.start(); }));
    else f.append(el('p', 'note', `Koşuyu ${esc(r.players[r.host]?.name ?? 'oda sahibi')} başlatacak.`));
  }
  private head(t: string, back: () => void): HTMLElement { const p = this.open('lobby sheet'), k = btn('iconbtn', svg('back'), () => { this.h.tap(); back(); }); k.setAttribute('aria-label', 'Geri'); const b = el('header', 'pbar'); b.append(k, el('h2', '', t)); p.append(b); return p; }
  private weapons(): HTMLElement {
    const m = this.h.meta, ws = el('div', 'weapons'); for (const id of WEAPON_IDS) { const w = WEAPONS[id], lock = NODES.some((n) => n.id === id) && !m.nodes[id]; const b = btn(`wpn${m.weapon === id ? ' sel' : ''}${lock ? ' lock' : ''}`, `<b>${w.epithet}</b><small>${lock ? `${svg('lock')} Kilitli` : w.name}</small>`, () => { this.h.tap(); if (lock) return; this.h.setWeapon(id); ws.querySelectorAll('.wpn').forEach((x) => x.classList.toggle('sel', x === b)); }); b.disabled = lock; ws.append(b); }
    return ws;
  }
}
/** Pano yalnız güvenli bağlantıda açıktır; yerel ağda eski yöntemle kopyalanır. */
async function share(url: string): Promise<boolean> {
  try { if (navigator.clipboard) { await navigator.clipboard.writeText(url); return true; } } catch { /* izin yok */ }
  const t = el('textarea'); t.value = url; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(t); t.select(); t.setSelectionRange(0, url.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* yok */ } t.remove(); return ok;
}
