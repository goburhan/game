import type { BargainDef } from '../sim/types';

export const BARGAINS: BargainDef[] = [
  { id: 'kan', name: 'Kanın', desc: 'Bütün hasarın %40 artar, vuruşların kan izi gibi parlar.', cost: 'Erlik’in verdiği hasar %20 artar.', erlik: 'Kanın damarlarımda. Sıcakmış.', mods: () => ({ dmg: 0.4 }), nums: [{ k: 'Bütün hasar', v: () => '+%40' }] },
  { id: 'golge', name: 'Gölgen', desc: 'Peşinden gelen bir ikiz, her vuruşunu tekrarlar.', cost: 'Erlik savaşın ortasında kendi ikizini çağırır.', erlik: 'Gölgeni getirdim. Seni özlememiş.', nums: [{ k: 'İkiz hasarı', v: () => '%35' }] },
  { id: 'adim', name: 'Adımların', desc: 'İki atılma hakkı daha kazanırsın.', cost: 'Erlik saldırmadan önce ışınlanır.', erlik: 'Adımların bende. Nereden geleceğimi bil bakalım.', mods: () => ({ dashCharges: 2 }), nums: [{ k: 'Atılma hakkı', v: () => '+2' }] },
  { id: 'goz', name: 'Gözlerin', desc: 'Düşmanın zayıf yerini görürsün; çok daha sık kritik vurursun.', cost: 'Erlik’le savaşırken arena zaman zaman kararır.', erlik: 'Gözlerini ödünç aldım. Karanlığa alışırsın.', mods: () => ({ crit: 0.25 }), nums: [{ k: 'Kritik şansı', v: () => '+%25' }] },
  { id: 'kalp', name: 'Kalbin', desc: 'Her öldürüşün seni iyileştirir ama azami canın yarıya iner.', cost: 'Erlik ikinci evreye geçerken canının %15’ini yeniler.', erlik: 'Kalbin hâlâ atıyor. Göğsümde.', nums: [{ k: 'Öldürme başına', v: () => '2 can' }, { k: 'Azami can', v: () => 'yarısı' }] },
  { id: 'zaman', name: 'Zamanın', desc: 'Kusursuz kaçış penceren iki katına çıkar.', cost: 'Erlik %20 daha sık saldırır.', erlik: 'Zamanını harcıyorum. Seninki bol sanıyordun.', mods: () => ({ perfect: 1 }), nums: [{ k: 'Kaçış penceresi', v: () => '240 ms' }] },
];
