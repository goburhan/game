import type { CharmDef, WeaponId } from '../sim/types';
import { TUNE } from './tuning';

export interface ComboStep {
  dmg: number; wind: number; act: number; rec: number; range: number; arc: number;
  lunge: number; knock: number; heavy: boolean; shape: 'arc' | 'circle' | 'line' | 'shot'; off: number;
}
export interface WeaponDef {
  id: WeaponId; name: string; epithet: string; desc: string; combo: ComboStep[]; moveMul: number;
  /** Uzaktan vuran silah: hedefe atılmaz, menzili mermininkidir. */ ranged?: boolean;
  /** Alınan hasarın çarpanı: uzaktan vuran asa daha ağır, yavaş gürz daha hafif alır. */ frail?: number;
  special: { name: string; cd: number; dmg: number; r: number; wind: number };
}
const s = (dmg: number, wind: number, act: number, rec: number, range: number, arc: number, lunge: number, knock: number, heavy = false, shape: ComboStep['shape'] = 'arc', off = 0): ComboStep =>
  ({ dmg, wind, act, rec, range, arc, lunge, knock, heavy, shape, off });

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  kilic: {
    id: 'kilic', name: 'Kılıç', epithet: 'Ay Yarığı', desc: 'Dengeli. Geniş yaylar, sağlam bir son vuruş.',
    combo: [s(14, 0.06, 0.08, 0.13, 84, 2.5, 26, 150), s(16, 0.06, 0.08, 0.14, 86, 2.6, 26, 160), s(28, 0.12, 0.1, 0.24, 98, 3.2, 44, 330, true)],
    moveMul: 0.62, special: { name: 'Dolunay Dönüşü', cd: 1.8, dmg: 30, r: 118, wind: 0.13 },
  },
  hancer: {
    id: 'hancer', name: 'Çift hançer', epithet: 'Kuzgunlar', desc: 'Çok hızlı. Etkileri çabuk yığar.',
    combo: [s(7, 0.03, 0.05, 0.06, 68, 1.7, 18, 60), s(7, 0.03, 0.05, 0.06, 68, 1.7, 18, 60), s(7, 0.03, 0.05, 0.06, 70, 1.8, 18, 60), s(7, 0.03, 0.05, 0.07, 70, 1.8, 18, 60), s(18, 0.07, 0.08, 0.17, 84, 2.4, 50, 240, true)],
    moveMul: 0.8, special: { name: 'Kuzgun Uçuşu', cd: 1.4, dmg: 12, r: 270, wind: 0.08 },
  },
  gurz: {
    id: 'gurz', name: 'Gürz', epithet: 'Dağ Kalbi', desc: 'Ağır ve yavaş. Her vuruşu bir deprem. Darbeyi %20 hafif alırsın.', frail: 0.8,
    combo: [s(32, 0.19, 0.1, 0.2, 98, 2.9, 34, 360, true), s(50, 0.26, 0.1, 0.3, 88, 6.3, 48, 460, true, 'circle', 52)],
    moveMul: 0.5, special: { name: 'Yer Sarsıntısı', cd: 2.2, dmg: 30, r: 100, wind: 0 },
  },
  asa: {
    id: 'asa', name: 'Kam asası', epithet: 'Yedigen', desc: 'Uzaktan yıldız atar, özel saldırı onları bağlar. Darbeyi %40 ağır alırsın.', ranged: true, frail: 1.4,
    combo: [s(9, 0.06, 0.05, 0.15, 310, 0, 0, 70, false, 'shot'), s(6, 0.06, 0.05, 0.16, 310, 0, 0, 70, false, 'shot'), s(16, 0.13, 0.06, 0.28, 300, 0, -9, 260, true, 'shot')],
    moveMul: 0.5, special: { name: 'Takımyıldız', cd: 2.6, dmg: 0, r: 340, wind: 0.1 },
  },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

