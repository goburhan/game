# KUT: Ulukayın'ın Külleri — Tek Seferde Yapım Talimatı

Bu dosya, boş bir klasörden oynanabilir ve cilalı bir oyun çıkarman için gereken her şeyi içerir. Baştan sona oku, sonra uygula.

## 0. Görev ve çalışma kuralları

**Görev:** Mobil tarayıcıda oynanan, izometriğe yakın üstten bakışlı bir hack and slash roguelite yap. Hades'in akıcılığını, oda-ödül döngüsünü ve lütuf sistemini referans al. Karakter, isim, metin, görsel ve arayüzde Hades'ten hiçbir şey kopyalama; bu oyunun dünyası Türk mitolojisidir.

**En önemli hedef:** Oyuncu her geliştirmeden sonra "vay, artık bambaşkayım" demeli. Kapsam ile vuruş hissi çatışırsa vuruş hissini seç.

**Nasıl çalışacaksın:**

- Bana soru sorma. Burada yazmayan konularda en iyi kararı ver ve `KARARLAR.md` içine bir satırla not et.
- Bölüm 12'deki aşama sırasını izle. Her aşamanın sonunda oyun çalışır durumda olmalı.
- Her aşama bitince `ILERLEME.md` dosyasını güncelle. Oturum kesilirse oradan devam edeceksin.
- `TODO`, boş fonksiyon, "yakında" yazısı veya çalışmayan düğme bırakma. Bir özelliği yetiştiremiyorsan arayüzden de çıkar ve son raporda söyle.
- Harici görsel, ses veya font dosyası indirme. Her şey kodla üretilecek.
- Oyundaki bütün metinler Türkçe olacak. Kod içindeki isimler İngilizce olacak.
- Test etmediğin bir şeyi test ettim deme.

## 1. Teknik temel

| Konu | Karar |
|---|---|
| Araçlar | Vite + TypeScript (`strict: true`) |
| Çalışma zamanı kütüphanesi | Yok. React, Phaser, Pixi kullanma |
| Çizim | Canvas 2D; oyun dünyası canvas'ta, menü ve kartlar DOM/CSS'te |
| Ses | Web Audio API, tamamı prosedürel |
| Test | Vitest; tarayıcı kontrolü için mümkünse Playwright |
| Kayıt | `localStorage`, sürüm numaralı, `try/catch` içinde |
| Yayın | `vite.config.ts` içinde `base: './'`; `dist/` herhangi bir statik sunucuda çalışmalı |

**Mimari kuralları:**

- `src/sim/` oyun mantığıdır; DOM, canvas ve ses bilmez. Böylece testte ekransız çalışır.
- Simülasyon sabit 60 Hz adımla ilerler, çizim ara değerleme yapar. Bir karede en fazla 5 adım at.
- Simülasyon dış dünyaya olay yayınlar (`hit`, `kill`, `dash`, `perfectDodge`, `boonPicked` vb.). Çizim, ses ve titreşim bu olayları dinler.
- Rastgelelik tohumlu bir üreteçten gelir; `sim` içinde `Math.random` yasak.
- Lütuflar, düşmanlar, silahlar ve odalar veri dosyalarında tanımlanır. Yeni bir lütuf eklemek motoru değiştirmeyi gerektirmemeli.

```
src/
  main.ts
  sim/      world, player, enemies, bosses, combat, status, boons, fusions,
            bargains, rooms, shadow, rng, events
  data/     weapons, boons, fusions, bargains, enemies, regions, dialogue, meta
  render/   camera, sprites, puppet, particles, trails, arena, lighting
  audio/    engine, sfx, music
  input/    touch, keyboard
  ui/       hud, cards, camp, menus, codex, styles.css
  save/
tests/
```

## 2. Hikâye ve atmosfer

Erlik Han, dünya ağacı Ulukayın'ın tepesine tırmanıp Güneş'i çaldı. Ağaç yanıyor. Genç kam **Yula**, ağacın köklerinden göğe tırmanıp Güneş'i geri almalı. Her öldüğünde köklerdeki kampında, davulunun sesiyle yeniden uyanır.

Anlatım kısa ve esprili olsun: bir seferde en fazla iki cümle. Oyuncu her diyaloğu dokunarak geçebilmeli. Kamptaki tek karakter olan **Ak Ana**, son koşuda olanlara göre konuşur: seni kim öldürdü, hangi tanrıya yaslandın, hangi pazarlığı kabul ettin. En az 40 farklı satır yaz.

