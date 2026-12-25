# İlerleme

Son güncelleme: 25 Aralık 2026. Yedi aşamanın tamamı bitti. Ardından Tepegöz yeniden çizildi; oyun daha kalabalık, hızlı ve karanlık hâle getirildi. Uzaktan vuran dördüncü silah, kam asası Yedigen eklendi. Son olarak oda koduyla 2–4 kişilik birlikte oyun, çok daha geniş odalar ve daha aydınlık bir harita geldi. Ardından koşu oda oda sertleştirildi ve can kapısı eklendi. En son yeni bir bölge ve son patron geldi: Dumanlı Bağ ve Kenevir Baba.

| Aşama | Durum | İçerik |
|---|---|---|
| 1. İskelet | Bitti | Sabit adımlı döngü, dokunmatik ve klavye, kamera, arena |
| 2. Vuruş hissi | Bitti | Dört silahın kombosu, atılma, kusursuz kaçış, vuruş duraksaması, sarsıntı, sayılar, sesler |
| 3. Haz motoru | Bitti | Olay kancalı etki sistemi, 5 tanrı, 35 lütuf, canlı önizlemeli kartlar, bedendeki izler |
| 4. Tam koşu | Bitti | 24 oda, kapılar, pınarlar, 10 düşman, 4 patron, ölüm, zafer, koşu kaydı |
| 5. Derinlik | Bitti | 10 Destan, Suret, 16 tılsım, 6 pazarlık, Gölge ve miras |
| 6. Kalıcılık ve müzik | Bitti | Kamp, büyüyen fidan, kodeks, Ak Ana’nın 50’den fazla satırı, katmanlı müzik, Çile 1–5 |
| 7. Cila | Bitti | Otomatik kalite, ayarlar, solak düzen, küçük ve yatay ekranlar, denge |

## Yapılan denemeler

- **Birlikte oyun:** üç Chrome penceresi aynı odada, 24 denetim: kod ve bağlantıyla giriş, 18 ortak anda aynı dünya, kopup dönme, kartlar, kapılar, ayrılma, bitiş, odaya dönüş. Ayrıca 15, 60 ve 140 ms gecikmeli üç sanal cihazla baştan sona koşular; hiç ayrılma olmadı. Gecikmeler benzetimdi, gerçek internet denenmedi.
- **Birlikte denge (bot, 12 tohum):** 2 kişi 4, 3 kişi 3, 4 kişi 4 zafer; tek başına silaha göre 2–5. Sahnede en çok 40, 56 ve 71 düşman (tek kişide 24).
- **Sertleşen koşu (bot, silah başına 20 tohum):** isabet 0,9 ile 80 koşuda 15, 0,7 ile 6 zafer; birlikte (12’şer koşu, 0,7) 2 kişi 0, 3 kişi 1, 4 kişi 1. Hiç kıpırdamayan oyuncu en geç 12 saniyede düşüyor (önce 120 saniyeyi bulabiliyordu). Yukarıdaki ve aşağıdaki eski zafer sayıları bu değişiklikten önceye ait.
- **Dört bölgeli koşu (bot, silah başına 20 tohum, isabet 0,9):** 80 koşuda 20 zafer (kılıç 2, hançer 6, gürz 5, asa 7). Düşüşlerin 21’i Tepegöz’de, 19’u Kenevir Baba’da. Kenevir Baba dövüşü ortanca 28–50 saniye. Kazanılan koşu ortalama 8–9,5 dakika, kart ekranları hariç. İlk ölçümde Kenevir Baba 37 koşuyu bitiriyordu, yumuşatıldı. Yaprak serme zorlaştırıldıktan sonra (silah başına 30 tohum) 120 koşuda 23 zafer; Kenevir Baba’da düşüş aynı tohumlarda 34’ten 43’e çıktı. (Bu sayılar Kenevir Baba ikinci sıradayken.)
- **Kenevir Baba son patronken (bot, silah başına 30 tohum, isabet 0,9):** 120 koşuda 20 zafer (kılıç 2, hançer 4, gürz 4, asa 10). Düşüşler: Tepegöz 34, Yelbeğen 23, Erlik 19, Kenevir Baba 5. Aynı güçteki oyuncuyla Erlik 160 dövüşün 54’ünde, Kenevir Baba 14’ünde yenildi. Birlikte oyunda bu denge ölçülmedi. Can damlası ve bölge geçişindeki iyileşme kalkınca aynı 120 koşuda zafer 20’den 13’e indi (kılıç 2, hançer 2, gürz 3, asa 6).
- **Vitest, 319 test:** patron sırası ve Kenevir Baba’nın saldırıları; can kapısı ve zorluk artışı; oda sunucusu, kodlar, birlikte koşu ve onarım; her güç her silahla ve güçsüz savaşla karşılaştırmalı; en kalabalık yapıda zincirin sonlanması; 600 koşuluk kart çekilişi; kayıt bozma; tekrarlanabilirlik; 0,45 saniyelik uyarı ve saldıran sınırı; kalabalık, Hortlak, kıyım serisi, canın nereden geldiği ve patron sürüsü; asanın menzili, yıldızları, takımyıldızı ve mermi söndürmesi; Gölge ve miras; 20 tohumla baştan sona bot koşusu.
- **Tarayıcı, 78 denetim:** kurulu Chrome’da 390×844, 360×640 ve 844×390 boyutlarında gerçek dokunma olaylarıyla; ayrıca klavyeyle. Üç parmak birlikte, bir oda ve kart seçimi, kapıdan geçiş, sekme yenileme, ölüm ve tek dokunuşla yeniden başlama, yazı boyu ve taşma, konsol hataları.
- **Geniş odalarla başarım (25 Aralık):** 390×844, 17. oda, işlemci 4 kat yavaşken kılıçla 73 FPS (23 düşman); dört kişi ve 67 düşmanla 49 FPS, otomatik kalite en düşükte, karelerin %95’i 42 ms içinde.
- **Önceki başarım (24 Aralık, dar odalar):** 390×844, 2 kat piksel, 17. oda, 23 düşman. İşlemci 4 kat yavaşlatılmışken 59 FPS, karelerin %99’u 17 ms içinde; 25 düşman biriktiğinde de 60 FPS. İşlemci 6 kat yavaşken 43 FPS; otomatik kalite en düşüğe iniyor. Asayla aynı odada, 4 kat yavaşlatmada 59,6 FPS. Sıkıştırılmış JavaScript 109 KB.
- **Ses:** savaşta çıkış düzeyi ölçüldü, kırpılma yok. Aynı oda ve tempoda iki farklı yapının müzik tayfı 0,322, aynı yapının iki kaydı 0,011 ayrılıyor.
- **Yedigen (24 Aralık, eski odalar):** botla 12 tohum, isabet 0,7, ölümlü: asa 7, hançer 5, kılıç 4, gürz 3 zafer (geniş odalarda yeniden ayarlandı: asa 5, hançer 4, kılıç 2, gürz 2); ortalama koşu 397 saniye, öbürlerinde 418–424. Chrome’da üç patron ve dört tılsımla konsol temiz; asalı koşu kayıttan sürüyor. Asayla gerçek zamanlı tam koşu yapılmadı.
- **Tam koşu:** gerçek zamanlı olarak Chrome’da 616 saniyede başlıktan zafere ulaştı (bot oynadı, ölümsüz modda, kartları betik seçti). Gölge, miras, tılsım ve Destan yolda görüldü. Konsola yalnızca Ayaz Sureti’nin çanlarından gelen frekans uyarısı düştü; sonradan düzeltildi, tam koşu yinelenmedi.

