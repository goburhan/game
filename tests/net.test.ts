import { describe, expect, it } from 'vitest';
import { Hub, cleanName, type Conn } from '../server/rooms.mjs';
import { Lockstep } from '../src/net/lockstep';
import { packInput, type Profile, type RoomInfo, type ServerMsg } from '../src/net/protocol';
import { Bot } from '../src/sim/bot';
import type { WeaponId } from '../src/sim/types';

const profile = (name: string, weapon: WeaponId = 'kilic'): Profile => ({ name, weapon, meta: { hp: 0, rerolls: 0, rarity: 0, regionHeal: 0, revive: 0, startBoon: 1 }, known: [], cile: 0, view: [230, 420] });

/** Gecikmeli, dalgalı bir ağ üstünde bot oynatan cihaz. */
class Device {
  conn: Conn; code = ''; token = ''; room: RoomInfo | null = null; errors: string[] = []; closed = false; ls: Lockstep | null = null; loads = 0; over: boolean | null = null; bot: Bot;
  digest = new Map<number, string>(); seq = 0; last = ''; frozen = false; tamper = false; immortal = true;
  private inbox: { at: number; m: ServerMsg }[] = []; private out: { at: number; s: string }[] = [];
  constructor(private net: Net, readonly lag: number, seed: number) { this.conn = this.link(); this.bot = new Bot(0.7, undefined, (c) => this.send(c === 'reroll' ? { t: 'c', k: 1 } : c === 'decline' ? { t: 'c', k: 2 } : { t: 'c', k: 0, a: c }), seed); }
  link(): Conn { this.closed = false; const box: { at: number; m: ServerMsg }[] = []; this.inbox = box; this.out = []; return this.conn = this.net.hub.connect({ send: (s) => { box.push({ at: Math.max(box[box.length - 1]?.at ?? 0, this.net.t + this.delay()), m: JSON.parse(s) as ServerMsg }); }, close: () => { this.closed = true; } }); }
  private delay(): number { return this.lag * (0.6 + 0.8 * Math.abs(Math.sin(this.net.t * 12.9898 + this.lag))); }
  send(m: unknown): void { this.out.push({ at: Math.max(this.out[this.out.length - 1]?.at ?? 0, this.net.t + this.delay()), s: JSON.stringify(m) }); }
  cut(): void { this.net.hub.close(this.conn); this.inbox = []; this.out = []; }
  pump(): void {
    while (this.out[0] && this.out[0].at <= this.net.t) this.net.hub.message(this.conn, this.out.shift()!.s);
    while (this.inbox[0] && this.inbox[0].at <= this.net.t) this.take(this.inbox.shift()!.m);
    const l = this.ls; if (!l || this.frozen) return;
    for (let k = 0; k < 40 && l.ahead > 0 && !l.over; k++) {
      if (this.immortal) l.world.immortal = true; l.step(); const w = l.world;
      if (this.tamper && this.loads < 2 && l.tick % 600 === 0) w.seats[0]!.player.hp -= 1;
      if (l.tick % 60 === 0) this.digest.set(l.tick, JSON.stringify([w.rng.s, w.crng.s, w.save().seats, w.enemies.map((e) => [e.x, e.y, e.hp]), w.seats.map((s) => [s.player.x, s.player.y])]));
      w.events.length = 0;
    }
    if (l.over && this.over === null) { this.over = l.world.phase === 'won'; this.send({ t: 'over', won: this.over }); }
    const [x, y, b] = packInput(this.bot.drive(l.world)), k = `${x},${y},${b & 3}`; if (k !== this.last || b > 3) { this.last = k; this.send({ t: 'i', i: [x, y, b, ++this.seq] }); }
  }
  private take(m: ServerMsg): void {
    if (m.t === 'in') { this.code = m.code; this.token = m.token; } else if (m.t === 'room') this.room = m; else if (m.t === 'err') this.errors.push(m.code);
    else if (m.t === 'run') { this.loads++; this.last = ''; this.over = null; this.ls = new Lockstep(m, (tick, hash, save) => this.send({ t: 'snap', tick, hash, save }), () => undefined); } else if (m.t === 'f') this.ls?.push(m.f);
  }
}
class Net {
  t = 0; logs: string[] = []; hub = new Hub({ now: () => this.t, log: (s) => { this.logs.push(s); } }); devices: Device[] = [];
  add(lag: number): Device { const d = new Device(this, lag, 50 + this.devices.length); this.devices.push(d); return d; }
  run(seconds: number, until?: () => boolean): void { for (let i = 0; i < seconds * 100; i++) { this.t += 10; this.hub.tick(); for (const d of this.devices) d.pump(); if (until?.()) return; } }
  /** İki cihazın ortak anlarda gördüğü dünyaların farklı olduğu ilk an; yoksa 0. */
  differ(a: Device, b: Device, from = 0): [number, number] { let n = 0; for (const [t, s] of a.digest) if (t >= from && b.digest.has(t)) { n++; if (b.digest.get(t) !== s) return [t, n]; } return [0, n]; }
}
function party(lags: number[], weapons: WeaponId[] = ['kilic', 'asa', 'hancer', 'gurz']): Net {
  const n = new Net(); lags.forEach((l, i) => { const d = n.add(l); d.send(i ? { t: 'join', code: n.devices[0]!.code.toLowerCase(), p: profile('O' + i, weapons[i]) } : { t: 'create', p: profile('O0', weapons[0]) }); n.run(1); });
  return n;
}