/** Tılsımlar saldırının biçimini değiştirir; silah kodu bunları kimliğiyle sorar. */
export const CHARMS: CharmDef[] = [
  { id: 'k_hilal', weapon: 'kilic', name: 'Hilal Atan', desc: 'Kombonun son vuruşu ileriye 200 birim giden bir hilal fırlatır.', nums: [{ k: 'Hilal hasarı', v: () => '26' }] },
  { id: 'k_donus', weapon: 'kilic', name: 'Bitmeyen Semah', desc: 'Özel düğmesini basılı tuttukça dönüş sürer, sen de yürürsün.', nums: [{ k: 'Dönüş başına', v: () => '15' }, { k: 'En uzun', v: () => '2,6 sn' }] },
  { id: 'k_dortlu', weapon: 'kilic', name: 'Göğü Yaran', desc: 'Kombo dörde çıkar: dördüncü vuruş dev bir dikey yarıktır.', nums: [{ k: 'Yarık hasarı', v: () => '62' }, { k: 'Boy', v: () => '210' }] },
  { id: 'k_uzun', weapon: 'kilic', name: 'Uzayan Çelik', desc: 'Kılıcın uzar. Uç kısmıyla değen vuruş çok daha derin keser.', nums: [{ k: 'Menzil', v: () => '+%35' }, { k: 'Uç hasarı', v: () => '+%50' }] },
  { id: 'h_sekme', weapon: 'hancer', name: 'Aç Kuzgunlar', desc: 'Fırlattığın hançerler düşmandan düşmana 4 kez seker.', nums: [{ k: 'Sekme', v: () => '4' }] },
  { id: 'h_isin', weapon: 'hancer', name: 'Gölge Adımı', desc: 'Kombonun sonunda hedefin arkasına ışınlanıp oradan vurursun.', nums: [{ k: 'Arkadan vuruş', v: () => '+%60' }] },
  { id: 'h_yerde', weapon: 'hancer', name: 'Saplı Kalan', desc: 'Hançerler yere saplanır. Üç atıştan sonraki basışın hepsini birden geri çağırır.', nums: [{ k: 'Dönüş hasarı', v: () => '22' }, { k: 'Atış', v: () => '3 × 2' }] },
  { id: 'h_ikiz', weapon: 'hancer', name: 'İkinci Gölge', desc: 'Her üçüncü vuruşunu bir gölge ikiz hemen tekrarlar.', nums: [{ k: 'Tekrar hasarı', v: () => '%100' }] },
  { id: 'g_dalga', weapon: 'gurz', name: 'Üç Dalga', desc: 'Yer sarsıntısı, giderek büyüyen üç dalga halinde yayılır.', nums: [{ k: '2. dalga', v: () => '%70' }, { k: '3. dalga', v: () => '%55' }] },
  { id: 'g_carpma', weapon: 'gurz', name: 'Savrulan Kaya', desc: 'Vurduğun düşman uçar, çarptığı herkese hasar verir.', nums: [{ k: 'Çarpma', v: () => '24' }] },
  { id: 'g_kalkan', weapon: 'gurz', name: 'Dağ Duruşu', desc: 'Doldururken hasar almazsın, mermiler geldiği yere geri döner.', nums: [{ k: 'Geri dönen mermi', v: () => '30' }] },
  { id: 'g_yarik', weapon: 'gurz', name: 'Toprak Çatlağı', desc: 'Son vuruş zeminde ileri doğru patlayan bir çatlak açar.', nums: [{ k: 'Patlama', v: () => '3 × 34' }] },
  { id: 's_uclu', weapon: 'asa', name: 'Üç Kollu Işık', desc: 'Her atışın iki yanına birer küçük yıldız daha saçılır.', nums: [{ k: 'Yan yıldız', v: () => '2 × ' + TUNE.asa.side }] },
  { id: 's_avci', weapon: 'asa', name: 'Av Yıldızı', desc: 'Yıldızların düşmana doğru kıvrılır, vurunca yakındaki başka birine sıçrar.', nums: [{ k: 'Sıçrama', v: () => '2' }] },
  { id: 's_kara', weapon: 'asa', name: 'Kara Güneş', desc: 'Takımyıldızın ortasında herkesi içine çeken, sonra patlayan bir karanlık açılır.', nums: [{ k: 'Patlama', v: () => '40' }, { k: 'Çekiş', v: () => '1,3 sn' }] },
  { id: 's_halka', weapon: 'asa', name: 'Dönen Gök', desc: 'Çevrende üç yıldız döner; değdiği düşmanı keser, mermiyi söndürür.', nums: [{ k: 'Değme', v: () => String(TUNE.asa.orbitDmg) }, { k: 'Yıldız', v: () => '3' }] },
];
