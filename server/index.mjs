/** Oyunu ve odaları tek adresten sunar. Çalıştırma: npm start   (kapı numarası: PORT, varsayılan 8080) */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Hub } from './rooms.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ico': 'image/x-icon' };
export const lanAddresses = () => Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address).sort((a, b) => Number(b.startsWith('192.168.')) - Number(a.startsWith('192.168.')));

/** Odaları var olan bir HTTP sunucusuna bağlar; geliştirme sunucusu da bunu kullanır. */
export function attachRooms(server, log = () => undefined, only = false) {
  // Bağlantı bu bilgisayarın kendi adıyla açıldıysa arkadaşların işine yarayacak adres yerel ağdakidir.
  const url = (origin) => { try { const u = new URL(origin); if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) { const ip = lanAddresses()[0]; if (!ip) return ''; u.hostname = ip; } return u.origin; } catch { return ''; } };
  const hub = new Hub({ log, url }), wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws') { if (only) socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const c = hub.connect({ send: (s) => { if (ws.readyState !== 1) return; if (ws.bufferedAmount > 4e6) ws.terminate(); else ws.send(s); }, close: () => ws.close() }, req.headers.origin ?? '');
      ws.on('message', (d, bin) => { if (!bin) hub.message(c, d.toString()); }); ws.on('close', () => hub.close(c)); ws.on('error', () => ws.terminate());
    });
  });
  const timer = setInterval(() => hub.tick(), 5); server.on('close', () => { clearInterval(timer); wss.close(); for (const ws of wss.clients) ws.terminate(); });
  return hub;
}

export function serve(port, root) {
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let path; try { path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    let file = normalize(join(root, path)); if (path.includes('\0') || (file !== root && !file.startsWith(root + sep))) { res.writeHead(403).end(); return; }
    if (path.endsWith('/')) file = join(root, 'index.html');
    if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Bulunamadı'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' });
    if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
  });
  attachRooms(server, (s) => console.log(new Date().toLocaleTimeString('tr'), s), true);
  return new Promise((ok, bad) => { server.on('error', bad); server.listen(port, '0.0.0.0', () => ok(server)); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist'), port = Number(process.env.PORT) || 8080;
  if (!existsSync(join(root, 'index.html'))) { console.error('Önce oyunu derle: npm run build'); process.exit(1); }
  try { await serve(port, normalize(root)); } catch (e) { console.error(e.code === 'EADDRINUSE' ? `${port} numaralı kapı dolu. Başka bir kapı dene: PORT=8090` : e); process.exit(1); }
  console.log(`KUT hazır.\n  Bu bilgisayar : http://localhost:${port}`); for (const ip of lanAddresses()) console.log(`  Aynı Wi-Fi    : http://${ip}:${port}`);
}
