import type { Meta } from '../save/store';
import { spentLevels, MAX_NODES } from './meta';

export interface Line { id: string; w: number; when: (m: Meta) => boolean; text: string }
const L = (id: string, w: number, when: (m: Meta) => boolean, text: string): Line => ({ id, w, when, text });
const killed = (k: string) => (m: Meta) => m.last?.killer === k && !m.last.won;
const god = (g: string) => (m: Meta) => m.last?.god === g;
const deal = (b: string) => (m: Meta) => !!m.last?.bargains.includes(b);

/** Ak Ana’nın sözleri. w büyüdükçe öncelik artar; en fazla iki cümle. */
export const DIALOGUE: Line[] = [
  L('ilk', 99, (m) => m.runs === 0, 'Uyandın demek. Güneş yok, çay da soğudu; ikisini de sen halledeceksin.'),
  L('ilkolum', 98, (m) => m.deaths === 1 && !!m.shadow, 'Düştüğün yerde bir şey kalmış. Senin boyunda, senin huyunda.'),
  L('golge2', 60, (m) => !!m.shadow && m.deaths > 1, 'Gölgen eve dönmedi yine. Yolda karşılaşırsanız selamımı söyle.'),
  L('golge3', 70, (m) => !!m.last?.shadowBeaten, 'Kendini yenmişsin. Çoğu insan bunun için ömür harcar, sen bir oda harcadın.'),
  L('golge4', 55, (m) => !!m.last?.shadowBeaten, 'Eski hâlinle barıştın mı, yoksa yalnızca dövdün mü? İkisi de sayılır.'),
  L('kormos', 40, killed('kormos'), 'Körmös mü? Evladım, onlar kendi kuyruğuna basar.'),
  L('kormos2', 38, killed('kormos'), 'Körmös koşarken güler. Bir dahakine gülmesine fırsat verme.'),
  L('kozcu', 40, killed('kozcu'), 'Közcü uzaktan yaktı seni. Yanına git, yakından çok sıkılgandır.'),
  L('boynuzlu', 40, killed('boynuzlu'), 'Boynuzlu dümdüz gider. Sen de dümdüz durmuşsun.'),
  L('boynuzlu2', 38, killed('boynuzlu'), 'Boğayı duvara davet et. Kibarca, son anda çekilerek.'),
  L('balbal', 40, killed('balbal'), 'Balbal bin yıldır ayakta. Seni beklemiş gibi olma.'),
  L('albasti', 40, killed('albasti'), 'Albastı yanında belirince ona bakma, yere bak. Kötülük önce yere düşer.'),
  L('kuzgun', 40, killed('kuzgun'), 'Kuşlar mı yedi seni? Bunu kimseye anlatmayalım.'),
  L('yarik', 40, killed('yarik'), 'Yarığın tükürdüğü yerde durulmaz. Annen öğretmedi mi, ben öğreteyim.'),
  L('tepegoz', 50, killed('tepegoz'), 'Tepegöz’ün gözü yorulunca açılır. Sen de o zaman terbiyesizlik et.'),
  L('tepegoz2', 48, killed('tepegoz'), 'Koca adam, tek göz. Arkasına geçince seni göremez, ama göze vurmak için önünde ol.'),
  L('kenevir', 50, killed('kenevir'), 'O yaprağın dumanına girilmez evladım. Şişeye bak, yere düşmeden sen çekil.'),
  L('kenevir2', 48, killed('kenevir'), 'Yaprak yere önce parmağıyla vurur, sonra aralarıyla. Dönmeye başlarsa sen de onunla yürü evladım.'),
  L('yelbegen', 50, killed('yelbegen'), 'Yedi baş, yedi ağız, bir tek akıl yok. Yine de biraz yaklaşmışsın galiba.'),
  L('yelbegen2', 48, killed('yelbegen'), 'Baş düştükçe kalanlar hızlanır. Sevinmek için acele etme.'),
  L('erlik', 52, killed('erlik'), 'Erlik’i gördün demek. Kapıdan bakıp dönmek de bir şeydir.'),
  L('erlik2', 50, killed('erlik'), 'O taç başına büyük geliyor, fark ettin mi? Sen fark ettin, o da ölüm sebebin oldu.'),
  L('kendi', 58, killed('golge'), 'Kendine yenilmişsin. Hiç değilse güçlü biriymiş.'),
  L('ikiz', 58, killed('ikiz'), 'Sattığın gölge seni bulmuş. Pazarlıkta iade olmaz evladım.'),
  L('koz', 42, killed('edge'), 'Yerdeki kor için kimseyi suçlayamayız. Ayağına bak yavrum.'),
  L('ulgen', 30, god('ulgen'), 'Üstün başın yıldırım kokuyor. Ülgen’e söyle, saçını düzeltmeyi unutmuş.'),
  L('ulgen2', 28, god('ulgen'), 'Kopuz sesi duydum dün gece. Ya sen yaklaşıyordun ya hava bozuyordu.'),
  L('od', 30, god('od'), 'Od Ana seni sevmiş. Pelerinin ucu hâlâ tütüyor.'),
  L('od2', 28, god('od'), 'Ateşle oynayan yanar derler. Sen ateşi oynatıyorsun, o başka.'),
  L('ayaz', 30, god('ayaz'), 'Ayaz Ata’nın elini tutmuşsun, parmakların buz. Gel, ocağa yaklaş.'),
  L('ayaz2', 28, god('ayaz'), 'Kışı yanında taşıyorsun. Bari turşuları kapının önüne koyayım.'),
  L('yel', 30, god('yel'), 'Öyle hızlıydın ki öldüğünü geç duyduk. Yel Ana böyledir.'),
  L('yel2', 28, god('yel'), 'Rüzgâra yaslanan düşmez sanır. Bazen rüzgâr da yorulur.'),
  L('umay', 30, god('umay'), 'Omzunda kuş var. Kalsın, sana yakışmış.'),
  L('umay2', 28, god('umay'), 'Umay’ın kuşları bütün gece öttü. Uyuyamadım ama içim rahattı.'),
  L('kan', 45, deal('kan'), 'Kanını mı verdin? Bir damla da bana bıraksaydın, çorbaya koyardım.'),
  L('pgolge', 45, deal('golge'), 'Gölgeni satan güneşten ne ister? Cevap verme, düşün diye sordum.'),
  L('adim', 45, deal('adim'), 'Adımlarını vermişsin. O zaman eve kadar nasıl geldin, sormuyorum.'),
  L('goz', 45, deal('goz'), 'Gözlerini Erlik’e emanet etmişsin. O emaneti geri veren biri değildir.'),
  L('kalp', 45, deal('kalp'), 'Göğsün sessiz. Kalbini geri alınca ilk işin bana sarılmak olsun.'),
  L('zaman', 45, deal('zaman'), 'Zamanını satmışsın, bir de erken döndün. Hesabı güzelmiş Erlik’in.'),
  L('iki', 36, (m) => (m.last?.fusions.length ?? 0) > 1, 'İki Destan birden mi? Ozanlar grev yapacak, bilesin.'),
  L('destan', 34, (m) => (m.last?.fusions.length ?? 0) === 1, 'Tanrıları barıştırmışsın. Ben iki komşuyu barıştıramadım.'),
  L('yakin2', 34, (m) => !!m.last && !m.last.won && m.last.room >= 19, 'Dumanlı Bağ’a kadar çıkmışsın, üstün başın duman kokuyor. Az kalmış evladım.'),
  L('yakin', 33, (m) => !!m.last && !m.last.won && m.last.room >= 13 && m.last.room < 19, 'Göğe değmişsin, saçında yıldız tozu var. Silme, dursun.'),
  L('erken', 33, (m) => !!m.last && !m.last.won && m.last.room <= 3, 'Çabuk döndün. Bir şey mi unuttun, can gibi?'),
  L('zafer1', 97, (m) => m.wins === 1 && !!m.last?.won, 'Güneşi getirdin. Şimdi perdeleri de sen takarsın.'),
  L('zafer2', 65, (m) => m.wins > 1 && !!m.last?.won, 'Yine kazandın. Erlik yine çaldı; bu ikinizin arasında bir oyuna döndü.'),
  L('cile', 40, (m) => m.cile > 0, 'Çileyi kendin seçtin. Ağaç bunu görüyor, ben de görüyorum.'),
  L('cicek', 90, (m) => spentLevels(m.nodes) >= MAX_NODES, 'Fidan çiçek açtı. Bin yıldır ilk kez gözüm yaşardı, dumandan sayalım.'),
  L('fidan', 32, (m) => spentLevels(m.nodes) > 6, 'Fidan boy atıyor. Senin gibi: düşe kalka, ama yukarı.'),
  L('gurz', 26, (m) => m.last?.weapon === 'gurz', 'Gürzün sesi buraya kadar geldi. Tabaklar da raftan geldi.'),
  L('hancer', 26, (m) => m.last?.weapon === 'hancer', 'Kuzgunlar iyi bıçaktır. Ekmek kesme ama, küsüyorlar.'),
  L('kilic', 24, (m) => m.last?.weapon === 'kilic', 'Ay Yarığı’nı güzel tutuyorsun. Ay da öyle düşünüyordur, yarık olmasa.'),
  L('asa', 26, (m) => m.last?.weapon === 'asa', 'Yedigen’i elinde taşıyorsun. Gece göğe baktım, yedi yer boştu.'),
  L('asa2', 25, (m) => m.last?.weapon === 'asa', 'Benim asam da böyleydi. Ben onunla en çok tencere karıştırdım.'),
  L('genel1', 10, () => true, 'Davulu üç kere vurdum, dördüncüde uyandın. Bir gün ikincide uyanırsın.'),
  L('genel2', 10, () => true, 'Ağaç yanıyor ama kökü inatçı. Kime benzediğini söylemeyeyim.'),
  L('genel3', 10, () => true, 'Göğe tırmanmanın sırrı basit: düşünce buraya düş.'),
  L('genel4', 10, () => true, 'Çorba hazır, dünya değil. Önce dünyayı hallet.'),
];