| Bölge | Görünüm | Palet | Patron |
|---|---|---|---|
| 1. Tamag (kökler) | Köz, kemik, demir kökler | `#140a12` `#4a1220` `#ff5a2c` | Tepegöz |
| 2. Bozkır (gövde) | Gece otları, balballar, ay ışığı | `#07161c` `#12464a` `#e8c46a` | Yelbeğen |
| 3. Gök (dallar) | Bulut, altın yapraklar, yıldızlar | `#120f2e` `#3d3a8c` `#ffe9a8` | Erlik Han |

**Sanat yönü:** Kaya resimleri ile kilim motiflerinin karanlıkta parlaması. Koyu silüetler, kalın kontur, az sayıda doygun renk. Düz daireler ve karelerden oluşan "programcı çizimi" görünümü kabul edilmez.

- Karakterler parçalı kukla olsun: gövde, baş, kollar, pelerin, silah. Animasyonu kodla ver: koşarken eğilme, saldırıda gerilme ve savrulma, darbede ezilme.
- Yula: geyik boynuzlu kam başlığı, birkaç noktalı ip fiziğiyle dalgalanan pelerin, parlayan gözler.
- Zemin motifleri kilim desenlerinden prosedürel üretilsin ve bölge başına bir kez ara tuvale çizilsin.
- Işık: önceden çizilmiş yumuşak ışık görsellerini `lighter` ile bindir. Her karede `shadowBlur` veya `filter` kullanma, mobilde yavaştır.
- Varlıkları y konumuna göre sırala ve altlarına elips gölge koy.

## 3. Mobil kontrol ve ekran

**Dikey ekran önceliklidir**, yatayda da düzgün çalışır. Masaüstü tarayıcı da desteklenir.

- **Sol yarı:** Parmağın değdiği yerde beliren yüzer joystick.
- **Sağ alt:** Büyük **Saldırı** düğmesi (basılı tutunca kombo sürer), çevresinde **Atılma**, **Özel** ve **Tecelli** düğmeleri. En küçük dokunma alanı 56 px, saldırı düğmesi en az 84 px.
- Aynı anda en az üç parmağı doğru işle: Pointer Events, `setPointerCapture` ve `pointercancel`.
- **Nişan yardımı:** Saldırı, joystick yönündeki 100° koni içinde en yakın düşmana döner. Koni boşsa menzildeki en yakın düşmana döner.
- **Girdi tamponu:** 140 ms. Atılma, her saldırının toparlanma anını iptal edebilir.
- Klavye: WASD/oklar, J saldırı, K özel, Boşluk atılma, L tecelli, Esc duraklatma.

**Tarayıcı tuzakları (hepsi zorunlu):**

- `viewport-fit=cover`, `100dvh`, `env(safe-area-inset-*)`; oyun alanında `touch-action: none`.
- Sayfa kayması, çift dokunma yakınlaştırması, metin seçimi ve uzun basma menüsü engellensin.
- iOS'ta ses ilk dokunuşla açılsın; arka plandan dönünce `AudioContext` yeniden başlatılsın.
- `visibilitychange` olayında oyun dursun.
- **Koşu her oda girişinde kaydedilsin.** Tarayıcı sekmeyi kapatırsa ana ekranda "Devam et" görünsün.
- `navigator.vibrate` yalnızca varsa çağrılsın.
- Web app manifest ekle; ana ekrana eklenince tam ekran açılsın.

**Kamera:** Ekranın kısa kenarı yaklaşık 460 dünya birimi göstersin. Kamera, hareket yönüne ve yakındaki düşmanlara doğru hafifçe kaysın. Oyuncu hiçbir zaman düğmelerin altında kalmasın. Ekran dışındaki tehditler için kenarda ok göster.

## 4. Savaş hissi

Aşağıdaki sayılar başlangıç değeridir. Hepsini tek bir `data/tuning.ts` dosyasında topla.

| Değer | Sayı |
|---|---|
| Can | 100 |
| Hız | 230 birim/sn |
| Atılma | 150 birim, 0,18 sn, süresince hasar almaz |
| Atılma hakkı | 2, her biri 0,9 sn'de dolar |
| Kritik | %5 şans, 2 kat hasar |
| Hasar sonrası dokunulmazlık | 0,6 sn |

**Silahlar:**

