# İlerleme

Son güncelleme: 23 Aralık 2026. Yedi aşamanın tamamı bitti, kesilen bölüm yok.

| Aşama | Durum | İçerik |
|---|---|---|
| 1. İskelet | Bitti | Sabit adımlı döngü, dokunmatik ve klavye, kamera, arena |
| 2. Vuruş hissi | Bitti | Üç silahın kombosu, atılma, kusursuz kaçış, vuruş duraksaması, sarsıntı, sayılar, sesler |
| 3. Haz motoru | Bitti | Olay kancalı etki sistemi, 5 tanrı, 35 lütuf, canlı önizlemeli kartlar, güç tadımı, bedendeki izler |
| 4. Tam koşu | Bitti | 18 oda, kapılar, pınarlar, 8 düşman, 3 patron, ölüm, zafer, koşu kaydı |
| 5. Derinlik | Bitti | 10 Destan, Suret, 12 tılsım, 6 pazarlık, Gölge ve miras |
| 6. Kalıcılık ve müzik | Bitti | Kamp, büyüyen fidan, kodeks, Ak Ana’nın 50’den fazla satırı, katmanlı müzik, Çile 1–5 |
| 7. Cila | Bitti | Otomatik kalite, ayarlar, solak düzen, küçük ve yatay ekranlar, denge |

## Yapılan denemeler

- **Vitest, 216 test:** her güç her silahla ve güçsüz savaşla karşılaştırmalı; en kalabalık yapıda zincirin sonlanması; 600 koşuluk kart çekilişi; kayıt bozma; tekrarlanabilirlik; 0,45 saniyelik uyarı ve en çok 3 saldıran kuralı; Gölge ve miras; 20 tohumla baştan sona bot koşusu.
- **Tarayıcı, 78 denetim:** kurulu Chrome’da 390×844, 360×640 ve 844×390 boyutlarında gerçek dokunma olaylarıyla; ayrıca klavyeyle. Üç parmak birlikte, bir oda ve kart seçimi, kapıdan geçiş, sekme yenileme, ölüm ve tek dokunuşla yeniden başlama, yazı boyu ve taşma, konsol hataları.
- **Başarım:** 390×844, 2 kat piksel, 14 düşmanlı oda. İşlemci 4 kat yavaşlatılmışken 59,8 FPS, karelerin %99’u 17 ms içinde. Sıkıştırılmış JavaScript 98 KB.
- **Ses:** savaşta çıkış düzeyi ölçüldü, kırpılma yok. Aynı oda ve tempoda iki farklı yapının müzik tayfı 0,395, aynı yapının iki kaydı 0,006 ayrılıyor.
- **Tam koşu:** gerçek zamanlı olarak Chrome’da 543 saniyede başlıktan zafere ulaştı (bot oynadı, ölümsüz modda, kartları betik seçti). Gölge, miras, tılsım ve Destan yolda görüldü; konsol temiz kaldı.

## Denemelerde bulunup düzeltilenler

- Kaybolan Albastı saldıran sayısına katılmıyordu; aynı anda dört düşman saldırabiliyordu.
- Ak Ana, bütün satırları bitince aynı satırı tekrarlıyordu.
- Ana ekrandaki KUT yazısı karanlıkta kayboluyordu; menülerin arkasından kamp sızıyordu.
- Kısa ekranda üç kart sığmıyor, kampta Yula düğmelerin altında kalıyordu.
- Yatay ekranda Ak Ana’nın sözü kesiliyor, bitiş ekranının düğmeleri taşıyordu.
- Patron tanıtımında can çubuğu patronun yüzünü örtüyordu; Gölge bir engelin arkasında doğabiliyordu.

## Bilinen sınırlar

- Gerçek telefonda denenmedi. Dokunmatik gecikme, titreşim, iOS Safari’nin ses ve tam ekran davranışı doğrulanmadı.
- Süre ve zorluk yalnızca botla ölçüldü. Botun koşusu 312–499 saniye sürüyor (kart ekranları hariç); insanla 12–16 dakikalık hedefin tutup tutmadığı bilinmiyor.
- Patron savaşları botla 14–84 saniye. 50–90 saniyelik hedefi zayıf yapılar tutturuyor, güçlü yapılar daha erken bitiriyor.
- `npm audit`, yalnızca test aracı Vitest 3’ün zincirinde açık bildiriyor; oyunun kendisinde bağımlılık yok. Vitest 4 daha yeni bir Node ister.
