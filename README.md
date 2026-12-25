# KUT: Ulukayın’ın Külleri

Telefon tarayıcısında oynanan, Türk mitolojisinden esinlenen bir vur-kaç roguelite. Erlik Han Güneş’i çaldı, dünya ağacı yanıyor; Yula köklerden göğe tırmanıyor. Bütün çizimler ve sesler kodla üretilir, dışarıdan dosya kullanılmaz.

## Kurulum

Node.js 18 ya da üstü gerekir.

```bash
npm install
npm run dev
```

Terminalde yazan adresi (genellikle `http://localhost:5173`) tarayıcıda aç.

## Telefonda açmak

1. Telefonla bilgisayarı aynı Wi-Fi ağına bağla.
2. Bilgisayarda çalıştır: `npm run dev -- --host`
3. Terminaldeki **Network** adresini (örneğin `http://192.168.1.20:5173`) telefonun tarayıcısına yaz.

Sayfa açılmazsa Windows güvenlik duvarında Node.js’e özel ağ izni ver. Tarayıcı menüsündeki “Ana ekrana ekle” ile tam ekrana yakın oynanır. Ses ilk dokunuşta açılır; iPhone’da sessiz anahtarı oyunun sesini de kısabilir.

## Arkadaşlarla oynamak (2–4 kişi)

Odaları küçük bir Node sunucusu tutar. Bir kişi sunucuyu çalıştırır, herkes onun adresini açar.

### Aynı Wi-Fi’da

1. Bir bilgisayarda: `npm run play`
2. Terminalde yazan **Aynı Wi-Fi** adresini (örneğin `http://192.168.1.20:8080`) herkes kendi telefonunda ya da bilgisayarında açar.
3. Bir kişi **Arkadaşlarla oyna → Oda kur** der. Ötekiler dört harfli kodu yazar ya da oda sahibinin kopyalayıp gönderdiği bağlantıyı açar.
4. Oda sahibi koşuyu başlatır.

“Oda sunucusu çalışmıyor” yazısı çıkarsa oyun sunucusuz açılmıştır: dosyadan, düz bir web sitesinden ya da eski bir sekmeden. Terminaldeki adresi yeniden aç. `npm run dev` de odaları çalıştırır.

Bilgisayar açık, terminal çalışır kalmalı. Adres açılmıyorsa Windows güvenlik duvarında Node.js’e özel ağ izni ver. Oyun önceden derlendiyse `npm start` yeter. Kapı numarasını `PORT` ortam değişkeni belirler (varsayılan 8080).

### İnternetten

Arkadaşların başka evdeyse projeyi Node çalıştıran bir barındırma hizmetine koy:

- Derleme komutu: `npm install --include=dev && npm run build`
- Başlatma komutu: `npm start`
- Hizmet WebSocket’i desteklemeli ve tek kopya çalışmalı; odalar bellekte durur, sunucu yeniden başlarsa silinir.

Oyunu düz bir web sitesinde, odaları ayrı bir sunucuda tutmak istersen derlerken `VITE_KUT_SERVER=wss://sunucu-adresin/ws` ver.

### Birlikteyken değişenler

| | 1 kişi | 2 | 3 | 4 |
|---|---|---|---|---|
| Düşman sayısı | ×1 | ×1,7 | ×2,4 | ×3,1 |
| Düşman canı | ×1 | ×1,4 | ×1,8 | ×2,2 |
| Düşman hasarı | ×1 | ×1,08 | ×1,16 | ×1,24 |

Patronların canı her ek kişiyle neredeyse bir kat artar (4 kişide ×3,85), vuruşları aynı kalır.

- Düşen arkadaşını, yanında birkaç saniye durarak kaldırırsın. Oda temizlenince düşenler kendiliğinden kalkar. Herkes düşerse koşu biter.
- Herkes kendi lütfunu seçer. Kapıya yürüyen, o kapıya oy vermiş olur.
- Bağlantısı kopan, aynı koşuya geri dönebilir.
- Duraklatma düğmesi arkadaşlarla oynarken oyunu durdurmaz.

## Oynanış

Koşu dört bölge ve 24 odadır; her bölgenin sonunda bir patron bekler: Tepegöz, Yelbeğen, Erlik Han ve son patron Kenevir Baba.

| | Dokunmatik | Klavye |
|---|---|---|
| Yürü | Sol yarıya dokun, sürükle | WASD ya da oklar |
| Saldırı | Büyük silah düğmesini basılı tut | J |
| Özel | Dönen ok düğmesi | K |
| Atılma | Çift ok düğmesi | Boşluk |
| Tecelli | Davul düğmesi, dolunca | L |
| Duraklat | Sağ üst | Esc |

Kırmızı alan parladığı anda atılırsan **kusursuz kaçış** olur: zaman yavaşlar, sıradaki vuruşun iki kat işler. Kapıların altında ne kazanacağın yazar; kalp kapısı azami canını kalıcı artırır. İki tanrıdan ikişer lütuf toplamak bir **Destan** uyandırır.

### Silahlar

| Silah | Tarzı |
|---|---|
| Kılıç “Ay Yarığı” | Dengeli, geniş yaylar |
| Çift hançer “Kuzgunlar” | Çok hızlı, etkileri çabuk yığar |
| Gürz “Dağ Kalbi” | Ağır ve yavaş, alan hasarı; darbeyi daha hafif alır |
| Kam asası “Yedigen” | Uzaktan yıldız atar, özel saldırı yıldızları bağlar; darbeyi daha ağır alır |

## Yayınlamak

```bash
npm run build
```

Çıkan `dist/` klasörü düz bir web sitesidir ve tek kişilik oyun için sunucu kodu istemez (arkadaşlarla oynamak için yukarıdaki Node sunucusu gerekir). Netlify Drop, Cloudflare Pages, GitHub Pages ya da herhangi bir web sunucusuna yükle; göreli yollar kullanıldığı için alt klasörde de çalışır. Yayına çıkmadan bakmak için `npm run preview`.

## Geliştirme

| Komut | Ne yapar |
|---|---|
| `npm test` | Oyun kuralları, kayıt ve 20 tohumluk bot testi |
| `npm run build && npm run test:browser` | Kurulu Chrome’da üç ekran boyutunda dokunarak oynar |
| `npm run build && npm run test:coop` | Üç Chrome penceresini aynı odada oynatır: kod, bağlantı, kopup dönme, kapılar, bitiş |
| `npm run balance` | Botla koşu oynatıp süre ve güç ölçer |
| `node scripts/perf.mjs 4` | İşlemciyi 4 kat yavaşlatıp kare hızını ölçer; `4 23 kilic 4` dört kişilik odayı dener |
| `node scripts/full-run.mjs` | Tarayıcıda baştan zafere koşu oynatır |

Adrese `?debug=1` eklenince FPS, oda atlama, lütuf verme, ölümsüzlük ve patrona gitme paneli açılır.

- `src/sim`: oyun kuralları, tarayıcıdan bağımsız
- `src/data`: silahlar, lütuflar, düşmanlar, metinler ve ayar sayıları (`tuning.ts`)
- `src/render`, `src/audio`, `src/ui`, `src/input`: çizim, ses, ekranlar, girdi
- `src/save`: kayıt
- `src/net`, `server`: birlikte oyun, odalar ve sunucu

Alınan tasarım kararları `KARARLAR.md`, aşamaların durumu `ILERLEME.md` dosyasında.
