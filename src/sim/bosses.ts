import { ENEMIES } from '../data/enemies';
import { WEAPONS } from '../data/weapons';
import { hurtPlayer } from './combat';
import { faceTo, go } from './enemies';
import { collide, edgeDist, freeSpot } from './rooms';
import type { Enemy, EnemyKind, WeaponId } from './types';
import type { World } from './world';

/*
 * Patronlar üreteç (generator) betikleriyle yönetilir: `yield s`, s saniye bekler.
 * Süreler patronun kendi zamanında işler; üşüme ve yavaşlatma bunu uzatır.
 */
type Script = Generator<number, void, void>;
const hyp = Math.hypot;

export function stepBoss(w: World, e: Enemy, dt: number): void {
  if (w.phase !== 'fight') return;
  e.eye = Math.max(0, e.eye - dt); e.atkT += dt; e.cd -= dt;
  if (e.phase === 1 && e.hp <= e.maxHp * 0.5 && e.boss && e.kind !== 'golge') enterPhase2(w, e);
  if (e.kind === 'yelbegen') {
    const n = Math.max(1, Math.ceil((e.hp / e.maxHp) * 7));
    while (e.heads > n) { e.heads--; w.emit('headFall', e.x, e.y, { v: e.heads, id: e.id }); }
  }
  move(w, e, dt);
  e.wait -= dt;
  if (e.wait > 0) return;
  if (!e.gen) e.gen = pickAttack(w, e);
  const r = e.gen.next();
  if (r.done) { e.gen = null; e.state = 'move'; e.wait = restTime(w, e); } else e.wait = r.value;
}

function restTime(w: World, e: Enemy): number {
  switch (e.kind) {
    case 'tepegoz': return e.phase === 2 ? 0.6 : 0.95;
    case 'yelbegen': return 0.95 - (7 - e.heads) * 0.09;
    case 'erlik': return (e.phase === 2 ? 0.55 : 0.8) * (w.bargains.has('zaman') ? 0.8 : 1);
    default: return 0.75;
  }
}

function enterPhase2(w: World, e: Enemy): void {
  e.phase = 2; e.gen = phase2(w, e); e.wait = 0;
  w.clearHostile();
  w.emit('bossPhase', e.x, e.y, { s: e.kind, id: e.id });
}
function* phase2(w: World, e: Enemy): Script {
  e.state = 'roar'; e.atkT = 0;
  if (e.kind === 'erlik' && w.bargains.has('kalp')) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.15); w.say('Kalbin için teşekkürler. Güçlü çıktı.'); }
  if (e.kind === 'tepegoz') w.edgeTo = 120;
  yield 1.2;
}

function move(w: World, e: Enemy, dt: number): void {
  const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
  if (e.state === 'charge') {
    e.x += Math.cos(e.ang) * e.n * dt; e.y += Math.sin(e.ang) * e.n * dt; e.moving = true;
    if (hyp(p.x - e.x, p.y - e.y) < e.r + p.r) hurtPlayer(w, e.dmg * 1.1, e.kind, e.ang);
    if (edgeDist(w.arena, e.x, e.y) < e.r + 3) { e.state = 'crash'; }
    return;
  }
  if (e.state !== 'move') return;
  faceTo(e, p.x, p.y, 1 - Math.exp(-dt * 7));
  const near = e.kind === 'yelbegen' ? 190 : e.kind === 'tepegoz' ? 100 : e.kind === 'erlik' ? 150 : shadeWeapon(w, e) === 'asa' ? 200 : 90;
  if (d > near) go(w, e, p.x, p.y, e.speed * (e.phase === 2 ? 1.2 : 1), dt);
  else if (e.kind !== 'tepegoz' && e.kind !== 'yelbegen') { const s = Math.sin(e.age * 0.7) > 0 ? 1 : -1; go(w, e, e.x - (p.y - e.y) * s, e.y + (p.x - e.x) * s, e.speed * 0.6, dt); }
}

