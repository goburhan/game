import { defineConfig, type Plugin } from 'vite';
import { attachRooms } from './server/index.mjs';

/** Geliştirme ve önizleme sunucusu odaları da açar: `npm run dev -- --host` yeterlidir. */
const rooms = (): Plugin => ({
  name: 'kut-odalar',
  configureServer(s) { if (s.httpServer && !process.env.VITEST) attachRooms(s.httpServer); },
  configurePreviewServer(s) { attachRooms(s.httpServer); },
});

export default defineConfig({
  base: './',
  plugins: [rooms()],
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
