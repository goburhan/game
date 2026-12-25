# Kararlar

Tasarım belgesinin açık bıraktığı ya da uygulamada değişmesi gereken yerlerde alınan kararlar.

## Teknik
- Çalışma ortamı Node 18 olduğu için Vite 6, Vitest 3 ve TypeScript 5 kullanıldı. Sayfada çalışan oyunun bağımlılığı yok; yalnızca oda sunucusu `ws` paketini kullanır.
- `src/sim` tarayıcıyı hiç bilmez: tohumlu rastgelelik ve sabit 60 Hz adımla çalışır. Botlar, testler ve kart önizlemeleri aynı motoru kullanır.
- İki rastgele akış var: biri ödüller ve odalar, öteki savaş için. Böylece savaşın gidişi kart çekilişini değiştirmez.
- Playwright kendi tarayıcısını indirmez, bilgisayarda kurulu Chrome’u kullanır.
- PNG simgeler, projedeki kendi SVG çizimimizden `npm run icons` ile üretilir.

## Savaş ve denge
- Patron canları tablo değerinin 4,2 / 3,7 / 4,1 katı. Tablo değerleriyle bot patronları 5–20 saniyede deviriyordu; hedef 50–90 saniyeydi.
- Patron vuruşları 15 / 16 / 20 hasar verir ve odaya göre ölçeklenmez. Gölge’nin hasarı ölçeklenir.
- Tepegöz’ün gözü açıkken yalnızca önden gelen vuruş iki kat sayılır.
- Kalıcı ruh kuşları 26 saniye yaşar, yeni kuş doğdukça süre yenilenir.
- Yanıktan sıçrayan ikinci derinlikteki yanık yeniden patlamaz (sonsuz zincir önlemi).
- Kart seçince gelen 4 saniyelik güç tadımı (gölge kuklalar) istek üzerine kaldırıldı (25 Aralık 2026). Tasarım belgesindeki madde artık geçerli değil: seçimden hemen sonra sıradaki kart ya da kapılar gelir. Kartların içindeki canlı önizleme duruyor.
- “Kusursuz!” yazısı ekranın ortasında değil, oyuncunun üstünde çıkar; tehlike işaretlerini örtmez.

## Kalabalık, hız ve karanlık (24 Aralık 2026)
Tasarım belgesindeki sayıların yerine, istek üzerine bunlar geçerli.
- Oda başına düşman 6–18 yerine 22–64. Dalgalar üst üste biner; sahnede en çok 34 kadar düşman olur.
- Aynı anda saldırabilen düşman 3 yerine 4’ten başlar, 7’ye çıkar. En az 0,45 saniyelik uyarı kuralı aynen durur.
- Düşman canları düştü, hızları arttı: tek tek zayıf, birlikte tehlikeliler.
- İki yeni yaratık: beşer beşer çıkan Çor ve devrilince içinden iki Çor çıkan Hortlak. Patronların yanına da aralıklarla Çor çıkar; Gölge düellosu bire bir kalır.
- Kıyım serisi: ara vermeden öldürdükçe saldırı en çok %16, yürüyüş %10 hızlanır; 2,4 saniye öldürmezsen söner.
- Öldürülen düşmanlar can bırakmaz (can damlası istek üzerine kaldırıldı). Can yalnızca “can yenile” kapısından (30), azami can kapısından (25) ve pınardan (25) gelir. Bölge geçişindeki ve pazarlığı reddedince gelen iyileşme de kaldırıldı; Öz Su artık pınarı güçlendirir. Oyuncunun kartla seçtiği iyileşmeler durur: Büyük Sürü, Can Suyu ve “Kalbin” pazarlığı.
- Yürüyüş %15, saldırı %20 hızlandı; atılma daha uzun ve çabuk doluyor. Vuruş duraksaması kısaldı, kalabalıkta oyunu ağırlaştırmasın diye.
- Karanlık, küçük bir ışık haritasıyla yapılır: oyuncu, mangal, tehlike alanı, mermi ve efektler karanlığı deler. Tehlikeler ve düşman gözleri her zaman görünür.
- Kan, kül ve kemik izleri tek tuvale basılır; oda bitene kadar kalır.
- Hava karanlık fantezi türünden, ama yaratıklar, adlar ve çizimler özgün; başka bir oyunun varlığı kullanılmadı.