describe('odalar', () => {
  it('kodla girilir, dolu ya da olmayan odaya girilmez, ayrılanın yeri açılır', () => {
    const n = party([20, 20, 20, 20]); const [a, b] = n.devices; expect(a!.code).toMatch(/^[A-Z]{4}$/); expect(a!.room!.players.map((p) => p.name)).toEqual(['O0', 'O1', 'O2', 'O3']); expect(b!.room!.you).toBe(1);
    const e = n.add(20); e.send({ t: 'join', code: a!.code, p: profile('X') }); e.send({ t: 'join', code: 'ZZZZZ', p: profile('X') }); n.run(1); expect(e.errors).toEqual(['dolu', 'yok']);
    a!.send({ t: 'leave' }); n.run(1); expect(b!.room!.players).toHaveLength(3); expect(b!.room!.host).toBe(0); expect(b!.room!.you).toBe(0);
    e.send({ t: 'join', code: a!.code, p: profile('X') }); n.run(1); expect(b!.room!.players).toHaveLength(4);
    for (const d of n.devices) d.send({ t: 'leave' }); n.run(1); expect(n.hub.rooms.size).toBe(0);
  });
  it('bozuk mesajlar sunucuyu düşürmez, adlar temizlenir', () => {
    const n = new Net(), d = n.add(1); for (const s of ['', '{', 'null', '[]', '{"t":"i"}', '{"t":"create","p":{"name":{"a":1},"meta":7,"known":[{}],"view":"x"}}', '{"t":"i","i":["a",null,{},1]}', '{"t":"start"}', '{"t":"i","i":["a",null,{},1]}', '{"t":"snap","tick":-1}', '{"t":"c","k":"x"}']) n.hub.message(d.conn, s);
    n.run(2); expect(d.room!.players[0]!.name).toBe('Yolcu'); expect(d.ls).toBeTruthy(); expect(d.ls!.tick).toBeGreaterThan(30);
    expect(cleanName('<b>Işık & "Çağrı"</b>')).toBe('bIşık Çağrıb'); expect(cleanName('a'.repeat(50))).toHaveLength(12);
  });
  it('yalnız oda sahibi başlatır; çok yanlış kod deneyenin bağlantısı kapanır', () => {
    const n = party([10, 10]); n.devices[1]!.send({ t: 'start' }); n.run(1); expect(n.devices[1]!.ls).toBeNull();
    const e = n.add(5); for (let i = 0; i < 14; i++) e.send({ t: 'join', code: 'QQQQ', p: profile('X') }); n.run(1); expect(e.closed).toBe(true);
  });
});

describe('aynı koşu her cihazda', () => {
  it('üç cihaz farklı gecikmelerle baştan sona aynı dünyayı görür', () => {
    const n = party([15, 60, 140]), [a, b, c] = n.devices as [Device, Device, Device]; a.send({ t: 'start' }); n.run(1200, () => n.devices.every((d) => d.over !== null));
    expect(n.devices.map((d) => d.over)).toEqual([true, true, true]); expect(n.logs.filter((l) => /koltuk/.test(l))).toEqual([]); expect(n.devices.map((d) => d.loads)).toEqual([1, 1, 1]);
    for (const d of [b, c]) { const [at, seen] = n.differ(a, d); expect(at).toBe(0); expect(seen).toBeGreaterThan(200); }
    n.run(1); expect(a.room!.run).toBe(false); expect(a.room!.players).toHaveLength(3); a.send({ t: 'start' }); n.run(3); expect(c.loads).toBe(2); expect(c.ls!.tick).toBeGreaterThan(60);
  }, 90_000);
  it('kopan cihaz kaldığı yere döner ve yeniden aynı dünyayı görür', () => {
    const n = party([20, 40]), [a, b] = n.devices as [Device, Device]; a.send({ t: 'start' }); n.run(50); b.cut(); n.run(12); expect(a.ls!.world.seats[1]!.gone).toBe(true); expect(a.ls!.world.crew).toBe(1);
    b.link(); b.send({ t: 'rejoin', code: b.code, token: b.token }); n.run(1); const from = b.ls!.tick; b.digest.clear(); n.run(40); expect(b.loads).toBe(2); expect(a.ls!.world.seats[1]!.gone).toBe(false);
    const [at, seen] = n.differ(a, b, from); expect(at).toBe(0); expect(seen).toBeGreaterThan(20);
    b.cut(); const x = n.add(5); x.send({ t: 'rejoin', code: a.code, token: 'yanlis' }); n.run(1); expect(x.errors).toEqual(['bitti']);
  }, 60_000);
  it('sapan cihaz yeni odada düzeltilir', () => {
    const n = party([20, 40]), [a, b] = n.devices as [Device, Device]; b.tamper = true; a.send({ t: 'start' }); n.run(120, () => b.loads > 1); expect(b.loads).toBeGreaterThan(1); expect(a.loads).toBe(1);
    b.tamper = false; n.run(1); const from = b.ls!.tick; n.run(15); const [at, seen] = n.differ(a, b, from); expect(at).toBe(0); expect(seen).toBeGreaterThan(5);
  }, 60_000);
  it('herkes gidince saat durur, uzun süre dönülmezse oda kapanır', () => {
    const n = party([20, 20]), [a, b] = n.devices as [Device, Device]; a.send({ t: 'start' }); n.run(5); a.cut(); b.cut(); n.run(30); a.link(); a.send({ t: 'rejoin', code: a.code, token: a.token }); n.run(1);
    expect(a.ls!.tick).toBeLessThan(6.5 * 60); expect(a.ls!.world.phase).not.toBe('dead'); a.cut(); n.run(200); expect(n.hub.rooms.size).toBe(0);
  }, 60_000);
});
