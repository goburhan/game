import type { SeatCmd } from '../sim/world';
import type { Input, RunSave } from '../sim/types';
import { packInput, type Frame, type Profile, type RoomInfo, type RunMsg, type ServerMsg } from './protocol';

export interface NetEvents {
  room(r: RoomInfo): void; run(m: RunMsg): void; frame(f: Frame): void; over(won: boolean): void;
  /** Kullanıcıya gösterilecek hata; oda kapandıysa `closed` */ fail(text: string, closed: boolean): void;
  /** Bağlantı koptu ya da geri geldi. */ link(ok: boolean): void;
}
const ERR: Record<string, string> = {
  yok: 'Bu kodla açık bir oda yok.', dolu: 'Oda dolu. Bir odaya en çok 4 kişi girer.', yer: 'Sunucu dolu. Biraz sonra yeniden dene.',
  cok: 'Çok fazla yanlış kod denendi. Biraz bekle.', bitti: 'Oda kapanmış.', ag: 'Oda sunucusu çalışmıyor. Oyunu bilgisayarda “npm run play” ile aç, terminalde yazan adresten gir.', kayip: 'Bağlantı geri gelmedi.',
};
const KEY = 'kut.oda', PATIENCE = 90_000;
export function serverUrl(): string {
  const set = import.meta.env?.VITE_KUT_SERVER as string | undefined;
  return set || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

/** Oda sunucusuna bağlantı. Koparsa aynı koltuğa kendiliğinden geri döner. */
export class NetClient {
  room: RoomInfo | null = null; /** gidiş dönüş süresi, ms */ rtt = 0;
  private ws: WebSocket | null = null; private code = ''; private token = ''; private first: string | null = null; private lostAt = 0; private tries = 0;
  private seq = 0; private last = ''; private beat = 0; private heard = 0; private sentAt = 0;
  constructor(private on: NetEvents, private url: () => string = serverUrl) {
    try { const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { code: string; token: string } | null; if (s && typeof s.code === 'string' && typeof s.token === 'string') { this.code = s.code; this.token = s.token; } } catch { /* kapalı */ }
  }
  get inRoom(): boolean { return !!this.room; }
  /** Sayfa yenilenmeden önceki odaya dönülebilir mi? */
  get canReturn(): boolean { return !this.room && !!this.token; }
  get oldCode(): string { return this.code; }
  /** Oda bilgisi gelene ya da hata çıkana kadar sürer. */
  get busy(): boolean { return !!this.ws && !this.room; }
  create(p: Profile): void { this.forget(); this.open({ t: 'create', p }); }
  join(code: string, p: Profile): void { this.forget(); this.open({ t: 'join', code, p }); }
  back(): void { this.lostAt = performance.now(); this.open({ t: 'rejoin', code: this.code, token: this.token }); }
  set(p: Profile): void { this.send({ t: 'set', p }); }
  start(): void { this.send({ t: 'start' }); }
  away(on: boolean): void { this.send({ t: 'away', on }); }
  over(won: boolean): void { this.send({ t: 'over', won }); }
  snap(tick: number, hash: number, save: RunSave): void { this.send({ t: 'snap', tick, hash, save }); }
  command(c: SeatCmd): void { this.send(c === 'reroll' ? { t: 'c', k: 1 } : c === 'decline' ? { t: 'c', k: 2 } : { t: 'c', k: 0, a: c }); }
  /** Girdiyi yalnızca değiştiğinde yollar; sıra numarasını döner. */
  input(i: Input): number {
    const [x, y, b] = packInput(i), k = `${x},${y},${b & 3}`;
    if (k !== this.last || b > 3) { this.last = k; this.send({ t: 'i', i: [x, y, b, ++this.seq] }); }
    return this.seq;
  }
  leave(): void { this.send({ t: 'leave' }); this.forget(); this.shut(); }

  private forget(): void { this.code = this.token = ''; this.room = null; try { sessionStorage.removeItem(KEY); } catch { /* kapalı */ } }
  private send(m: unknown): void { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  private shut(): void { clearInterval(this.beat); const w = this.ws; this.ws = null; if (w) { w.onopen = w.onclose = w.onmessage = w.onerror = null; w.close(); } }
  private open(hello: unknown): void {
    this.shut(); this.first = JSON.stringify(hello); this.last = ''; let ws: WebSocket;
    try { ws = new WebSocket(this.url()); } catch { this.gone(); return; }
    this.ws = ws; this.heard = performance.now();
    ws.onopen = () => { ws.send(this.first!); this.heard = performance.now(); };
    ws.onmessage = (e) => { this.heard = performance.now(); if (typeof e.data === 'string') this.take(JSON.parse(e.data) as ServerMsg); };
    ws.onclose = () => this.gone();
    this.beat = window.setInterval(() => { const t = performance.now(); if (t - this.heard > 9000 && !document.hidden) { this.shut(); this.gone(); return; } this.sentAt = t; this.send({ t: 'p', n: 0 }); }, 3000);
  }
  private gone(): void {
    this.shut();
    if (!this.token) { this.forget(); this.on.fail(ERR.ag!, true); return; }
    const t = performance.now(); if (!this.lostAt) { this.lostAt = t; this.tries = 0; } this.on.link(false);
    if (t - this.lostAt > PATIENCE) { this.lostAt = 0; this.forget(); this.on.fail(ERR.kayip!, true); return; }
    const token = this.token; setTimeout(() => { if (this.token === token && !this.ws) this.open({ t: 'rejoin', code: this.code, token }); }, Math.min(3000, 250 * 2 ** this.tries++));
  }
  private take(m: ServerMsg): void {
    switch (m.t) {
      case 'in': this.code = m.code; this.token = m.token; this.tries = 0; if (this.lostAt) { this.lostAt = 0; this.on.link(true); } try { sessionStorage.setItem(KEY, JSON.stringify({ code: m.code, token: m.token })); } catch { /* kapalı */ } break;
      case 'room': this.room = m; this.on.room(m); break;
      case 'run': this.last = ''; this.on.run(m); break;
      case 'f': this.on.frame(m.f); break;
      case 'over': this.on.over(m.won); break;
      case 'p': { const r = performance.now() - this.sentAt; this.rtt = this.rtt ? this.rtt + (r - this.rtt) * 0.3 : r; break; }
      case 'err': { const closed = m.code === 'bitti'; this.forget(); this.lostAt = 0; this.shut(); this.on.fail(ERR[m.code] ?? 'Bir şey ters gitti.', closed); break; }
    }
  }
}