| Silah | Kombo hasarı | Özel | Karakteri |
|---|---|---|---|
| **Kılıç "Ay Yarığı"** | 14 / 16 / 28 | Çevresini biçen dönüş, 30 hasar, 2,5 sn | Dengeli, geniş yaylar |
| **Çift hançer "Kuzgunlar"** | 7 × 4, sonra 18 | Hançerleri fırlatıp geri çağırma, gidiş ve dönüş 12'şer, 2 sn | Çok hızlı, etkileri çabuk yığar |
| **Gürz "Dağ Kalbi"** | 32 / 50 | Basılı tutup bırakınca yer sarsıntısı, 30–80, 3 sn | Ağır, dev vuruşlar |

**Her isabette hepsi birden olmalı:**

1. Donma karesi: hafif vuruşta 40 ms, ağır vuruşta 90 ms, patron ölümünde 250 ms. Peş peşe isabetlerde toplam süreyi sınırla, oyun takılıyor gibi hissettirmesin.
2. Düşmanda 60 ms beyaz parlama, geri savrulma ve ezilme.
3. Vuruş yönünde kıvılcım, silahın ardında kalın bir iz.
4. Yöne bağlı kamera itmesi. Rastgele titreme yalnızca ağır vuruşlarda.
5. Katmanlı ses: tok darbe ve tiz detay. Kombo uzadıkça perde pentatonik dizide yükselsin.
6. Hasar sayısı. Aynı hedefe kısa sürede gelen hasarlar tek sayıda birleşip büyüsün.

**Kusursuz kaçış:** Oyuncu, darbenin inmesine 120 ms'den az kala atılırsa zaman 0,35 sn yavaşlar, davul sesi patlar ve sonraki vuruş 2 kat hasar verir.

**Son düşman:** Odanın son düşmanı ölürken zaman 0,5 sn yavaşlar ve kamera hafifçe yaklaşır.

**Adalet:** Her düşman saldırısı en az 0,45 sn önceden, zeminde net bir şekille haber verilsin. Tehlike her zaman aynı sıcak kırmızı-beyaz renkle gösterilsin; oyuncunun kendi efektleri bu rengi kullanmasın. Aynı anda en fazla 3 düşman saldırıya kalksın. Ekran dışından saldırı başlamasın.

## 5. Haz motoru: geliştirmeler

Oyunun kalbi burası. En çok emeği bu bölüme ver.

### 5.1 Altı değişmez kural

1. **Davranış değişir, yalnızca sayı değil.** "+%10 hasar" tek başına bir kart olamaz.
2. **Güç tadımı.** Kart seçilir seçilmez oda kapanmadan önce 4 saniyeliğine 6 zayıf gölge kukla belirir. Hasar vermezler, tek işleri yeni güçle parçalanmaktır. Oyuncu gücü anında dener. Dokunarak geçilebilir.
3. **Build gözle görülür.** Her tanrıdan alınan ilk lütuf Yula'nın bedenine kalıcı bir parça ekler (Bölüm 5.3). Lütuf arttıkça parça büyür ve parlar.
4. **Build kulakla duyulur.** Her tanrı müziğe bir çalgı ekler (Bölüm 9). Koşunun sonunda çalan parça, oyuncunun yaptığı build'dir.
5. **Merak hiç bitmez.** Kartta "Destan'a 1 lütuf kaldı" gibi ipuçları görünür. Keşfedilmemiş Destanların adı "???" olarak yazılır.
6. **Güç taşması serbesttir.** 3. bölgede oyuncu haksızlık derecesinde güçlü hissetmeli. Düşman canı artar ama oyuncu gücü ondan hızlı artar.

### 5.2 Yuvalar ve seviyeler

- Dört ana yuva vardır: **Saldırı, Özel, Atılma, Tecelli**. Bir yuvada tek tanrı durur. Dolu yuva için gelen farklı tanrı kartı "Değiştir" etiketi taşır ve eskisinin seviyesini korur.
- Pasiflerin sayı sınırı yoktur.
- Nadirlik çarpanları: Sıradan 1, Nadir 1,3, Destansı 1,7, Efsane 2,2. Temel şanslar %60 / %27 / %10 / %3. Üst üste 3 seçimde Destansı veya üstü gelmezse dördüncüde garanti edilir.
- Aynı lütuf yeniden gelirse seviyesi artar, üst sınır 3. Seviye 2 etkinin boyutunu ve hasarını %40 artırır. **Seviye 3 etkinin davranışını ikiye katlar:** iki şimşek dalı, çift ateş izi, iki rüzgâr kesiği gibi. Kart bunu açıkça yazar.
- Her seçimde 3 kart gelir. Koşu başına 2 kez kart yenileme hakkı vardır.
- Kartta gücün adı, tek cümlelik açıklaması, gerçek sayıları ve varsa "şu an → sonra" karşılaştırması bulunur. Kartın üstünde etkinin küçük, hareketli bir önizlemesi oynar.

