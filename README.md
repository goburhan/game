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

## Oynanış

| | Dokunmatik | Klavye |
|---|---|---|
| Yürü | Sol yarıya dokun, sürükle | WASD ya da oklar |
| Saldırı | Büyük silah düğmesini basılı tut | J |
| Özel | Dönen ok düğmesi | K |
| Atılma | Çift ok düğmesi | Boşluk |
| Tecelli | Davul düğmesi, dolunca | L |
| Duraklat | Sağ üst | Esc |

Kırmızı alan parladığı anda atılırsan **kusursuz kaçış** olur: zaman yavaşlar, sıradaki vuruşun iki kat işler. İki tanrıdan ikişer lütuf toplamak bir **Destan** uyandırır.

### Silahlar

| Silah | Tarzı |
|---|---|
| Kılıç “Ay Yarığı” | Dengeli, geniş yaylar |
| Çift hançer “Kuzgunlar” | Çok hızlı, etkileri çabuk yığar |
| Gürz “Dağ Kalbi” | Ağır ve yavaş, alan hasarı |
| Kam asası “Yedigen” | Uzaktan yıldız atar, özel saldırı yıldızları bağlar; darbeyi daha ağır alır |

## Yayınlamak

```bash
npm run build
```

Çıkan `dist/` klasörü düz bir web sitesidir ve sunucu kodu istemez. Netlify Drop, Cloudflare Pages, GitHub Pages ya da herhangi bir web sunucusuna yükle; göreli yollar kullanıldığı için alt klasörde de çalışır. Yayına çıkmadan bakmak için `npm run preview`.

## Geliştirme

| Komut | Ne yapar |
|---|---|
| `npm test` | Oyun kuralları, kayıt ve 20 tohumluk bot testi |
| `npm run build && npm run test:browser` | Kurulu Chrome’da üç ekran boyutunda dokunarak oynar |
| `npm run balance` | Botla koşu oynatıp süre ve güç ölçer |
| `node scripts/perf.mjs 4` | İşlemciyi 4 kat yavaşlatıp kare hızını ölçer |
| `node scripts/full-run.mjs` | Tarayıcıda baştan zafere koşu oynatır |

Adrese `?debug=1` eklenince FPS, oda atlama, lütuf verme, ölümsüzlük ve patrona gitme paneli açılır.

- `src/sim`: oyun kuralları, tarayıcıdan bağımsız
- `src/data`: silahlar, lütuflar, düşmanlar, metinler ve ayar sayıları (`tuning.ts`)
- `src/render`, `src/audio`, `src/ui`, `src/input`: çizim, ses, ekranlar, girdi
- `src/save`: kayıt

Alınan tasarım kararları `KARARLAR.md`, aşamaların durumu `ILERLEME.md` dosyasında.