export function pickLine(m: Meta): Line {
  const ok = DIALOGUE.filter((l) => l.when(m)), fresh = ok.filter((l) => !m.heard.includes(l.id));
  // her şey duyulduysa en son söylenen dışında eskilere dönülür
  const last = m.heard[m.heard.length - 1], pool = fresh.length ? fresh : ok.filter((l) => l.w <= 60 && l.id !== last);
  const top = Math.max(...pool.map((l) => l.w));
  const best = pool.filter((l) => l.w === top);
  return best[(m.runs * 7 + m.deaths) % best.length]!;
}
export const INTRO = ['Erlik Han Güneş’i çaldı, dünya ağacı Ulukayın yanıyor.', 'Sen Yula’sın. Köklerden göğe tırman, Güneş’i geri al.'];
export const BOSS_LINES: Record<string, [string, string]> = {
  tepegoz: ['Tepegöz', 'Köklerin tek gözlü bekçisi'], kenevir: ['Kenevir Baba', 'Güneş’i bahçesine asan'], yelbegen: ['Yelbeğen', 'Yedi başlı ay yiyen'], erlik: ['Erlik Han', 'Güneş’i çalan'], golge: ['Bir önceki sen', ''],
};
/** Güneş artık Erlik’te değil: düşerken kime verdiğini söyler. */
export const ERLIK_FALL = 'Güneş bende değil. Yukarıdaki Kenevir Baba’ya verdim, bahçesini ısıtıyor.';
export const KENEVIR_OPEN = ['Güneş mi? Yapraklarım onsuz büyümüyor evlat. Geç otur.', 'Erlik’i yendin demek. O zaten hep aceleciydi, ben hiç değilim.', 'Buraya kadar tırmandın, bir soğuk Tuborg iç. Kafana geliyor.'];
export const ERLIK_OPEN = ['Köklerden buraya kadar gelmişsin. Aşağısı daha rahattı.', 'Güneş mi? Gözümü alıyordu, ben de onu aldım.', 'Yine sen. Ölmeyi bir türlü ciddiye almıyorsun.'];