### 5.3 Beş tanrı

Her koşuda beş tanrıdan dördü görünür. Oyuncunun zaten lütfunu taşıdığı tanrılar 1,6 kat daha sık gelir; böylece build'ler dağılmaz.

| Tanrı | Tema ve renk | Bedendeki izi | Çalgısı |
|---|---|---|---|
| **Ülgen** | Zincir şimşek, `#8fd3ff` | Boynuzlar arasında elektrik | Kopuz |
| **Od Ana** | Yığılan yanık, `#ff9a2e` | Pelerinin ucu alev alır | Boğuk, kirli bas |
| **Ayaz Ata** | Üşütme ve dondurma, `#d6f4ff` | Omuzlarda buz kristalleri | Çanlar |
| **Yel Ana** | Hız ve rüzgâr kesikleri, `#7dffb8` | Ayaklarda girdap | Kaval |
| **Umay** | Ruh kuşları ve koruma, `#ffb3e6` | Sırtta ışıktan kanatlar | Koro benzeri ses |

**Durum etkileri:**

- **Yanık:** Yük başına saniyede 4 hasar, 3 sn sürer, en fazla 8 yük.
- **Üşüme:** 5 yükte düşman 1,2 sn donar ve bu sırada %30 fazla hasar alır. Sonraki 3 sn yeniden donmaz. Patronlar donmaz, 2 sn boyunca %25 yavaşlar.
- **Kuş:** Oyuncunun çevresinde döner, 1,2 sn'de bir en yakın düşmana dalıp 10 hasar verir. Başlangıçta en fazla 4 kuş.

**Yuva lütufları:**

| Tanrı | Saldırı | Özel | Atılma | Tecelli |
|---|---|---|---|---|
| Ülgen | İsabet, 2 düşmana %40 hasarla sıçrar | Vurulan her hedefe gökten 20 hasarlık yıldırım iner | Kalkış noktasına 0,4 sn sonra 35 hasarlık yıldırım düşer | 4 sn fırtına; rastgele hedeflere 14 yıldırım |
| Od Ana | Her isabet 1 yanık yükler | 3 sn yanan zemin bırakır | Geçtiği yolda ateş izi bırakır | 5 göktaşı, her biri 60 hasar ve 3 yanık |
| Ayaz Ata | Her isabet 1 üşüme yükler | Çevreye 8 buz mızrağı saçar | Varış noktasında 3 üşümelik soğuk patlaması | Görünen herkesi dondurur, 2 sn sonra 90 hasarla kırar |
| Yel Ana | Kombonun son vuruşu ileri uçan rüzgâr kesiği atar | Vurmadan önce düşmanları içine çeker | +1 atılma hakkı; atılma içinden geçtiği düşmanı 18 hasarla keser | 4 sn dünya %70 yavaşlar, Yula yavaşlamaz |
| Umay | Her 8. isabette bir kuş doğar | 15 canlık kalkan verir | Ardında hedef arayan 3 tüy bırakır | 25 can iyileştirir, 12 kuşluk sürü salar |

**Pasifler:**

| Tanrı | 1 | 2 | 3 |
|---|---|---|---|
| Ülgen | Şimşek +2 kez daha sıçrar | Her 10. isabet dev bir yıldırım çağırır | Şimşek vurmuş düşmana kritik şansı +%20 |
| Od Ana | Yanarak ölen patlar ve yanığını bulaştırır | Yanan düşmana +%25 hasar | Yanık sınırı 8'den 16'ya çıkar |
| Ayaz Ata | Donmuşken ölen parçalanıp çevreye 25 hasar verir | Üşüyen düşman %30 yavaş saldırır | Donma eşiği 5'ten 3'e iner |
| Yel Ana | Atılma sonrası 1,5 sn +%35 saldırı hızı | Kusursuz kaçış atılma haklarını doldurur | Saldırı hızı +%20, hareket izi ardında kesik bırakır |
| Umay | Kuş sınırı 4'ten 8'e çıkar | Her 12. öldürme 4 can verir | Tam candayken kuşlar 2 kat hasar verir |

### 5.4 Destanlar: iki tanrının birleşimi

İki tanrının her birinden en az 2 lütuf alınınca sonraki tanrı ödülünde ilgili Destan **garanti** gelir. Bir koşuda en fazla 2 Destan alınabilir. Kartı özeldir: tam ekran, iki renkli, kendi ses cümlesiyle.