function pickAttack(w: World, e: Enemy): Script {
  const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
  const extra = w.cfg.cile >= 4;
  let l: [string, number, (w: World, e: Enemy) => Script][];
  switch (e.kind) {
    case 'tepegoz': l = [['kaya', d > 140 ? 3 : 1.4, tRock], ['vur', d < 210 ? 3 : 1, tSlam], ['tut', d < 260 ? 2.4 : 0.5, tGrab], ['hucum', d > 150 ? 2.6 : 1, tCharge]]; if (extra) l.push(['bakis', 2, tGaze]); break;
    case 'yelbegen': l = [['isir', 3, yBite], ['ates', 2.4, yBreath], ['yagmur', 2.2, yRain], ['kuyruk', d < 200 ? 3.2 : 1, yTail]]; if (e.phase === 2) l.push(['zehir', 2.4, ySpit]); if (extra) l.push(['firtina', 2, yStorm]); break;
    case 'erlik': l = [['orak', 3.2, eScythe], ['golgeler', w.enemies.filter((o) => o.alive).length < 4 ? 1.8 : 0, eSummon], ['halka', 2.4, eRings], ['isin', 2.4, eBeams]]; if (e.phase === 2) l.push(['gunes', 2.6, eSun]); if (extra) l.push(['girdap', 2, eSpiral]); break;
    default: l = [['kombo', 3, gCombo], ['ozel', 1.8, gSpecial], ['tanri', 2, gGod]];
  }
  const opts = l.filter((a) => a[0] !== e.lastAtk && a[1] > 0);
  const a = w.crng.weighted(opts, (o) => o[1]);
  e.lastAtk = a[0]; e.atkName = a[0]; e.atkT = 0;
  if (e.kind === 'erlik') return erlikWrap(w, e, a[2]);
  return a[2](w, e);
}

const aim = (w: World, e: Enemy): number => Math.atan2(w.player.y - e.y, w.player.x - e.x);
const tele = (w: World, e: Enemy): void => w.emit('telegraph', e.x, e.y, { s: e.kind, id: e.id });

// ───────── Tepegöz
function* openEye(w: World, e: Enemy, t: number): Script { e.eye = t; e.state = 'tired'; w.emit('bossSay', e.x, e.y, { s: 'eye' }); yield t; }
function* tRock(w: World, e: Enemy): Script {
  const n = e.phase === 2 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    e.state = 'throw'; e.atkT = 0; faceTo(e, w.player.x, w.player.y, 1); tele(w, e);
    const x = w.player.x + w.player.vx * 0.42, y = w.player.y + w.player.vy * 0.42;
    w.emit('lob', e.x, e.y, { x2: x, y2: y, v: 0.85, s: 'rock' });
    w.hazard(null, { shape: 'circle', x, y, r: 66, windup: 0.85, dmg: e.dmg, src: e.kind, style: 'rock' });
    yield 0.5;
  }
  yield 0.5;
  if (w.crng.chance(0.55)) yield* openEye(w, e, 2.2);
}
function* tSlam(w: World, e: Enemy): Script {
  e.state = 'slam'; e.dur = 0.9; tele(w, e);
  const x = e.x, y = e.y;
  w.hazard(e, { shape: 'circle', x, y, r: 128, windup: 0.9, dmg: e.dmg * 1.2, style: 'slam', then: () => {
    w.hazard(e, { shape: 'ring', x, y, r: 120, r2: 560, w: 30, windup: 0.45, linger: 1.15, dmg: e.dmg * 0.8 });
    if (e.phase === 2) w.hazard(e, { shape: 'ring', x, y, r: 120, r2: 560, w: 30, windup: 1, linger: 1.15, dmg: e.dmg * 0.8 });
  } });
  yield 1.5;
  yield* openEye(w, e, 2.4);
}
function* tGrab(w: World, e: Enemy): Script {
  for (let i = 0; i < (e.phase === 2 ? 2 : 1); i++) {
    e.state = 'grab'; e.atkT = 0; e.dur = 0.75; e.ang = e.face = aim(w, e); tele(w, e);
    w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 290, w: 78, ang: e.ang, windup: 0.75, linger: 0.12, dmg: e.dmg * 1.25 });
    yield 1.15;
  }
}
function* tCharge(w: World, e: Enemy): Script {
  e.state = 'aim'; e.dur = 0.8; e.ang = e.face = aim(w, e); tele(w, e);
  w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 760, w: 88, ang: e.ang, windup: 0.8, dmg: 0, visual: true });
  yield 0.8;
  e.state = 'charge'; e.n = 560; w.emit('charge', e.x, e.y, { s: e.kind });
  for (let t = 0; t < 1.3 && (e.state as string) === 'charge'; t += 0.03) yield 0.03;
  if ((e.state as string) === 'crash') { w.emit('wallHit', e.x, e.y, { dir: e.ang, heavy: true }); collide(w.arena, e, e.r, true); yield* openEye(w, e, 2.8); }
}
function* tGaze(w: World, e: Enemy): Script {
  e.state = 'gaze'; e.dur = 0.9; const a = aim(w, e), s = w.crng.chance(0.5) ? 1 : -1; e.ang = e.face = a - s * 0.9; tele(w, e);
  const h = w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 700, w: 34, ang: e.ang, windup: 0.9, linger: 1.6, dmg: e.dmg, src: e.kind });
  h.spin = s * 1.15;
  for (let t = 0; t < 2.5; t += 0.05) { e.face = h.ang; yield 0.05; }
}

