# Kararlar

Tasarım belgesinin açık bıraktığı ya da uygulamada değişmesi gereken yerlerde alınan kararlar.

## Teknik
- Çalışma ortamı Node 18 olduğu için Vite 6, Vitest 3 ve TypeScript 5 kullanıldı. Oyunun kendisinde çalışma zamanı bağımlılığı yok.
- `src/sim` tarayıcıyı hiç bilmez: tohumlu rastgelelik ve sabit 60 Hz adımla çalışır. Botlar, testler ve kart önizlemeleri aynı motoru kullanır.
- İki rastgele akış var: biri ödüller ve odalar, öteki savaş için. Böylece savaşın gidişi kart çekilişini değiştirmez.
- Playwright kendi tarayıcısını indirmez, bilgisayarda kurulu Chrome’u kullanır.
- PNG simgeler, projedeki kendi SVG çizimimizden `npm run icons` ile üretilir.

## Savaş ve denge
- Patron canları tablo değerinin 3,2 / 3,4 / 3,2 katı. Tablo değerleriyle bot patronları 5–20 saniyede deviriyordu; hedef 50–90 saniyeydi.
- Patron vuruşları 15 / 18 / 21 hasar verir ve odaya göre ölçeklenmez. Gölge’nin hasarı ölçeklenir.
- Tepegöz’ün gözü açıkken yalnızca önden gelen vuruş iki kat sayılır.
- Kalıcı ruh kuşları 26 saniye yaşar, yeni kuş doğdukça süre yenilenir.
- Yanıktan sıçrayan ikinci derinlikteki yanık yeniden patlamaz (sonsuz zincir önlemi).
- Tecelli göstergesi güç tadımında bedavaya dolar, tadım bitince eski değerine döner.
- “Kusursuz!” yazısı ekranın ortasında değil, oyuncunun üstünde çıkar; tehlike işaretlerini örtmez.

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
