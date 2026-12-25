import type { EliteTrait, EnemyKind } from '../sim/types';

export interface EnemyDef {
  name: string; hp: number; dmg: number; speed: number; r: number; mass: number; flying?: boolean; boss?: boolean;
  /** dalga bütçesinde kapladığı yer */
  cost: number; pack?: number; killer: string; lore: string;
}
export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  kormos: { name: 'Körmös', hp: 24, dmg: 7, speed: 156, r: 14, mass: 1, cost: 1, killer: 'bir Körmös', lore: 'Köklerde kaybolmuş ruh. Önce koşar, sonra düşünür; genelde düşünmez.' },
  cor: { name: 'Çor', hp: 8, dmg: 4, speed: 186, r: 10, mass: 0.55, cost: 0.4, pack: 5, killer: 'bir Çor sürüsü', lore: 'Topraktan beşer beşer çıkar. Sayı saymayı bilmediği için kaç kişi öldüğünü de bilmez.' },
  hortlak: { name: 'Hortlak', hp: 36, dmg: 9, speed: 104, r: 16, mass: 1.3, cost: 1, killer: 'bir Hortlak', lore: 'Mezarından yarım kalkmış. İçi Çor dolu; devrilince belli oluyor.' },
  kozcu: { name: 'Közcü', hp: 20, dmg: 7, speed: 100, r: 14, mass: 1, cost: 1, killer: 'bir Közcü', lore: 'Uzaktan köz atar. Yakınına gelinmesinden hiç hoşlanmaz.' },
  boynuzlu: { name: 'Boynuzlu', hp: 52, dmg: 13, speed: 92, r: 20, mass: 2, cost: 2, killer: 'bir Boynuzlu', lore: 'Dümdüz gider. Duvarla arası bu yüzden bozuk.' },
  balbal: { name: 'Balbal', hp: 80, dmg: 13, speed: 62, r: 21, mass: 4, cost: 2, killer: 'bir Balbal', lore: 'Bin yıldır nöbette. Kimse ona işin bittiğini söylemedi.' },
  albasti: { name: 'Albastı', hp: 34, dmg: 9, speed: 115, r: 14, mass: 1, cost: 2, killer: 'Albastı', lore: 'Gözünü kırptığında yanındadır. Kırpmasan da yanındadır.' },
  kuzgun: { name: 'Kuzgun', hp: 7, dmg: 4, speed: 200, r: 9, mass: 0.5, flying: true, cost: 0.4, pack: 5, killer: 'bir kuzgun sürüsü', lore: 'Tek başına ciddiye alınmaz. Hiç tek başına gelmez.' },
  davulcu: { name: 'Davulcu', hp: 38, dmg: 0, speed: 88, r: 16, mass: 1.4, cost: 2, killer: 'bir Davulcu', lore: 'Vurdukça yandaşlarına kalkan verir. Önce onu sustur.' },
  yarik: { name: 'Yarık', hp: 44, dmg: 11, speed: 0, r: 20, mass: 99, cost: 2, killer: 'bir Yarık', lore: 'Yerin aç ağzı. Tükürdüğü tohumlar patlar.' },
  kukla: { name: 'Gölge kukla', hp: 26, dmg: 0, speed: 40, r: 14, mass: 1, cost: 0, killer: 'bir kukla', lore: '' },
  golge: { name: 'Gölgen', hp: 420, dmg: 12, speed: 170, r: 15, mass: 3, boss: true, cost: 0, killer: 'kendi gölgen', lore: 'Bir önceki sen. Aynı hatalar, daha kötü bir ruh hâli.' },
  tepegoz: { name: 'Tepegöz', hp: 1100, dmg: 15, speed: 62, r: 42, mass: 60, boss: true, cost: 0, killer: 'Tepegöz', lore: 'Tek gözü var ama seni iki kez görür. Gözü açıkken vur.' },
  kenevir: { name: 'Kenevir Baba', hp: 4000, dmg: 15, speed: 58, r: 46, mass: 70, boss: true, cost: 0, killer: 'Kenevir Baba', lore: 'Yedi parmaklı dev yaprak. Güneş’i Erlik’ten aldı, bahçesini onunla ısıtıyor.' },
  yelbegen: { name: 'Yelbeğen', hp: 2300, dmg: 16, speed: 40, r: 56, mass: 90, boss: true, cost: 0, killer: 'Yelbeğen', lore: 'Yedi baş, yedi ayrı fikir. Azaldıkça anlaşmaya başlarlar.' },
  erlik: { name: 'Erlik Han', hp: 3800, dmg: 20, speed: 95, r: 26, mass: 60, boss: true, cost: 0, killer: 'Erlik Han', lore: 'Yeraltının hanı. Güneş’i çaldı, şimdi gözü kamaşıyor.' },
  ikiz: { name: 'Çalınan gölgen', hp: 420, dmg: 12, speed: 150, r: 15, mass: 3, cost: 0, killer: 'sattığın gölge', lore: 'Pazarlıkta verdiğin gölge. Erlik ona iyi bakmış.' },
};
export const CODEX_ENEMIES: EnemyKind[] = ['kormos', 'cor', 'kozcu', 'hortlak', 'kuzgun', 'boynuzlu', 'balbal', 'davulcu', 'albasti', 'yarik', 'golge', 'tepegoz', 'yelbegen', 'erlik', 'kenevir'];
export const TRAITS: Record<Exclude<EliteTrait, ''>, string> = {
  kalkan: 'Kalkanlı', patlak: 'Patlayan', hizli: 'Hızlı', halka: 'Halka saçan',
};