// ───────── Yelbeğen
const fury = (e: Enemy): number => 1 - (7 - e.heads) * 0.055;
function* yBite(w: World, e: Enemy): Script {
  const n = Math.min(6, e.heads + 1);
  for (let i = 0; i < n; i++) {
    e.state = 'bite'; e.n = i % Math.max(1, e.heads); e.atkT = 0; e.dur = 0.62 * fury(e);
    const x = w.player.x + w.player.vx * 0.22, y = w.player.y + w.player.vy * 0.22;
    e.tx = x; e.ty = y; tele(w, e);
    w.hazard(e, { shape: 'circle', x, y, r: 58, windup: 0.62 * fury(e), dmg: e.dmg, style: 'bite' });
    yield 0.44 * fury(e);
  }
  yield 0.5;
}
function* yBreath(w: World, e: Enemy): Script {
  const s = w.crng.chance(0.5) ? 1 : -1, base = aim(w, e), n = e.phase === 2 ? 5 : 4;
  e.state = 'breath'; e.dur = 0.8; tele(w, e);
  for (let i = 0; i < n; i++) {
    const a = base + s * (i - (n - 1) / 2) * 0.55;
    e.ang = a; e.face = a;
    w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 400, ang: a, arc: 0.52, windup: 0.8, linger: 0.3, dmg: e.dmg, style: 'fire' });
    yield 0.3 * fury(e);
  }
  yield 0.8;
}
function* yRain(w: World, e: Enemy): Script {
  const waves = e.phase === 2 ? 4 : 3;
  e.state = 'roar';
  for (let k = 0; k < waves; k++) {
    tele(w, e);
    const off = w.crng.range(0, 1);
    w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: 84, windup: 0.5, dmg: e.dmg * 0.6, then: () => { const n = 8 + e.heads; for (let i = 0; i < n; i++) w.enemyShot(e, 'ember', off + (i / n) * 6.283, 150, 12, e.dmg * 0.6); } });
    yield 0.72 * fury(e);
  }
  yield 0.5;
}
function* yTail(w: World, e: Enemy): Script {
  e.state = 'tail'; e.dur = 0.72; tele(w, e); e.ang = aim(w, e);
  w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 235, ang: e.ang, arc: 3.5, windup: 0.72, dmg: e.dmg * 1.15 });
  yield 0.95;
  if (e.phase === 2) { e.atkT = 0; w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 235, ang: e.ang + Math.PI, arc: 3.5, windup: 0.6, dmg: e.dmg * 1.15 }); yield 0.9; }
}
function* ySpit(w: World, e: Enemy): Script {
  e.state = 'roar'; tele(w, e);
  for (let i = 0; i < 9; i++) {
    const a = w.crng.range(0, 6.28), r = i % 3 === 0 ? 10 : w.crng.range(60, 230);
    const x = w.player.x + Math.cos(a) * r, y = w.player.y + Math.sin(a) * r;
    if (edgeDist(w.arena, x, y) < 0) continue;
    w.emit('lob', e.x, e.y, { x2: x, y2: y, v: 0.95, s: 'fire' });
    w.hazard(null, { shape: 'circle', x, y, r: 52, windup: 0.95, linger: 0.5, dmg: e.dmg * 0.9, src: e.kind, style: 'fire' });
    yield 0.13;
  }
  yield 0.9;
}
function* yStorm(w: World, e: Enemy): Script {
  e.state = 'roar'; tele(w, e);
  for (let i = 0; i < 3; i++) { w.hazard(e, { shape: 'ring', x: e.x, y: e.y, r: 70, r2: 620, w: 28, windup: 0.6, linger: 1.7, dmg: e.dmg * 0.8, gap: aim(w, e) + w.crng.range(-1.2, 1.2), gapW: 0.9 }); yield 0.62; }
  yield 0.8;
}

