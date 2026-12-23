// public/icon.svg dosyasından PNG simgeleri üretir (yüklü Chrome ile).
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const b = await chromium.launch({ channel: 'chrome' }); const svg = readFileSync('public/icon.svg', 'utf8');
for (const s of [192, 512]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); await p.screenshot({ path: `public/icon-${s}.png` }); await p.close(); }
await b.close();