## Dördüncü silah: Yedigen (24 Aralık 2026)
Tasarım belgesinde üç silah var; uzaktan vuran kam asası istek üzerine eklendi. Adı, Türk halk göğünde Büyük Ayı’nın yedi yıldızından gelir.
- Kombo mermiyle vurur: tek yıldız 11, çift yıldız 2 × 7, patlayan kuyruklu yıldız 21. Menzil 330–350; ekranın dışındakine nişan almaz.
- Değen atışlar yere yıldız bırakır: en çok 7, ömrü 8 saniye. Özel saldırı “Takımyıldız” onları düşüş sırasıyla bağlar, çizgideki herkesi bir kez yakar. Yedi yıldız doluysa ortada 40 hasarlık ek patlama olur. Yerde üçten az yıldız varsa eksikler hedefin çevresinde açılır; özel saldırı hiç boşa gitmez.
- (25 Aralık’ta geniş odalara göre yeniden ayarlandı: vuruşlar 9, 2 × 6 ve 16; menzil 300–310.)
- Uzakta durmanın bedeli: alınan hasar %40 fazla (önce %25’ti), saldırırken yürüyüş kılıçtakinden yavaş.
- Özel saldırı lütufları (yangın, mızrak, girdap, hortum) oyuncunun değil, takımyıldızın ortasında çalışır.
- Baştan açık. Fidana düğüm eklenseydi, fidanını tamamlamış kayıtlarda ağaç yeniden eksik görünürdü.
- Gölge asa taşıyorsa uzak durur, yıldız atar ve çevrene beş köşeli bir yıldız çizer; kolların arası güvenlidir.

## Birlikte oyun, geniş odalar, daha çok ışık (25 Aralık 2026)
- Sunucu oyunu oynatmaz, yalnızca tuşları sıraya koyup dağıtır. Her cihaz aynı tohumla aynı dünyayı kendi hesaplar. Böylece 70 düşmanlık oda bile az veri ister ve bütün oyun kuralları tek yerde kalır.
- Tarayıcıların sinüs ve kosinüsü son basamakta ayrılabildiği için motor kendi matematiğini kullanır (`src/sim/dmath.ts`).
- Oda aralarında dünya kayıttan yeniden kurulur. Kopan oyuncu buradan döner; bir cihaz ayrı düşerse aynı yolla onarılır.
- Hiçbir şey ortak oyuna özel bir motor değil: tek kişilik koşu da tek koltuklu aynı dünya. Birlikte oynanan koşu tek kişilik kaydı bozmaz.
- Kod dört harf; birbirine karışan harfler (I, İ, O, Ö gibi) kullanılmaz. Çok sayıda yanlış kod deneyen bağlantı kapatılır.
- Kişi başına düşman sayısı %70, canı %40, hasarı %8 artar; aynı anda saldırabilen düşman 1, sahnedeki sınır 11, Usta 1 artar. Patron canı kişi başına %95 artar, vuruşu artmaz. (Oyun genel olarak zorlaşınca kişi başı artışlar kısıldı.)
- Düşen oyuncu elenmez: arkadaşı yanında durarak kaldırır, oda bitince de kalkar. Beklemek uzun sürmesin diye.
- Lütuf seçimi 30, kapı seçimi 5 saniyeyle sınırlı; biri dalarsa ötekiler takılmaz.
- Odalar en ve boyca 1,9 kat, patron odaları 1,4 kat büyüdü. Savaş yokken yürüyüş 1,4 kat hızlı, kapılar oyuncuların yakınında açılır; geniş odada boş yol yürünmesin diye.
- Geniş odada kamera oyuncuyu izler; ekran dışındaki düşman ve arkadaşlar kenarda okla gösterilir.
- Karanlık katmanı %80–86’dan %36’ya indi, oyuncunun ışığı büyüdü, duvar boylarına meşale kondu. Zemin renkleri de açıldı.

## Daha sert koşu ve can kapısı (25 Aralık 2026)
- Kalabalık oyuncuyu iterek kendi vuruşlarının önünden kaçırıyordu; duran oyuncuya bile saldırıların %95’i değmiyordu. Artık oyuncu değil, düşman itilir.
- Taban can 100 yerine 70. Eksiği koşu içinde can kapılarından kapatılır: bölgesine göre +15, +20 ya da +25 azami can ve 25 can iyileşme. Kapı sık çıkar, her bölgenin üçüncü odasından önce kesindir.
- Her odada düşman hasarı %11, canı %18, saldırı sıklığı %5, yürüyüşü %1,2 artar. Son odada düşman ilk odadakinin yaklaşık 2,8 katı vurur (önce 1,7).
- Aynı anda saldırabilen düşman 5’ten başlar, 10’a çıkar. En az 0,45 saniyelik uyarı kuralı durur.
- Tek vuruş azami canın %55’inden çoğunu götürmez; tam canla kimse tek darbede ölmez.
- Yelbeğen 1,35, Erlik 1,7 kat sert vurur. Tepegöz aynı kaldı, çünkü can azaldığı için zaten zorlaştı.
- Gürz darbeyi %20 hafif alır: yavaş silah sık vuran kalabalıkta geride kalıyordu.
- “Kalbin” pazarlığı azami canı 60’a değil, yarıya indirir.
- Kapıların altında ne verdikleri yazar.