| Çift | Destan | Etki |
|---|---|---|
| Ülgen + Od Ana | **Yıldırım Yangını** | Şimşek, yanan düşmanın kalan bütün yanığını anında patlatır |
| Ülgen + Ayaz Ata | **Kırık Gök** | Şimşek yiyen donmuş düşman, her biri şimşek taşıyan 8 buz parçasına ayrılır |
| Ülgen + Yel Ana | **Fırtına Adımı** | Son atılmaların noktaları 2 sn boyunca elektrik telleriyle bağlanır |
| Ülgen + Umay | **Gök Kartalı** | Kuşlar kartala dönüşür; her dalış bir yıldırım indirir |
| Od Ana + Ayaz Ata | **Buhar Patlaması** | Donmuş düşmana yanık değince geniş alana 45 hasarlık, sersemleten buhar patlar |
| Od Ana + Yel Ana | **Ateş Hortumu** | Özel saldırı, düşmanları çekip yakan gezgin bir hortum doğurur |
| Od Ana + Umay | **Anka** | Bölge başına bir kez ölümden 40 canla ve dev bir alev dalgasıyla dönersin |
| Ayaz Ata + Yel Ana | **Tipi** | Hareket ettikçe çevrende büyüyen, üşüten bir kar fırtınası oluşur |
| Ayaz Ata + Umay | **Buz Yumurtası** | Donarak ölen düşman yumurta bırakır; yumurtadan buz kuşu çıkar |
| Yel Ana + Umay | **Göç** | Her atılmada bütün kuşlar seninle aynı hatta uçup düşmanları deler |

### 5.5 Suret: tek tanrıya adanmak

Aynı tanrıdan 5 lütuf toplayan oyuncu Tecelli'yi kullandığında 8 saniye o tanrının suretine bürünür: Yula büyür, rengi ve silueti değişir, müzik o çalgıyla coşar, bütün saldırıları o tanrının etkisini 2 kat uygular. Böylece iki yol da ödüllüdür: karıştıran Destan, adanan Suret kazanır.

Tecelli göstergesi hasar verdikçe dolar; ortalama bir odada yaklaşık yarısı dolmalı. Tanrısız başlangıç Tecelli'si 70 hasarlık bir davul dalgasıdır.

### 5.6 Silah tılsımları

1. ve 2. bölgede birer kez garanti gelir; 3 seçenek sunar. Saldırının biçimini değiştirir.

- **Kılıç:** Son vuruş 200 birim ilerleyen bir hilal fırlatır / Dönüş basılı tutuldukça sürer / Üçlü kombo, dev bir dikey yarıkla dörtlü olur / Kılıç uzar, uç kısmı %50 fazla vurur.
- **Hançer:** Hançerler düşmandan düşmana 4 kez seker / Kombonun sonunda hedefin arkasına ışınlanır / Fırlatılan hançerler yerde kalır, geri çağrılınca hepsi döner / Her üçüncü vuruş bir gölge ikizle tekrarlanır.
- **Gürz:** Sarsıntı üç dalga halinde yayılır / Vurduğu düşman diğerlerine çarpıp hasar verir / Doldururken hasar almaz ve mermileri geri çevirir / Son vuruş zeminde patlayan bir yarık açar.

### 5.7 Etki zinciri güvenliği

- Her hasarın bir `procDepth` değeri olsun. Oyuncu vuruşu 0'dır; ondan doğan etki 1, onun doğurduğu 2 olur. Derinliği 2 olan hasar yeni etki doğuramaz.
- Tek bir simülasyon adımında en fazla 60 etki işle, kalanı sonraki adıma bırak.
- Hasar formülü: `temel × (1 + toplanan bonuslar) × kritik × hedef zafiyeti`.

## 6. Şaşırtıcı sistemler

### 6.1 Gölgen: eski sen, yeni düşmanın

Oyuncu ölünce build'i kaydedilir: silah, lütuflar, baskın tanrı, öldüğü bölge. Sonraki koşuda o bölgenin patronundan önceki odada **oyuncunun eski hali** çıkar. Aynı silahı kullanır, atılır, baskın tanrısının etkilerini yapar. Saldırıları düşman kurallarına uyar: önceden haber verir ve hasarı sınırlıdır.

- Ekrana "Bir önceki sen" ve onu öldüren şeyin adı yazılır.
- Yenilince eski build'den 3 lütuf sunar; oyuncu birini **mirasa** alır.
- Yenilirse gölge kaybolur. Zaferle biten koşu gölge bırakmaz.

