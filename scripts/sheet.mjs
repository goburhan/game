// Ekran görüntülerini tek tabakada birleştirir. Kullanım: node scripts/sheet.mjs çıktı.png sütun yükseklik resim...
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const [out, cols, h, ...files] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 2400, height: 1200 } });
await p.setContent(`<body style="margin:0;background:#f0f"><div id=g style="display:inline-grid;gap:8px;grid-template-columns:repeat(${cols},auto)">${files.map((f) => `<img style="height:${h}px" src="data:image/png;base64,${readFileSync(f, 'base64')}">`).join('')}</div>`);
await p.locator('#g').screenshot({ path: out });
await b.close();
