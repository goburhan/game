import { BARGAINS } from '../data/bargains';
import { BOON_BY_ID } from '../data/boons';
import { FUSION_BY_ID } from '../data/fusions';
import { GODS, RARITY_NAMES, SLOT_NAMES } from '../data/gods';
import { TUNE } from '../data/tuning';
import { CHARMS, WEAPONS } from '../data/weapons';
import type { PowerDef, Rarity } from '../sim/types';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
export function btn(cls: string, html: string, on: () => void): HTMLButtonElement { const b = el('button', cls, html); b.type = 'button'; b.addEventListener('click', on); return b; }
/** Başkasından gelen yazı sayfaya konmadan önce zararsızlaştırılır. */
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const upper = (s: string): string => s.toLocaleUpperCase('tr');
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export interface PowerInfo { def: PowerDef; icon: string; color: string; color2: string; cap: string; extra: string }
export function powerInfo(id: string): PowerInfo {
  const b = BOON_BY_ID[id];
  if (b) return { def: b, icon: b.god, color: GODS[b.god].color, color2: GODS[b.god].deep, cap: SLOT_NAMES[b.slot]!, extra: '' };
  const f = FUSION_BY_ID[id];
  if (f) return { def: f, icon: 'star', color: GODS[f.gods[0]].color, color2: GODS[f.gods[1]].color, cap: 'Destan', extra: f.motto };
  const c = CHARMS.find((x) => x.id === id);
  if (c) return { def: c, icon: 'charm', color: '#f0c76a', color2: '#5a3a18', cap: `${WEAPONS[c.weapon].name} tılsımı`, extra: '' };
  const g = BARGAINS.find((x) => x.id === id)!;
  return { def: g, icon: 'bargain', color: '#b98aff', color2: '#2c1448', cap: 'Pazarlık', extra: g.cost };
}
export const rarityName = (r: Rarity): string => RARITY_NAMES[r];
export const multOf = (r: Rarity, level: number): number => TUNE.rarity.mult[r] * (level > 1 ? TUNE.level2 : 1);
/** Gerçek sayılar; önceki seviye varsa "şu an → sonra" yazar. */
export function numbers(def: PowerDef, r: Rarity, level: number, from: number, fromR: Rarity = r): string {
  return (def.nums ?? []).map((n) => { const v = n.v(multOf(r, level), level), o = from ? n.v(multOf(fromR, from), from) : ''; return v === '—' ? '' : `<div><dt>${n.k}</dt><dd>${o && o !== v ? `<s>${o}</s> → ` : ''}<b>${v}</b></dd></div>`; }).join('');
}