Böylece ölüm bile bir ödül vaadine dönüşür. İlk ölümden sonra Ak Ana bunu tek cümleyle sezdirsin, açıkça anlatmasın.

### 6.2 Erlik'in pazarlıkları

Bazı kapıların ardında Erlik'in fısıltısı bekler. Verdiği güç Efsane düzeyindedir. **Karşılığında aldığı şeyi son savaşta sana karşı kullanır.** Kart bunu açıkça yazar. Reddetmek serbesttir ve 25 can verir.

| Pazarlık | Sen kazanırsın | Erlik kazanır |
|---|---|---|
| Kanın | Bütün hasarın +%40 | Verdiği hasar +%20 |
| Gölgen | Seni izleyip %35 hasarla vuran bir ikiz | Savaş ortasında bir ikizini çağırır |
| Adımların | +2 atılma hakkı | Saldırılarından önce ışınlanır |
| Gözlerin | Kritik şansı +%25 | Arena zaman zaman kararır, yalnızca tehlike işaretleri parlar |
| Kalbin | Azami can 60'a iner, öldürme başına 2 can | 2. evreye geçerken %15 can yeniler |
| Zamanın | Kusursuz kaçış penceresi 2 katı | Saldırı aralığı %20 kısalır |

Erlik, kabul edilen her pazarlığı savaşın başında yüzüne söyler.

## 7. Koşu yapısı ve denge

- 3 bölge, her bölgede 5 oda ve 1 patron: toplam 18 oda. Hedef süre 12–16 dakika.
- Oda temizlenince 2 veya 3 kapı açılır. Her kapının üstünde ödülünün simgesi görünür; seçim oyuncunundur.
- Ödül türleri: tanrı lütfu, silah tılsımı, can (30), köz, Erlik pazarlığı, "Usta" düşmanlı oda (bir kademe yüksek nadirlik).
- 1. oda her zaman tanrı lütfudur ve 20 saniyede bitecek kadar kolaydır. **Oyuncu ilk gücünü ilk 45 saniyede almalı.**
- Her kapı seçiminde en az bir tanrı lütfu bulunur. Tipik bir koşuda 10–12 lütuf toplanır. Lütufların çoğunu izleyen bir oyuncu 2. bölgede ilk Destanını görebilmeli.
- Patronlardan önce 25 can veren kısa bir pınar bulunur. Patronlar Destansı veya üstü ödül verir.
- Her bölge için en az 4 arena düzeni yap; sütun, çukur ve tehlike yerleri değişsin. Normal arena yaklaşık 900 × 1100 birimdir.

**Ölçekleme (oda numarası `n`, 1–18):** düşman canı `temel × (1 + 0,16 × (n − 1))`, düşman hasarı `temel × (1 + 0,05 × (n − 1))`. Oda başına düşman sayısı 6'dan 18'e çıkar ve 2–3 dalgaya bölünür. İlk odada sıradan bir düşman 2–3 vuruşta, sondaki odada iyi bir build ile çoğu zaman 1–2 vuruşta ölmeli.

**Düşmanlar:**

| Düşman | Can | Hasar | Davranış |
|---|---|---|---|
| Körmös | 30 | 8 | Koşup pençe atar |
| Közcü | 24 | 8 | Uzakta durur, yavaş mermi atar |
| Boynuzlu | 60 | 14 | Çizgi gösterip hücum eder, duvara çarpınca sersemler |
| Balbal | 90 | 16 | Yavaş taş bekçi, daire şeklinde yere vurur |
| Albastı | 40 | 10 | Kaybolur, oyuncunun yanında belirir |
| Kuzgun sürüsü | 8 × 5 | 4 | Küçük, çok sayıda; zincirleme güçler için şölen |
| Davulcu | 45 | 0 | Diğerlerine kalkan verir, öncelikli hedef |
| Yarık | 50 | 12 | Yerde patlayan tohumlar bırakır |

Her bölge en az 4 düşman türü kullansın ve yenilerini tek tek tanıtsın. "Usta" sürümlerin canı 3 kat, bir ek yeteneği ve belirgin bir renk çizgisi vardır.

**Patronlar:** Her birinin kendi tanıtım anı, can çubuğu, en az 4 saldırısı ve %50 canda başlayan 2. evresi olsun.