## Denemelerde bulunup düzeltilenler

- Kaybolan Albastı saldıran sayısına katılmıyordu; aynı anda dört düşman saldırabiliyordu.
- Yer değiştiren Yarık sırasını beklemiyordu; saldıran düşman sayısı sınırı bir aşabiliyordu.
- Ak Ana, bütün satırları bitince aynı satırı tekrarlıyordu.
- Ana ekrandaki KUT yazısı karanlıkta kayboluyordu; menülerin arkasından kamp sızıyordu.
- Kısa ekranda üç kart sığmıyor, kampta Yula düğmelerin altında kalıyordu.
- Yatay ekranda Ak Ana’nın sözü kesiliyor, bitiş ekranının düğmeleri taşıyordu.
- Patron tanıtımında can çubuğu patronun yüzünü örtüyordu; Gölge bir engelin arkasında doğabiliyordu.

## Bilinen sınırlar

- Çok zayıf telefonlarda (6 kat yavaşlatma benzetimi) son bölgenin kalabalığı 45 FPS hedefinin biraz altında kalıyor.
- Birlikte oyun yalnızca tek bilgisayardaki pencerelerle denendi. Gerçek telefonlar arasında, Wi-Fi’da ve internet üzerinden denenmedi.
- Dört kişilik son bölge zayıf telefonlarda 45 FPS’in altına inebilir.
- Gerçek telefonda denenmedi. Dokunmatik gecikme, titreşim, iOS Safari’nin ses ve tam ekran davranışı doğrulanmadı.
- Süre ve zorluk yalnızca botla ölçüldü. Dört bölgeyle koşu yaklaşık üçte bir uzadı; insanla ne kadar sürdüğü bilinmiyor.
- Patron savaşları botla 18–86 saniye. 50–90 saniyelik hedefi zayıf yapılar tutturuyor, güçlü yapılar daha erken bitiriyor.
- `npm audit`, yalnızca test aracı Vitest 3’ün zincirinde açık bildiriyor; sayfadaki oyunun bağımlılığı yok, oda sunucusu yalnızca `ws` kullanıyor. Vitest 4 daha yeni bir Node ister.
