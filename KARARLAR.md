# Kararlar

Tasarım belgesinin açık bıraktığı ya da uygulamada değişmesi gereken yerlerde alınan kararlar.

## Teknik
- Çalışma ortamı Node 18 olduğu için Vite 6, Vitest 3 ve TypeScript 5 kullanıldı. Oyunun kendisinde çalışma zamanı bağımlılığı yok.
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
- Tecelli göstergesi güç tadımında bedavaya dolar, tadım bitince eski değerine döner.
- “Kusursuz!” yazısı ekranın ortasında değil, oyuncunun üstünde çıkar; tehlike işaretlerini örtmez.

## Kalabalık, hız ve karanlık (24 Aralık 2026)
Tasarım belgesindeki sayıların yerine, istek üzerine bunlar geçerli.
- Oda başına düşman 6–18 yerine 22–64. Dalgalar üst üste biner; sahnede en çok 34 kadar düşman olur.
- Aynı anda saldırabilen düşman 3 yerine 4’ten başlar, 7’ye çıkar. En az 0,45 saniyelik uyarı kuralı aynen durur.
- Düşman canları düştü, hızları arttı: tek tek zayıf, birlikte tehlikeliler.
- İki yeni yaratık: beşer beşer çıkan Çor ve devrilince içinden iki Çor çıkan Hortlak. Patronların yanına da aralıklarla Çor çıkar; Gölge düellosu bire bir kalır.
- Kıyım serisi: ara vermeden öldürdükçe saldırı en çok %16, yürüyüş %10 hızlanır; 2,4 saniye öldürmezsen söner.
- Can damlası: ölenlerin %7,5’i 4 can bırakır, Ustalar her zaman 9 can. Kalabalığın artan hasarını dengeler.
- Yürüyüş %15, saldırı %20 hızlandı; atılma daha uzun ve çabuk doluyor. Vuruş duraksaması kısaldı, kalabalıkta oyunu ağırlaştırmasın diye.
- Karanlık, küçük bir ışık haritasıyla yapılır: oyuncu, mangal, tehlike alanı, mermi ve efektler karanlığı deler. Tehlikeler ve düşman gözleri her zaman görünür.
- Kan, kül ve kemik izleri tek tuvale basılır; oda bitene kadar kalır.
- Hava karanlık fantezi türünden, ama yaratıklar, adlar ve çizimler özgün; başka bir oyunun varlığı kullanılmadı.

## Dördüncü silah: Yedigen (24 Aralık 2026)
Tasarım belgesinde üç silah var; uzaktan vuran kam asası istek üzerine eklendi. Adı, Türk halk göğünde Büyük Ayı’nın yedi yıldızından gelir.
- Kombo mermiyle vurur: tek yıldız 11, çift yıldız 2 × 7, patlayan kuyruklu yıldız 21. Menzil 330–350; ekranın dışındakine nişan almaz.
- Değen atışlar yere yıldız bırakır: en çok 7, ömrü 8 saniye. Özel saldırı “Takımyıldız” onları düşüş sırasıyla bağlar, çizgideki herkesi bir kez yakar. Yedi yıldız doluysa ortada 40 hasarlık ek patlama olur. Yerde üçten az yıldız varsa eksikler hedefin çevresinde açılır; özel saldırı hiç boşa gitmez.
- Uzakta durmanın bedeli: alınan hasar %25 fazla, saldırırken yürüyüş kılıçtakinden biraz yavaş.
- Özel saldırı lütufları (yangın, mızrak, girdap, hortum) oyuncunun değil, takımyıldızın ortasında çalışır.
- Baştan açık. Fidana düğüm eklenseydi, fidanını tamamlamış kayıtlarda ağaç yeniden eksik görünürdü.
- Gölge asa taşıyorsa uzak durur, yıldız atar ve çevrene beş köşeli bir yıldız çizer; kolların arası güvenlidir.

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
