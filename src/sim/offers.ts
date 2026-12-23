import { BARGAINS } from '../data/bargains';
import { BOONS, BOON_BY_ID } from '../data/boons';
import { FUSIONS } from '../data/fusions';
import { GODS } from '../data/gods';
import { TUNE } from '../data/tuning';
import { CHARMS } from '../data/weapons';
import type { BoonDef, Card, FusionDef, GodId, Offer, OfferReq, Rarity } from './types';
import type { World } from './world';

export function godCount(w: World, g: GodId): number {
  let n = 0;
  for (const i of w.boons) if (BOON_BY_ID[i.id]!.god === g) n += i.level;
  return n;
}

export function pendingFusion(w: World): FusionDef | null {
  if (w.fusions.length >= TUNE.maxFusions) return null;
  let best: FusionDef | null = null, bs = -1;
  for (const f of FUSIONS) {
    if (w.fusions.some((x) => x.id === f.id)) continue;
    const a = godCount(w, f.gods[0]), b = godCount(w, f.gods[1]);
    if (a >= TUNE.fusionNeed && b >= TUNE.fusionNeed && a + b > bs) { bs = a + b; best = f; }
  }
  return best;
}

const hasSource = (w: World, need: NonNullable<BoonDef['needs']>): boolean => {
  const ids = w.boons.map((b) => b.id), fs = w.fusions.map((f) => f.id);
  const any = (...l: string[]) => l.some((x) => ids.includes(x) || fs.includes(x));
  switch (need) {
    case 'lightning': return any('u_attack', 'u_special', 'u_dash', 'u_ult', 'u_p2', 'f_kartal', 'f_adim');
    case 'burn': return any('o_attack', 'o_special', 'o_dash', 'o_ult', 'f_hortum');
    case 'chill': return any('a_attack', 'a_special', 'a_dash', 'a_ult', 'f_tipi');
    case 'bird': return any('m_attack', 'm_ult', 'm_p1', 'm_dash', 'f_kartal', 'f_goc');
  }
};

export function boonValid(w: World, d: BoonDef): boolean {
  const own = w.boons.find((b) => b.id === d.id);
  if (own) return own.level < 3;
  return !(d.slot === 'passive' && d.needs && !hasSource(w, d.needs));
}

export function rollRarity(w: World, bump: number, min: Rarity, force: boolean): Rarity {
  const c = TUNE.rarity.chance, sh = w.cfg.meta.rarity;
  const r = w.rng.next();
  let v = 0;
  const leg = c[3] + sh * 0.12, epic = c[2] + sh * 0.35, rare = c[1] + sh * 0.53;
  if (r < leg) v = 3; else if (r < leg + epic) v = 2; else if (r < leg + epic + rare) v = 1;
  if (force) v = Math.max(v, 2);
  return Math.max(min, Math.min(3, v + bump)) as Rarity;
}

function hintFor(w: World, d: BoonDef): string {
  const g = d.god, now = godCount(w, g);
  let best = 99, name = '', opens = false;
  if (w.fusions.length < TUNE.maxFusions) for (const f of FUSIONS) {
    if (!f.gods.includes(g) || w.fusions.some((x) => x.id === f.id)) continue;
    const o = f.gods[0] === g ? f.gods[1] : f.gods[0];
    const oc = godCount(w, o);
    if (oc === 0 && now === 0) continue;
    const before = Math.max(0, 2 - now) + Math.max(0, 2 - oc);
    if (before === 0) continue;
    const left = Math.max(0, 2 - now - 1) + Math.max(0, 2 - oc);
    if (left < best && left <= 2 && left < before) { best = left; opens = left === 0; name = w.cfg.known.includes(f.id) ? f.name : 'Gizli Destan'; }
  }
  if (opens) return name === 'Gizli Destan' ? 'Gizli bir Destan uyanır' : `Destan: ${name}`;
  const suret = TUNE.suret.need - now - 1;
  if (suret === 0) return `${GODS[g].suret} uyanır`;
  if (best < 99) return `${name}: ${best} lütuf kaldı`;
  if (suret === 1) return `${GODS[g].suret}’ne 1 lütuf kaldı`;
  return '';
}