- **Tepegöz (1100 can):** Kaya fırlatır, yere vurup dalga yollar, yakalamak için uzanır, hücum eder. Gözü ara sıra açılır; göze gelen vuruş 2 kat hasar verir. 2. evrede arenanın kenarları közle daralır.
- **Yelbeğen (2300 can):** Yedi başlı ejder. Başlar sırayla ısırır, ateş üfler, mermi yağdırır, kuyruk süpürür. Can azaldıkça başlar düşer ama kalanlar hızlanır.
- **Erlik Han (3800 can):** Kara demir taç ve kırık Güneş. Orak yayları, çağrılan gölgeler, daralan halkalar, çapraz ışınlar. Kabul edilen pazarlıkları kullanır. 2. evrede arka plan bütünüyle değişir ve kampın tanıdık ezgisi bozularak çalar.

Patron canlarına oda ölçeklemesi uygulanmaz. Hedef savaş süresi 50–90 saniye.

## 8. Kalıcı ilerleme

- Ölünce de kazanınca da **köz** toplanır. İlk koşu bile en az bir şey almaya yetmeli.
- Kampta küçük bir fidan vardır. Köz harcandıkça **fidan gözle görülür biçimde büyür**; son düğüm açılınca çiçek açar.
- 8 düğüm, her biri 1–3 seviye: azami can, kart yenileme hakkı, başlangıç nadirliği, bölge arası iyileşme, bir kez ölümden dönme, hançer, gürz, başlangıç lütfu.
- Kalıcı güç toplam gücün yaklaşık dörtte birini geçmesin; asıl haz koşunun içinden gelsin.
- **Kodeks:** Keşfedilen lütuflar, Destanlar ve düşmanlar. Bulunmayanlar silüet olarak görünür.
- Zaferden sonra **Çile** seviyeleri 1–5 açılır: daha çok Usta, hızlı düşman, az iyileşme, ek patron saldırısı, 5. seviyede hepsi bir arada.
- Koşu sonu ekranı: build özeti, en yüksek tek vuruş, en uzun kombo, süre, öldüren düşman ve belirgin bir "Tekrar" düğmesi. Ölümden yeni koşuya en fazla iki dokunuş.

## 9. Ses: build'in şarkısı

Web Audio ile ileriye dönük zamanlanan bir müzik motoru kur. Re minör pentatonik kullan. Tempo 1. bölgede 100, 2. bölgede 112, 3. bölgede 124, patronda +8.

- Temel katman kam davuludur ve hep çalar.
- Her tanrının çalgısı ilk lütufla girer; lütuf sayısı arttıkça ezgisi zenginleşir. Bütün çalgılar aynı armoniye uyduğu için her build kulağa hoş gelmeli.
- Destan alınınca iki çalgı birbirine cevap veren özel bir motif çalar.
- Savaş dışında ve kart ekranında alçak geçiren filtreyle boğulur, savaş başlayınca açılır.
- Koşu sonu ekranında build'in müziği filtresiz çalar ve "Bu koşunun şarkısı" yazar.
- Efektler: savurma, isabet, kritik, atılma, kusursuz kaçış, hasar alma, kapı, kart çevirme, her nadirliğe ayrı seçim sesi. Aynı ses üst üste binince kısılsın; ana çıkışta sınırlayıcı olsun.
- Müzik ve efekt için ayrı ses ayarı.

## 10. Arayüz

- Savaş ekranı sade kalsın: solda can, üstte küçük lütuf simgeleri, sağ üstte duraklatma. Can %30'un altına inince kenarlar nabız gibi atsın.
- Kart sahnesi tören gibi olsun: dünya yavaşlar ve kararır, tanrının silüeti belirir, kartlar tek tek döner. Seçilen kart ışığa dönüşüp Yula'nın içine akar. Toplam 1,2 saniyeyi geçmesin ve dokunarak hızlandırılabilsin.
- Yanlış dokunmayı önle: kartlar açıldıktan sonra ilk 350 ms girdi alma.
- Duraklatma ekranında bütün build okunabilsin.
- Öğretici metin duvarı olmasın. İlk koşuda hareket, saldırı ve atılma birer kısa ipucuyla, yeri geldiğinde öğretilsin.
- Yazılar en az 14 px. Türkçe karakterleri (ğ, ş, ı, İ) destekleyen sistem fontlarını kullan. Büyük harfe çevirirken `tr` yerelini kullan ve `<html lang="tr">` yaz.
- Ayarlar: ses, titreşim, ekran sarsıntısı (%0–100), hasar sayıları, azaltılmış hareket, düğme boyutu, solak düzen. `prefers-reduced-motion` varsayılanı belirlesin.
- Durumlar yalnızca renkle değil, simge ve şekille de ayrılsın.

## 11. Performans

