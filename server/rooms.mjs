/*
 * Oda sunucusunun mantığı. Oyunu bilmez: oyuncuların tuşlarını toplar, saati tutar ve
 * saniyede 60 adımı herkese aynı sırayla dağıtır. Koşuyu her cihaz kendisi hesaplar.
 *
 * Cihazlar her odaya girerken koşunun kaydını ve özetini yollar. Sunucu kaydı saklar; böylece
 * bağlantısı kopan biri kayıttan ve ondan sonraki adımlardan kaldığı yere yetişir. Özeti
 * tutmayan cihaz da aynı kayıtla düzeltilir.
 */
import { randomBytes, randomInt } from 'node:crypto';

export const MAX_PLAYERS = 4;
const TICK = 1000 / 60, BATCH = 2, LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ', CODE_LEN = 4;
const WEAPONS = ['kilic', 'hancer', 'gurz', 'asa'];
const LIMIT = { rooms: 400, perSecond: 240, tries: 12, lobbyGrace: 20_000, runGrace: 180_000, silence: 20_000, late: 5_000, idle: 30 * 60_000, frames: 60_000, save: 60_000 };

const num = (v, lo, hi, d = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const int = (v, lo, hi, d = lo) => Math.round(num(v, lo, hi, d));
/** Ad başka oyuncuların ekranına yazılır: yalnız harf, rakam ve birkaç işaret kalır. */
export const cleanName = (s) => (typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim() : '');
function profile(p, old) {
  const q = p && typeof p === 'object' ? p : {}, m = q.meta && typeof q.meta === 'object' ? q.meta : {}, v = Array.isArray(q.view) ? q.view : [];
  return {
    name: cleanName(q.name) || old?.name || 'Yolcu', weapon: WEAPONS.includes(q.weapon) ? q.weapon : old?.weapon ?? 'kilic',
    meta: { hp: int(m.hp, 0, 100), rerolls: int(m.rerolls, 0, 5), rarity: num(m.rarity, 0, 1), regionHeal: int(m.regionHeal, 0, 60), revive: int(m.revive, 0, 2), startBoon: int(m.startBoon, 0, 4) },
    known: Array.isArray(q.known) ? q.known.filter((x) => typeof x === 'string' && /^f_[a-z]{1,12}$/.test(x)).slice(0, 12) : [],
    cile: int(q.cile, 0, 5), hw: int(v[0], 180, 620, 230), hh: int(v[1], 220, 760, 420),
  };
}

export class Hub {
  constructor({ now = () => performance.now(), url = () => '', log = () => undefined } = {}) { this.now = now; this.url = url; this.log = log; this.rooms = new Map(); }

  /** Yeni bağlantı. `sock`: { send(metin), close() } */
  connect(sock, origin = '') { return { sock, origin, room: null, who: null, seen: this.now(), second: 0, count: 0, tries: 0 }; }
  close(c) { this.drop(c, false); }

  message(c, text) {
    const t = this.now(); c.seen = t;
    if (t - c.second > 1000) { c.second = t; c.count = 0; }
    if (++c.count > LIMIT.perSecond) { c.sock.close(); return; }
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'p') { this.send(c, { t: 'p', n: int(m.n, 0, 1e9) }); return; }
    if (m.t === 'create') { this.create(c, m.p); return; }
    if (m.t === 'join') { this.join(c, m.code, m.p); return; }
    if (m.t === 'rejoin') { this.rejoin(c, m.code, m.token); return; }
    const r = c.room, w = c.who; if (!r || !w) return;
    switch (m.t) {
      case 'set': Object.assign(w, profile(m.p, w)); this.tell(r); break;
      case 'start': if (r.members[r.host] === w && !r.run) this.start(r); break;
      case 'i': if (r.run && w.seat >= 0 && Array.isArray(m.i)) { const [x, y, b, s] = m.i; w.x = int(x, -127, 127, 0); w.y = int(y, -127, 127, 0); w.held = b & 3; w.edge |= b & 60; w.seq = int(s, 0, 2 ** 31, w.seq); } break;
      case 'c': if (r.run && w.seat >= 0 && r.run.cmds.length < 64) r.run.cmds.push([w.seat, int(m.k, 0, 2), int(m.a, 0, 3)]); break;
      case 'away': if (r.run && w.seat >= 0) this.gone(r, w, !!m.on); break;
      case 'snap': if (r.run && w.seat >= 0) this.snap(r, w, m, text.length); break;
      case 'over': if (r.run && w.seat >= 0) this.over(r, !!m.won); break;
      case 'leave': this.drop(c, true); break;
    }
  }

  // ───────── oda
  code() { for (;;) { let s = ''; for (let i = 0; i < CODE_LEN; i++) s += LETTERS[randomInt(LETTERS.length)]; if (!this.rooms.has(s)) return s; } }
  create(c, p) {
    if (c.room) this.drop(c, true);
    if (this.rooms.size >= LIMIT.rooms) { this.fail(c, 'yer'); return; }
    const r = { code: this.code(), members: [], host: 0, run: null, touched: this.now(), url: this.url(c.origin) };
    this.rooms.set(r.code, r); this.log(`oda ${r.code} açıldı`); this.enter(r, c, p);
  }
  join(c, code, p) {
    if (++c.tries > LIMIT.tries) { this.fail(c, 'cok'); c.sock.close(); return; }
    const r = this.rooms.get(typeof code === 'string' ? code.toUpperCase() : '');
    if (!r) { this.fail(c, 'yok'); return; }
    if (c.room) this.drop(c, true);
    if (r.members.length >= MAX_PLAYERS) { this.fail(c, 'dolu'); return; }
    c.tries = 0; this.enter(r, c, p);
  }
  enter(r, c, p) {
    const w = { ...profile(p), token: randomBytes(12).toString('hex'), conn: c, lost: 0, seat: -1, away: false, x: 0, y: 0, held: 0, edge: 0, seq: 0, due: 0 };
    r.members.push(w); c.room = r; c.who = w;
    this.send(c, { t: 'in', code: r.code, token: w.token }); this.tell(r);
  }
  rejoin(c, code, token) {
    const r = this.rooms.get(typeof code === 'string' ? code.toUpperCase() : ''), w = r?.members.find((x) => x.token === token);
    if (!r || !w) { this.fail(c, 'bitti'); return; }
    if (w.conn && w.conn !== c) { const old = w.conn; old.room = old.who = null; old.sock.close(); }
    w.conn = c; w.lost = 0; c.room = r; c.who = w;
    this.send(c, { t: 'in', code: r.code, token: w.token }); this.tell(r);
    if (r.run && w.seat >= 0) { this.gone(r, w, false); this.load(r, w); }
  }
  /** Bağlantı gitti. İsteyerek ayrılan silinir, kopanın yeri bir süre saklanır. */
  drop(c, left) {
    const r = c.room, w = c.who; c.room = c.who = null; if (!r || !w) return;
    w.conn = null; w.lost = this.now(); w.x = w.y = w.held = w.edge = 0;
    if (r.run && w.seat >= 0) this.gone(r, w, true);
    if (left) this.remove(r, w); else this.rehost(r);
    this.tell(r);
  }
  remove(r, w) {
    const i = r.members.indexOf(w); if (i < 0) return;
    r.members.splice(i, 1); if (i < r.host) r.host--; else if (i === r.host) r.host = 0;
    this.rehost(r); if (!r.members.length) { this.rooms.delete(r.code); this.log(`oda ${r.code} kapandı`); }
  }
  rehost(r) { if (r.members[r.host]?.conn) return; const i = r.members.findIndex((x) => x.conn); if (i >= 0) r.host = i; }
  tell(r) {
    r.touched = this.now();
    const players = r.members.map((w) => ({ name: w.name, weapon: w.weapon, here: !!w.conn && !w.away, seat: r.run ? w.seat : -1 }));
    r.members.forEach((w, you) => w.conn && this.send(w.conn, { t: 'room', code: r.code, you, host: r.host, run: !!r.run, url: r.url, max: MAX_PLAYERS, cile: r.members[r.host]?.cile ?? 0, players }));
  }

  // ───────── koşu
  start(r) {
    const team = r.members.filter((w) => w.conn); if (!team.length) return;
    for (const w of r.members) w.seat = -1;
    team.forEach((w, i) => { w.seat = i; w.away = false; w.x = w.y = w.held = w.edge = w.seq = w.due = 0; });
    const h = r.members[r.host] ?? team[0];
    const cfg = { seed: randomInt(1, 2 ** 32 - 1), weapon: team[0].weapon, meta: team[0].meta, cile: h.cile, shadow: null, known: [], firstRun: false, players: team.map((w) => ({ name: w.name, weapon: w.weapon, meta: w.meta, known: w.known, hw: w.hw, hh: w.hh })) };
    r.run = { cfg, seats: team, tick: 0, from: 0, save: null, hash: 0, reported: new Set(), at: 0, frames: [], cmds: [], clock: this.now(), empty: 0 };
    this.log(`oda ${r.code}: ${team.length} kişiyle koşu başladı`);
    this.tell(r); for (const w of team) this.load(r, w);
  }
  load(r, w) { const u = r.run; if (w.conn) { w.due = this.now(); this.send(w.conn, { t: 'run', cfg: u.cfg, seat: w.seat, tick: u.from, save: u.save, frames: u.frames }); } }
  gone(r, w, on) {
    if (w.away === on && !!w.conn) return; w.away = on; const c = r.run.cmds, i = c.findIndex((x) => x[0] === w.seat && x[1] === 3);
    // saat dururken gidip dönen, hiç gitmemiş sayılır
    if (!on && i >= 0) c.splice(i, 1); else c.push([w.seat, on ? 3 : 4, 0]);
    if (on) w.x = w.y = w.held = w.edge = 0; this.tell(r); }
  over(r, won) {
    this.log(`oda ${r.code}: koşu bitti`); const u = r.run; r.run = null;
    for (const w of u.seats) { w.seat = -1; w.away = false; if (w.conn) this.send(w.conn, { t: 'over', won }); }
    this.tell(r);
  }
  snap(r, w, m, size) {
    const u = r.run, tick = int(m.tick, 0, 2 ** 31, -1), hash = int(m.hash, 0, 2 ** 32, -1);
    if (tick < 0 || tick > u.tick || size > LIMIT.save || !m.save || typeof m.save !== 'object') return;
    if (tick > u.from) {
      let n = u.from, i = 0; while (i < u.frames.length && n < tick) n += u.frames[i++][0];
      // kayıt bir paketin ortasına düştüyse paketin kalan adımları tuşlarıyla yeniden yazılır
      const rest = n - tick, last = u.frames[i - 1]; u.frames = u.frames.slice(i);
      if (rest > 0) u.frames.unshift([rest, last[1].map((v, k) => (k % 4 === 2 ? v & 3 : v))]);
      u.from = tick; u.save = m.save; u.hash = hash; u.at = this.now(); u.reported = new Set([w]);
    } else if (tick === u.from && u.save) { u.reported.add(w); if (hash !== u.hash) { this.log(`oda ${r.code}: ${w.seat}. koltuk ayrı düştü, düzeltildi`); this.load(r, w); } }
  }

  /** Her birkaç milisaniyede bir çağrılır: vakti gelen adımları dağıtır, süresi dolanları temizler. */
  tick() {
    const t = this.now();
    for (const r of [...this.rooms.values()]) {
      for (const w of [...r.members]) {
        if (w.conn && t - w.conn.seen > LIMIT.silence) { const c = w.conn; this.drop(c, false); c.sock.close(); }
        else if (!w.conn && t - w.lost > (r.run ? LIMIT.runGrace : LIMIT.lobbyGrace)) { this.remove(r, w); this.tell(r); }
      }
      if (!r.members.length || t - r.touched > LIMIT.idle * (r.run ? 6 : 1)) { for (const w of r.members) w.conn?.sock.close(); this.rooms.delete(r.code); continue; }
      const u = r.run; if (!u) continue;
      // kimse bakmıyorsa saat durur
      if (!u.seats.some((w) => w.conn && !w.away)) { u.clock = t; if (!u.seats.some((w) => r.members.includes(w))) this.over(r, false); continue; }
      const due = Math.floor((t - u.clock) / TICK); if (due < BATCH) continue;
      const n = Math.min(due, 12); u.clock = due > 12 ? t : u.clock + n * TICK;
      const keys = []; for (const w of u.seats) { keys.push(w.x, w.y, w.held | w.edge, w.seq); w.edge = 0; }
      const f = u.cmds.length ? [n, keys, u.cmds.splice(0)] : [n, keys]; u.frames.push(f); u.tick += n;
      const text = JSON.stringify({ t: 'f', f }); for (const w of u.seats) if (w.conn) this.raw(w.conn, text);
      if (u.save && u.at && t - u.at > LIMIT.late) { u.at = 0; for (const w of u.seats) if (w.conn && !w.away && !u.reported.has(w) && t - w.due > LIMIT.late) { this.log(`oda ${r.code}: ${w.seat}. koltuk geride kaldı, yetiştirildi`); this.load(r, w); } }
      if (u.frames.length > LIMIT.frames) this.over(r, false);
    }
  }
  fail(c, code) { this.send(c, { t: 'err', code }); }
  send(c, m) { this.raw(c, JSON.stringify(m)); }
  raw(c, text) { try { c.sock.send(text); } catch { /* kapanmak üzere */ } }
}