## Dördüncü bölge ve Kenevir Baba (25 Aralık 2026)
- Sıra: Tepegöz, Yelbeğen, Erlik Han, Kenevir Baba. Kenevir Baba önce ikinci sıradaydı; istek üzerine bölgesiyle birlikte sona alındı ve son patron oldu.
- Hikâye: Güneş’i yine Erlik çaldı, ama Kenevir Baba’ya verdi. Erlik düşerken bunu söyler.
- Pazarlıkların bedeli Erlik’le savaşırken ödenir. Erlik’ten sonraki odalarda pazarlık kapısı çıkmaz, yoksa bedelsiz güç olurdu.
- Yeni patronun kendi bölgesi var: Dumanlı Bağ. Koşu 18 yerine 24 oda.
- Kenevir Baba’nın saldırıları: kırmızı Tuborg şişesi (düştüğü yerde köpük bırakır), yere serilen dev yaprak (aşağıda), duman üfleme, yaprak yelpazesi. İkinci evrede şişeler cam saçar ve duvardan duvara seken sarhoş fırıldak başlar. Çilede bir kasa şişe yağar.
- Yaprak serme sonradan zorlaştırıldı, çünkü bir aralıkta durmak yetiyordu. Artık önce parmaklar, yarım saniye sonra araları vurur; son yaprak yerde kalıp döner ve üstüne bir şişe gelir. İkinci evrede bir vuruş daha var, dönüş daha hızlı ve uzun. Yaprak sapı ve uzayan parmaklar patronun arkasını ve uzağını da kapatır. Dönüş yönünü oklar önceden gösterir. Çok isabet ettiği için vuruş başına hasarı düştü (1,1 yerine 0,75, dönerken 0,6 kat).
- Bu dövüşte kamera biraz yukarı kayar; can çubuğu gözlerini örtmesin diye.
- Can kapıları bölgesine göre +15, +20, +20, +25 verir. Düşman sayısı yine 22’den 64’e çıkar, artış 24 odaya yayıldı. Oda başına zorluk artışı aynı kaldı; son oda ilk odanın yaklaşık 3,4 katı vurur.
- Patronlar yeni yerlerine göre ayarlandı: hasar çarpanı Yelbeğen 0,95, Erlik 1,3, Kenevir Baba 1,15; can çarpanı 3,2, 3,9 ve 4,1. Kenevir Baba’nın tablo canı 1700’den 4000’e çıktı. Çarpanı düşük görünse de en zor patron odur, çünkü saldırıları daha sık isabet eder.
- Tılsım güvencesi ilk iki bölgede kaldı: silah başına dört tılsım var, üçüncü güvencede seçenek azalırdı.
- Yeni düşman türü eklenmedi. Dumanlı Bağ son bölge olduğu için Yarık ve Balbal da oraya katıldı.
- Tuborg, gerçek bir marka. Oyun herkese açık yayımlanacaksa etiketi değiştirmek gerekebilir.

## Koşu
- İlk teklif yalnızca saldırı, özel ya da atılma lütfu verir. İlk güç hemen elde hissedilsin diye.
- Oda ödülü önce bir ışık küresi olarak oyuncuya uçar, ardından kartlar açılır.
- Pınar, patrondan önce gelen ayrı ve küçük bir odadır; oda sayısına katılmaz.
- Silah tılsımı 2. odadan başlayarak kapı ödülü olabilir. 5. odaya kadar alınmadıysa ikramiye olarak verilir.
- Destan teklifi tam ekran tek karttır. “Şimdi değil” denirse normal kartlar gelir.
- Pazarlık tek kart olarak sunulur; reddetmek 25 can verir.
- Bir tanrının vereceği üç kart kalmadıysa eksikler koşudaki öteki tanrılardan tamamlanır.
- Tanrı sayısı, o tanrının lütuf seviyelerinin toplamıdır. Destan ve Suret eşikleri buna bakar.
- Gölge’den alınan miras o koşuya hemen eklenir.
- Gölge odasında ortadaki engeller kalkar; karşılaşma net görünsün diye.
- Koşuyu bırakmak gölge bırakmaz, yalnızca ölmek bırakır. Zafer eski gölgeyi siler.
- Koşu oda başında kaydedilir. Sekme kapanırsa bulunulan oda baştan başlar.

## Kalıcı ilerleme ve arayüz
- Çile 1–4 birer değişiklik getirir, Çile 5 hepsini birleştirir. Her zafer bir sonrakini açar.
- Ak Ana’nın bütün satırları duyulduysa eskilere dönülür, ama aynı satır art arda gelmez.
- Kaydın sürümü uymuyorsa ya da kayıt bozuksa oyun sıfırdan ama hatasız açılır.
- Yatay ekranda kamp sahnesi sola, menü sağa alınır. Kısa dik ekranda sahne menünün üstünde kalacak kadar küçülür.
- Sesler ilk dokunuşta açılır; tarayıcılar daha erkenine izin vermez.