- Orta seviye telefonda 60 FPS hedefle, en kötü anda 45'in altına inme.
- Piksel oranını 2 ile sınırla. Kare süresi 20 ms'yi sürekli aşarsa önce parçacıkları, sonra ışıkları, sonra çözünürlüğü otomatik düşür.
- Parçacık, mermi, hasar sayısı ve düşmanlar için nesne havuzu kullan. En fazla 400 parçacık. Kare döngüsünde gereksiz nesne üretme.
- Çarpışma için basit bir uzamsal ızgara kur.
- Sıkıştırılmış JavaScript 300 KB'ı geçmesin.

## 12. Yapım sırası

1. **İskelet:** Proje, sabit adımlı döngü, dokunmatik ve klavye girdisi, kamera, bir arena.
2. **Vuruş hissi:** Kılıç, atılma, kusursuz kaçış, iki düşman, Bölüm 4'teki bütün geri bildirimler, temel sesler. Bu aşama iyi hissettirmeden ilerleme.
3. **Haz motoru:** Olay tabanlı etki sistemi, 5 tanrının 20 yuva lütfu ve 15 pasifi, kart sahnesi, güç tadımı, bedendeki izler.
4. **Tam koşu:** 18 oda, kapılar, bütün düşmanlar, 3 patron, ölüm, zafer, koşu kaydı.
5. **Derinlik:** 10 Destan, Suret, tılsımlar, diğer iki silah, pazarlıklar, Gölgen.
6. **Kalıcılık ve müzik:** Kamp, fidan, kodeks, diyaloglar, katmanlı müzik, Çile.
7. **Cila:** Performans, ayarlar, geçişler, küçük ekran düzeni, denge.

Kapsam yetişmezse sondan kes: önce Çile, sonra kodeks. Bölüm 4, Bölüm 5 ve Bölüm 6.1 kesilemez.

## 13. Doğrulama

**Otomatik testler (Vitest):**

- Her lütuf, Destan, tılsım ve pazarlık her silahla uygulanıyor ve hata vermiyor.
- Etki zinciri en kalabalık build'de bile sonlanıyor; hasar hiçbir zaman `NaN` veya sonsuz olmuyor.
- Kart üreteci geçersiz veya yinelenen kart sunmuyor; garanti kuralları çalışıyor.
- Aynı tohum aynı sonucu veriyor.
- Kayıt yazılıp okunuyor; bozuk veya eski kayıt oyunu çökertmiyor.
- **Bot testi:** Basit bir bot 20 farklı tohumla ölümsüz modda koşuyu baştan sona bitiriyor. Hiçbir oda kilitlenmiyor.

**Tarayıcı kontrolü:** Mümkünse Playwright ile 390 × 844, 360 × 640 ve 844 × 390 boyutlarında oyunu aç; dokunarak bir oda oyna; savaş, kart, patron ve kamp ekranlarının görüntüsünü al. **Görüntülere gerçekten bak** ve gördüğün sorunları düzelt: taşan yazı, düğme altında kalan oyuncu, okunmayan tehlike işareti, boş veya amatör görünen alan. Konsolda hata kalmasın.

**Geliştirici modu:** `?debug=1` ile FPS, oda atlama, lütuf verme, ölümsüzlük ve patrona gitme paneli açılsın. Normal oyunda görünmesin.

## 14. Bitti sayılması için

- [ ] `npm install && npm run build && npm test` hatasız çalışıyor.
- [ ] Ana ekrandan zafere ve ölümden yeni koşuya kesintisiz gidiliyor.
- [ ] Oyuncu ilk gücünü ilk 45 saniyede alıyor ve hemen deniyor.
- [ ] 35 lütuf, 10 Destan, 12 tılsım ve 6 pazarlık gerçekten farklı davranıyor.
- [ ] İki farklı build ekranda da kulakta da ayırt ediliyor.
- [ ] Ölümden sonra eski build düşman olarak geri geliyor.
- [ ] Sekme kapanıp açılınca koşu bulunduğu odadan sürüyor.
- [ ] Projede `TODO`, sahte düğme veya harici varlık yok.
- [ ] `README.md` kurulumu, aynı Wi-Fi'daki telefondan açmayı (`npm run dev -- --host`) ve yayınlamayı anlatıyor.

Bitince kısa bir rapor yaz: ne çalışıyor, neyi gerçekten test ettin, neyi test edemedin, neyi kestin. Gerçek telefonda denemediysen bunu açıkça söyle.

Şimdi 1. aşamadan başla ve 7. aşamanın sonuna kadar durma.