// ───────── Erlik Han
function* erlikWrap(w: World, e: Enemy, a: (w: World, e: Enemy) => Script): Script {
  e.say++;
  if (w.bargains.has('goz') && e.say % 4 === 2 && w.dark <= 0) { w.dark = 5; w.emit('dark', e.x, e.y); }
  if (w.bargains.has('golge') && e.say === 5) { const t = w.spawnEnemy('ikiz', e.x + 60, e.y, 0.8); t.maxHp = t.hp = 420; w.say('Gölgen. Artık benimle geziyor.'); }
  if (w.bargains.has('adim') && a !== eSummon) {
    w.emit('teleport', e.x, e.y, { x2: e.x, y2: e.y, s: 'erlik' });
    const s = freeSpot(w.arena, w.crng, w.player.x, w.player.y, 120, 210);
    e.state = 'blink'; yield 0.18; e.x = e.px = s.x; e.y = e.py = s.y;
    w.emit('teleport', e.x, e.y, { x2: e.x, y2: e.y, s: 'erlik' }); yield 0.15;
  }
  yield* a(w, e);
}
function* eScythe(w: World, e: Enemy): Script {
  const n = e.phase === 2 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    e.state = 'scythe'; e.n = i; e.atkT = 0; e.dur = 0.58; e.ang = e.face = aim(w, e); tele(w, e);
    const last = i === n - 1;
    w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: last ? 225 : 178, ang: e.ang, arc: last ? 3.9 : 2.5, windup: last ? 0.75 : 0.58, dmg: e.dmg * (last ? 1.2 : 0.95) });
    yield last ? 0.78 : 0.6;
    if (!last) { const d = Math.max(0, hyp(w.player.x - e.x, w.player.y - e.y) - 90); const s = Math.min(d, 130); for (let k = 0; k < 5; k++) { e.x += Math.cos(e.face) * s * 0.2; e.y += Math.sin(e.face) * s * 0.2; collide(w.arena, e, e.r, true); yield 0.016; } }
    else if (e.phase === 2) for (let k = -2; k <= 2; k++) w.enemyShot(e, 'spit', e.ang + k * 0.3, 210, 13, e.dmg * 0.7);
  }
  yield 0.35;
}
function* eSummon(w: World, e: Enemy): Script {
  e.state = 'cast'; e.dur = 0.8; tele(w, e);
  const kinds: EnemyKind[] = e.phase === 2 ? ['kormos', 'albasti', 'hortlak', 'hortlak', 'kozcu'] : ['kormos', 'kormos', 'hortlak', 'kozcu'];
  yield 0.5;
  for (const k of kinds) { const s = freeSpot(w.arena, w.crng, w.player.x, w.player.y, 140, 300); const o = w.spawnEnemy(k, s.x, s.y, 0.6); o.hp = o.maxHp = ENEMIES[k].hp * 2; }
  yield 0.6;
}
function* eRings(w: World, e: Enemy): Script {
  e.state = 'cast'; e.dur = 0.7; tele(w, e);
  const x = w.player.x, y = w.player.y;
  let gap = w.crng.range(0, 6.28);
  for (let i = 0; i < (e.phase === 2 ? 4 : 3); i++) {
    w.hazard(e, { shape: 'ring', x, y, r: 330, r2: 14, w: 26, windup: 0.8, linger: 1.55, dmg: e.dmg * 0.9, gap, gapW: 1.15 });
    gap += (w.crng.chance(0.5) ? 1 : -1) * w.crng.range(0.9, 1.6);
    yield 0.75;
  }
  yield 0.9;
}
function* eBeams(w: World, e: Enemy): Script {
  const a0 = aim(w, e), n = e.phase === 2 ? 3 : 2;
  for (let k = 0; k < n; k++) {
    e.state = 'cast'; e.atkT = 0; e.dur = 0.75; tele(w, e);
    for (let i = 0; i < 4; i++) w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 760, w: 42, ang: a0 + (k * Math.PI) / 4 + (i * Math.PI) / 2, windup: 0.75, linger: 0.22, dmg: e.dmg, style: 'beam' });
    yield 0.82;
  }
  yield 0.4;
}
function* eSun(w: World, e: Enemy): Script {
  e.state = 'cast'; tele(w, e);
  for (let i = 0; i < 11; i++) {
    const a = w.crng.range(0, 6.28), r = i % 3 === 0 ? 0 : w.crng.range(70, 240);
    const x = w.player.x + w.player.vx * 0.3 + Math.cos(a) * r, y = w.player.y + w.player.vy * 0.3 + Math.sin(a) * r;
    if (edgeDist(w.arena, x, y) < 0) continue;
    w.emit('lob', x, y - 40, { x2: x, y2: y, v: 0.8, s: 'sun' });
    w.hazard(null, { shape: 'circle', x, y, r: 56, windup: 0.8, dmg: e.dmg, src: e.kind, style: 'sun' });
    yield 0.16;
  }
  yield 0.8;
}
function* eSpiral(w: World, e: Enemy): Script {
  e.state = 'cast'; tele(w, e);
  w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: 60, windup: 0.6, dmg: e.dmg * 0.7 });
  yield 0.6;
  const a = w.crng.range(0, 6);
  for (let i = 0; i < 26; i++) { w.enemyShot(e, 'spit', a + i * 0.42, 165, 11, e.dmg * 0.6); yield 0.07; }
  yield 0.6;
}