export function boonCard(w: World, d: BoonDef, rarity: Rarity): Card {
  const own = w.boons.find((b) => b.id === d.id);
  if (own) return { type: 'boon', id: d.id, rarity: Math.max(own.rarity, rarity) as Rarity, level: own.level + 1, fromLevel: own.level, tag: 'up', replaces: '', hint: hintFor(w, d) };
  const cur = d.slot === 'passive' ? undefined : w.boons.find((b) => BOON_BY_ID[b.id]!.slot === d.slot);
  if (cur) return { type: 'boon', id: d.id, rarity, level: cur.level, fromLevel: 0, tag: 'swap', replaces: cur.id, hint: hintFor(w, d) };
  return { type: 'boon', id: d.id, rarity, level: 1, fromLevel: 0, tag: 'new', replaces: '', hint: hintFor(w, d) };
}

function boonOffer(w: World, god: GodId, bump: number, min: Rarity): Offer {
  const first = w.boons.length === 0;
  const pool = (g: GodId) => BOONS.filter((d) => d.god === g && boonValid(w, d));
  let list = pool(god);
  if (first) list = list.filter((d) => d.slot === 'attack' || d.slot === 'special' || d.slot === 'dash');
  const cards: Card[] = [];
  let force = w.pity >= TUNE.rarity.pity;
  const draw = (src: BoonDef[]) => {
    const rest = [...src];
    while (cards.length < 3 && rest.length) {
      const d = w.rng.weighted(rest, (x) => {
        if (w.boons.some((b) => b.id === x.id)) return 1.1;
        if (x.slot === 'passive') return 0.9;
        return w.boons.some((b) => BOON_BY_ID[b.id]!.slot === x.slot) ? 0.55 : 1.5;
      });
      rest.splice(rest.indexOf(d), 1);
      cards.push(boonCard(w, d, rollRarity(w, bump, min, force)));
      force = false;
    }
  };
  draw(list);
  // tanrının verecek üç şeyi kalmadıysa eksik kartlar koşudaki diğer tanrılardan gelir
  if (cards.length < 3) for (const g of w.gods) if (g !== god && cards.length < 3) draw(pool(g).filter((d) => !cards.some((c) => c.id === d.id)));
  w.pity = cards.some((c) => c.rarity >= 2) ? 0 : w.pity + 1;
  return { kind: 'boon', god, cards, canReroll: w.rerolls > 0 && cards.length > 0, canDecline: cards.length === 0 };
}

export function makeOffer(w: World, req: OfferReq, noFusion = false): Offer {
  if (req.kind === 'charm') {
    const pool = w.rng.shuffle(CHARMS.filter((c) => c.weapon === w.cfg.weapon && !w.charms.has(c.id))).slice(0, 3);
    return { kind: 'charm', god: null, canReroll: false, canDecline: false, cards: pool.map((c) => ({ type: 'charm', id: c.id, rarity: 2, level: 1, fromLevel: 0, tag: 'new', replaces: '', hint: '' })) };
  }
  if (req.kind === 'bargain') {
    const pool = BARGAINS.filter((b) => !w.bargains.has(b.id));
    const b = pool.length ? w.rng.pick(pool) : null;
    return { kind: 'bargain', god: null, canReroll: false, canDecline: true, cards: b ? [{ type: 'bargain', id: b.id, rarity: 3, level: 1, fromLevel: 0, tag: 'new', replaces: '', hint: '' }] : [] };
  }
  if (req.kind === 'inherit') {
    const old = w.cfg.shadow?.boons ?? [];
    const usable = old.filter((o) => { const d = BOON_BY_ID[o.id]; const own = w.boons.find((b) => b.id === o.id); return d && !(own && own.level >= 3); });
    const cards = w.rng.shuffle([...usable]).slice(0, 3).map((o): Card => {
      const c = boonCard(w, BOON_BY_ID[o.id]!, o.rarity);
      return { ...c, level: Math.min(3, Math.max(c.level, o.level)) };
    });
    if (cards.length) return { kind: 'inherit', god: w.cfg.shadow?.god ?? null, cards, canReroll: false, canDecline: false };
    return boonOffer(w, w.rng.pick(w.gods), 1, 1);
  }
  const f = noFusion ? null : pendingFusion(w);
  if (f) return { kind: 'fusion', god: null, canReroll: false, canDecline: true, cards: [{ type: 'fusion', id: f.id, rarity: 3, level: 1, fromLevel: 0, tag: 'new', replaces: '', hint: '' }] };
  return boonOffer(w, req.god, req.bump, req.min);
}
