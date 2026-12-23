import type { MetaMods } from '../sim/types';

export interface NodeDef { id: string; name: string; icon: string; desc: string; costs: number[]; value: (l: number) => string }
/** Kamptaki fidanın düğümleri. */
export const NODES: NodeDef[] = [
  { id: 'can', name: 'Kök Canı', icon: 'hp', desc: 'Azami canın artar.', costs: [10, 35, 80], value: (l) => `+${l * 10} can` },
  { id: 'davul', name: 'Davul Tekrarı', icon: 'reroll', desc: 'Koşu başına fazladan kart yenileme.', costs: [15, 45, 90], value: (l) => `+${l} yenileme` },
  { id: 'nadir', name: 'Göz Aşinalığı', icon: 'star', desc: 'Kartlar daha sık nadir gelir.', costs: [25, 60, 110], value: (l) => `+%${l * 5} nadirlik` },
  { id: 'ozsu', name: 'Öz Su', icon: 'heal', desc: 'Patronlardan sonra daha çok iyileşirsin.', costs: [15, 40, 75], value: (l) => `+${l * 10} can` },
  { id: 'nefes', name: 'Son Nefes', icon: 'life', desc: 'Koşu başına bir kez ölümden dönersin.', costs: [70], value: () => '%40 canla dönüş' },
  { id: 'hancer', name: 'Kuzgunlar', icon: 'dash', desc: 'Çift hançeri açar.', costs: [20], value: () => 'Çift hançer' },
  { id: 'gurz', name: 'Dağ Kalbi', icon: 'special', desc: 'Gürzü açar.', costs: [40], value: () => 'Gürz' },
  { id: 'ilk', name: 'İlk Söz', icon: 'ulgen', desc: 'Koşuya bir lütufla başlarsın.', costs: [60, 120], value: (l) => (l > 1 ? 'Nadir bir lütuf' : 'Bir lütuf') },
];
export const MAX_NODES = NODES.reduce((s, n) => s + n.costs.length, 0);
export const spentLevels = (n: Record<string, number>): number => NODES.reduce((s, d) => s + Math.min(d.costs.length, n[d.id] ?? 0), 0);
export function metaMods(n: Record<string, number>): MetaMods {
  const l = (id: string) => Math.max(0, Math.min(NODES.find((x) => x.id === id)!.costs.length, Math.floor(n[id] ?? 0)));
  return { hp: l('can') * 10, rerolls: l('davul'), rarity: l('nadir') * 0.05, regionHeal: l('ozsu') * 10, revive: l('nefes'), startBoon: l('ilk') };
}
export const CILE = ['Çilesiz', 'Usta düşmanlar çok daha sık gelir', 'Düşmanlar %22 daha hızlı', 'Her iyileşme yarıya iner', 'Patronlar yeni bir saldırı öğrenir', 'Hepsi bir arada'];