// ───────── Gölgen (ve Erlik’in çağırdığı ikiz)
const shadeWeapon = (w: World, e: Enemy): WeaponId => (e.kind === 'golge' ? w.cfg.shadow?.weapon ?? 'kilic' : w.cfg.weapon);
/** Asalı gölge: dibine girilirse geri açılır, senin kombonu uzaktan atar. */
function* gStars(w: World, e: Enemy): Script {
  if (hyp(w.player.x - e.x, w.player.y - e.y) < 130) yield* gDash(w, e, -150);
  for (const [i, offs] of [[0], [-0.12, 0.12], [-0.34, 0, 0.34]].entries()) {
    e.state = 'swing'; e.n = i; e.atkT = 0; e.dur = 0.5; e.ang = e.face = aim(w, e); tele(w, e);
    for (const o of offs) w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 340, w: 22, ang: e.ang + o, windup: 0.5, dmg: 0, visual: true });
    yield 0.5;
    for (const o of offs) w.enemyShot(e, 'spit', e.ang + o, 320, 10, e.dmg * (i === 2 ? 1 : 0.8));
    yield 0.14;
  }
  yield 0.5;
}
/** Oyuncunun çevresine beş köşeli bir yıldız çizer; kolların arası güvenlidir. */
function* gConstellation(w: World, e: Enemy): Script {
  const p = w.player, x = p.x + p.vx * 0.2, y = p.y + p.vy * 0.2, a0 = w.crng.range(0, 6.28), R = 150;
  e.state = 'cast'; e.atkT = 0; e.dur = 0.95; e.face = aim(w, e); tele(w, e);
  const at = (k: number): [number, number] => [x + Math.cos(a0 + k * 1.2566) * R, y + Math.sin(a0 + k * 1.2566) * R];
  for (let k = 0; k < 5; k++) { const [x1, y1] = at(k), [x2, y2] = at(k + 2); w.hazard(e, { shape: 'line', x: x1, y: y1, len: hyp(x2 - x1, y2 - y1), w: 20, ang: Math.atan2(y2 - y1, x2 - x1), windup: 0.95, dmg: e.dmg * 1.1 }); }
  w.hazard(e, { shape: 'circle', x, y, r: 42, windup: 0.95, dmg: e.dmg * 1.1 });
  yield 1.4;
}
function* gCombo(w: World, e: Enemy): Script {
  const wp = shadeWeapon(w, e);
  if (wp === 'asa') { yield* gStars(w, e); return; }
  yield* gDash(w, e, 70);
  const steps = WEAPONS[wp].combo, n = wp === 'hancer' ? 4 : steps.length;
  const t = wp === 'hancer' ? 0.45 : wp === 'kilic' ? 0.5 : 0.75;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    e.state = 'swing'; e.n = i; e.atkT = 0; e.dur = t; e.ang = e.face = aim(w, e); tele(w, e);
    w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: last ? 125 : 98, ang: e.ang, arc: last ? 3 : 2.1, windup: t, dmg: e.dmg * (last ? 1.2 : 0.8) });
    yield t + 0.03;
    const d = hyp(w.player.x - e.x, w.player.y - e.y), s = Math.min(46, Math.max(0, d - 56));
    e.kx = 0; e.x += Math.cos(e.face) * s * 0.6; e.y += Math.sin(e.face) * s * 0.6; collide(w.arena, e, e.r, true);
  }
  yield 0.5;
}
function* gDash(w: World, e: Enemy, stop: number): Script {
  const d = hyp(w.player.x - e.x, w.player.y - e.y);
  if (stop > 0 && d < stop + 40) return;
  // stop eksiyse o kadar geri açılır
  const a = aim(w, e) + (stop < 0 ? Math.PI : 0) + w.crng.range(-0.3, 0.3), s = stop < 0 ? -stop : Math.min(150, d - stop);
  e.state = 'dash'; e.face = a; w.emit('dash', e.x, e.y, { dir: a, id: e.id });
  for (let i = 0; i < 9; i++) { e.x += (Math.cos(a) * s) / 9; e.y += (Math.sin(a) * s) / 9; collide(w.arena, e, e.r, true); yield 0.018; }
}
function* gSpecial(w: World, e: Enemy): Script {
  const wp = shadeWeapon(w, e);
  if (wp === 'asa') { yield* gConstellation(w, e); return; }
  if (wp === 'hancer') {
    e.state = 'swing'; e.atkT = 0; e.dur = 0.5; e.ang = e.face = aim(w, e); tele(w, e);
    w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 300, w: 30, ang: e.ang, windup: 0.5, dmg: 0, visual: true });
    yield 0.5;
    for (const o of [-0.16, 0, 0.16]) w.enemyShot(e, 'spit', e.ang + o, 330, 10, e.dmg * 0.8);
    yield 0.6; return;
  }
  yield* gDash(w, e, 60);
  const big = wp === 'gurz';
  e.state = 'spin'; e.atkT = 0; e.dur = big ? 0.95 : 0.6; tele(w, e);
  w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: big ? 160 : 122, windup: e.dur, dmg: e.dmg * (big ? 1.5 : 1.1), style: 'slam' });
  yield e.dur + 0.5;
}
function* gGod(w: World, e: Enemy): Script {
  const g = e.kind === 'golge' ? w.cfg.shadow?.god ?? null : w.mainGod();
  e.state = 'cast'; e.atkT = 0; e.dur = 0.6; tele(w, e);
  const p = w.player;
  switch (g) {
    case 'ulgen': for (let i = 0; i < 5; i++) { w.hazard(null, { shape: 'circle', x: p.x + p.vx * 0.25, y: p.y + p.vy * 0.25, r: 46, windup: 0.6, dmg: e.dmg, src: e.kind, style: 'bolt' }); yield 0.3; } break;
    case 'od': for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i === 0 ? 0 : 95; w.hazard(null, { shape: 'circle', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 48, windup: 0.8, linger: 1.6, dmg: e.dmg * 0.7, src: e.kind, style: 'fire' }); yield 0.06; } yield 0.9; break;
    case 'ayaz': for (let k = 0; k < 2; k++) { w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: 40, windup: 0.5, dmg: e.dmg * 0.6, then: () => { for (let i = 0; i < 10; i++) w.enemyShot(e, 'spit', k * 0.3 + (i / 10) * 6.283, 190, 10, e.dmg * 0.8); } }); yield 0.6; } break;
    case 'yel': for (let i = 0; i < 3; i++) { const a = aim(w, e); e.face = a; w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 460, w: 52, ang: a, windup: 0.5, linger: 0.1, dmg: e.dmg }); yield 0.42; } break;
    case 'umay': w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: 44, windup: 0.5, dmg: e.dmg * 0.6 }); yield 0.5; for (let i = 0; i < 6; i++) { const q = w.enemyShot(e, 'spit', e.face + (i - 2.5) * 0.5, 150, 10, e.dmg * 0.7); q.homing = 1.5; q.life = 4; } break;
    default: w.hazard(e, { shape: 'ring', x: e.x, y: e.y, r: 40, r2: 330, w: 28, windup: 0.6, linger: 0.9, dmg: e.dmg });
  }
  yield 0.7;
}
