import { TUNE } from '../data/tuning';
import { angDiff } from './combat';
import { stepBoss } from './bosses';
import { updateStatus } from './objects';
import { attackerCap, collide, edgeDist, freeSpot } from './rooms';
import type { Enemy } from './types';
import type { World } from './world';
import { sin, cos, atan2, exp, hypot } from './dmath';

const hyp = hypot;

const cap = (w: World): number => (w.boss ? TUNE.attackers.bossAdds + 1 : attackerCap(w.room)) + TUNE.coop.attackers * (w.crew - 1);
export function canAttack(w: World, e: Enemy): boolean {
  return e.cd <= 0 && w.attackers < cap(w) - (e.kind === 'cor' ? 1 : 0) && w.phase === 'fight' && w.player.hp > 0 && w.onScreen(e.x, e.y, -12);
}

export function go(w: World, e: Enemy, tx: number, ty: number, speed: number, dt: number): void {
  let dx = tx - e.x, dy = ty - e.y;
  const d = hyp(dx, dy) || 1;
  if (d < 2) return;
  // geniş odada geride kalan koşarak yetişir
  const gap = hyp(w.player.x - e.x, w.player.y - e.y); if (gap > TUNE.chase.from) speed *= Math.min(TUNE.chase.max, 1 + (gap - TUNE.chase.from) / TUNE.chase.per);
  dx /= d; dy /= d; speed *= w.pace;
  // sütun ve çukurların çevresinden dolan
  if (!e.flying) for (const list of [w.arena.pillars, w.arena.pits]) for (const c of list) {
    const ox = e.x - c.x, oy = e.y - c.y, od = hyp(ox, oy), m = c.r + e.r + 26;
    if (od < m && dx * ox + dy * oy < 0) {
      const s = Math.sign(dx * -oy + dy * ox) || 1, k = 1 - (od - c.r - e.r) / 26;
      dx += ((-oy / od) * s * 1.6 + (ox / od) * 0.5) * k; dy += ((ox / od) * s * 1.6 + (oy / od) * 0.5) * k;
    }
  }
  const l = hyp(dx, dy) || 1;
  e.x += (dx / l) * speed * dt; e.y += (dy / l) * speed * dt;
  e.moving = true;
}

function windup(w: World, e: Enemy, dur: number, atk = ''): void {
  e.state = 'windup'; e.t = 0; e.dur = Math.max(TUNE.minTelegraph, dur); e.atkName = atk; w.attackers++;
  w.emit('telegraph', e.x, e.y, { s: e.kind, id: e.id });
}
function recover(e: Enemy, dur: number, cd: number): void { e.state = 'recover'; e.t = 0; e.dur = dur; e.cd = cd; }

/** Düşman kime saldıracağını seçer: yakındakine, ama ikide bir fikir değiştirmeden. */
function retarget(w: World, e: Enemy, dt: number): void {
  const now = w.seats[e.aim]!; e.aimT -= dt;
  if (w.crew > 1 && (!now.up || (e.aimT <= 0 && (e.state === 'move' || e.state === 'recover')))) {
    let best = Infinity;
    for (const s of w.standing) { const d = hyp(s.player.x - e.x, s.player.y - e.y) * (s === now ? 0.75 : 1); if (d < best) { best = d; e.aim = s.i; } }
    e.aimT = 0.7 + (e.id % 5) * 0.12;
  } else if (!now.up && w.standing.length) e.aim = w.standing[0]!.i;
  w.cur = w.seats[e.aim]!;
}

export function updateEnemies(w: World, dt: number): void {
  w.attackers = 0;
  for (const e of w.enemies) if (e.alive && !e.boss && (e.state === 'windup' || e.state === 'charge' || e.state === 'vanish')) w.attackers++;
  const rate = w.worldRate;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i]!;
    if (!e.alive) continue;
    e.age += dt; e.moving = false;
    e.flash = Math.max(0, e.flash - dt);
    e.squash = Math.max(0, e.squash - dt * 6);
    if (e.spawnT > 0) { e.spawnT -= dt; continue; }
    w.cur = w.seats[e.burnBy]!; updateStatus(w, e, dt);
    retarget(w, e, dt);
    if (!e.alive) continue;
    const kd = exp(-dt * 7);
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= kd; e.ky *= kd;
    if (e.frozen <= 0) {
      if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0 && e.state === 'stun') e.state = 'move'; }
      else {
        let k = rate * w.enemySpeed;
        const cold = w.seats[e.chillBy]!.stats; if (e.chill > 0) k *= 1 - cold.chillMove;
        if (e.slowT > 0) k *= 1 - TUNE.chill.bossSlow;
        if (e.trait === 'hizli') k *= 1.3;
        let ak = k;
        if (e.chill > 0 || (e.boss && e.slowT > 0)) ak *= 1 - cold.chillAtk;
        if (e.boss || e.kind === 'ikiz') stepBoss(w, e, dt * ak);
        else {
          e.cd -= dt * ak * w.rate; e.t += dt * (e.state === 'windup' ? ak : k);
          if (!e.dummy) AI[e.kind]?.(w, e, dt * k); else dummy(w, e);
        }
        if (e.trait === 'kalkan') { e.traitT -= dt * rate; if (e.traitT <= 0) { e.traitT = 6; e.maxShield = e.maxHp * 0.22; e.shield = e.maxShield; } }
      }
    }
    if (e.kind !== 'yarik' && !e.flying && !e.hidden && !e.boss) for (let j = i + 1; j < w.enemies.length; j++) {
      const o = w.enemies[j]!;
      if (!o.alive || o.flying || o.hidden || o.spawnT > 0) continue;
      const dx = o.x - e.x, dy = o.y - e.y, m = (e.r + o.r) * 0.95, d2 = dx * dx + dy * dy;
      if (d2 >= m * m) continue;
      const d = Math.sqrt(d2) || 1, push = (m - d) * 0.25, a = o.mass / (e.mass + o.mass);
      e.x -= (dx / d) * push * a * 2; e.y -= (dy / d) * push * a * 2; o.x += (dx / d) * push * (1 - a) * 2; o.y += (dy / d) * push * (1 - a) * 2;
    }
    const wall = collide(w.arena, e, e.r, !e.flying);
    if (e.state === 'charge' && e.kind === 'boynuzlu') {
      w.bump(e.x, e.y, e.r + 2, e.dmg, e.kind, e.ang);
      if (wall && e.t > 0.12) { e.state = 'stun'; e.stun = 1.5; e.cd = 1.2; w.emit('wallHit', e.x, e.y, { dir: e.ang }); }
    }
  }
}

function dummy(w: World, e: Enemy): void { e.face = atan2(w.player.y - e.y, w.player.x - e.x); }

type AiFn = (w: World, e: Enemy, dt: number) => void;
const AI: Partial<Record<Enemy['kind'], AiFn>> = {
  kormos(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') {
      if (e.t >= e.dur) { recover(e, 0.32, w.crng.range(0.4, 1)); e.kx += cos(e.ang) * 230; e.ky += sin(e.ang) * 230; halo(w, e); }
      return;
    }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 52 + e.r && canAttack(w, e)) {
      e.ang = e.face; windup(w, e, 0.5);
      w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 72, ang: e.ang, arc: 1.7, windup: e.dur, dmg: e.dmg });
      return;
    }
    if (d > 40) { const a = e.id * 2.4, off = Math.min(70, d * 0.3); go(w, e, p.x + cos(a) * off, p.y + sin(a) * off, e.speed, dt); }
  },
  cor(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') { if (e.t >= e.dur) { recover(e, 0.25, w.crng.range(0.6, 1.5)); e.kx += cos(e.ang) * 260; e.ky += sin(e.ang) * 260; } return; }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 46 + e.r && canAttack(w, e)) {
      e.ang = e.face; windup(w, e, TUNE.minTelegraph);
      w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 54, ang: e.ang, arc: 1.3, windup: e.dur, dmg: e.dmg });
      return;
    }
    // sürü çevreden sarar, zikzak çizerek yaklaşır
    const a = e.id * 1.9 + sin(e.age * 3 + e.id) * 0.8, off = Math.min(110, d * 0.45);
    if (d > 30) go(w, e, p.x + cos(a) * off, p.y + sin(a) * off, e.speed, dt);
  },
  hortlak(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') { if (e.t >= e.dur) { recover(e, 0.5, w.crng.range(0.6, 1.3)); e.kx += cos(e.ang) * 300; e.ky += sin(e.ang) * 300; halo(w, e); } return; }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 76 + e.r && canAttack(w, e)) {
      e.ang = e.face; windup(w, e, 0.62);
      w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 98, ang: e.ang, arc: 1.15, windup: e.dur, dmg: e.dmg });
      return;
    }
    // sendeleyerek yürür: hızı dalgalanır
    if (d > 44) { const a = e.id * 2.1, off = Math.min(60, d * 0.25); go(w, e, p.x + cos(a) * off, p.y + sin(a) * off, e.speed * (0.75 + 0.45 * Math.max(0, sin(e.age * 5 + e.id))), dt); }
  },
  kozcu(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') {
      if (e.t >= e.dur) {
        const n = e.elite ? [-0.22, 0, 0.22] : [0];
        for (const o of n) w.enemyShot(e, 'ember', e.ang + o, 205, 11, e.dmg);
        recover(e, 0.5, w.crng.range(1.3, 2.1)); halo(w, e);
      }
      return;
    }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 330 && canAttack(w, e)) {
      e.ang = e.face; windup(w, e, 0.6);
      w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 260, w: 16, ang: e.ang, windup: e.dur, dmg: 0, visual: true });
      return;
    }
    if (d < 150) go(w, e, e.x - (p.x - e.x), e.y - (p.y - e.y), e.speed * 1.1, dt);
    else if (d > 250) go(w, e, p.x, p.y, e.speed, dt);
    else { const s = e.id % 2 ? 1 : -1; go(w, e, e.x - (p.y - e.y) * s, e.y + (p.x - e.x) * s, e.speed * 0.6, dt); }
  },
  boynuzlu(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') { if (e.t >= e.dur) { e.state = 'charge'; e.t = 0; e.dur = 0.85; w.emit('charge', e.x, e.y, { s: 'boynuzlu' }); } return; }
    if (e.state === 'charge') {
      e.x += cos(e.ang) * 520 * dt; e.y += sin(e.ang) * 520 * dt; e.moving = true;
      if (e.t >= e.dur) { recover(e, 0.45, 1.1); halo(w, e); }
      return;
    }
    if (e.state === 'recover' || e.state === 'stun') { if (e.state === 'recover' && e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 340 && canAttack(w, e)) {
      e.ang = e.face; windup(w, e, 0.75);
      w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 442, w: 44, ang: e.ang, windup: e.dur, dmg: 0, visual: true });
      return;
    }
    if (d > 180) go(w, e, p.x, p.y, e.speed, dt); else { const s = e.id % 2 ? 1 : -1; go(w, e, e.x - (p.y - e.y) * s, e.y + (p.x - e.x) * s, e.speed * 0.7, dt); }
  },
  balbal(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') { if (e.t >= e.dur) { recover(e, 0.8, w.crng.range(1, 1.6)); halo(w, e); } return; }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 98 && canAttack(w, e)) {
      windup(w, e, 0.9);
      w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: 108, windup: e.dur, dmg: e.dmg, style: 'slam' });
      return;
    }
    if (d > 60) go(w, e, p.x, p.y, e.speed, dt);
  },
  albasti(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'vanish') {
      if (e.t > 0.35) e.hidden = true;
      if (e.t >= e.dur) {
        const a = w.crng.range(0, Math.PI * 2);
        e.x = p.x + cos(a) * 66; e.y = p.y + sin(a) * 66;
        collide(w.arena, e, e.r, true);
        e.hidden = false; e.px = e.x; e.py = e.y;
        e.face = e.ang = atan2(p.y - e.y, p.x - e.x);
        windup(w, e, 0.6);
        w.emit('teleport', e.x, e.y, { x2: e.x, y2: e.y, s: 'albasti' });
        w.hazard(e, { shape: 'cone', x: e.x, y: e.y, r: 104, ang: e.ang, arc: 2.1, windup: e.dur, dmg: e.dmg });
      }
      return;
    }
    if (e.state === 'windup') { if (e.t >= e.dur) { recover(e, 0.95, w.crng.range(1, 1.7)); halo(w, e); } return; }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; return; }
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (canAttack(w, e)) { e.state = 'vanish'; e.t = 0; e.dur = 0.9; w.attackers++; w.emit('teleport', e.x, e.y, { x2: e.x, y2: e.y, s: 'albasti' }); return; }
    if (d < 170) go(w, e, e.x - (p.x - e.x), e.y - (p.y - e.y), e.speed, dt); else { const s = e.id % 2 ? 1 : -1; go(w, e, e.x - (p.y - e.y) * s, e.y + (p.x - e.x) * s, e.speed * 0.8, dt); }
  },
  kuzgun(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    if (e.state === 'windup') { if (e.t >= e.dur) { e.state = 'charge'; e.t = 0; e.dur = 0.42; } return; }
    if (e.state === 'charge') {
      e.x += cos(e.ang) * 430 * dt; e.y += sin(e.ang) * 430 * dt; e.moving = true;
      w.bump(e.x, e.y, e.r, e.dmg, e.kind, e.ang);
      if (e.t >= e.dur) { recover(e, 0.3, w.crng.range(1.6, 3.4)); halo(w, e); }
      return;
    }
    if (e.state === 'recover') { if (e.t >= e.dur) e.state = 'move'; }
    e.ang += dt * (1.3 + (e.id % 5) * 0.12) * (e.id % 2 ? 1 : -1);
    const R = 104 + (e.id % 4) * 22;
    go(w, e, p.x + cos(e.ang + e.id) * R, p.y + sin(e.ang + e.id) * R, Math.min(e.speed, 60 + d), dt);
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (d < 170 && canAttack(w, e)) {
      e.ang = e.face; windup(w, e, 0.5);
      w.hazard(e, { shape: 'line', x: e.x, y: e.y, len: 180, w: 18, ang: e.ang, windup: e.dur, dmg: 0, visual: true });
    }
  },
  davulcu(w, e, dt) {
    const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (e.state === 'drum') {
      if (e.t >= e.dur) {
        e.state = 'move'; e.cd = 3.6;
        w.emit('drum', e.x, e.y, { v: 290 });
        for (const o of w.enemies) if (o.alive && o !== e && hyp(o.x - e.x, o.y - e.y) < 290) { o.maxShield = Math.max(o.maxShield, 18 * w.hpScale); o.shield = o.maxShield; }
      }
      return;
    }
    if (e.cd <= 0 && w.enemies.some((o) => o.alive && o !== e && hyp(o.x - e.x, o.y - e.y) < 290)) { e.state = 'drum'; e.t = 0; e.dur = 0.8; return; }
    if (d < 220) go(w, e, e.x - (p.x - e.x), e.y - (p.y - e.y), e.speed, dt);
    else if (d > 330) go(w, e, p.x, p.y, e.speed, dt);
  },
  yarik(w, e, _dt) {
    const p = w.player;
    e.face = atan2(p.y - e.y, p.x - e.x);
    if (e.state === 'vanish') {
      if (e.t > 0.3) e.hidden = true;
      if (e.t >= e.dur) { const s = freeSpot(w.arena, w.crng, p.x, p.y, 130, 260); e.x = e.px = s.x; e.y = e.py = s.y; e.hidden = false; e.state = 'move'; e.cd = 0.8; e.n = 0; }
      return;
    }
    if (e.state === 'windup') {
      if (e.t >= e.dur) {
        const n = e.elite ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const a = w.crng.range(0, 6.28), r = i === 0 ? 0 : w.crng.range(50, 115);
          const x = p.x + p.vx * 0.3 + cos(a) * r, y = p.y + p.vy * 0.3 + sin(a) * r;
          if (edgeDist(w.arena, x, y) < 10) continue;
          w.emit('lob', e.x, e.y, { x2: x, y2: y, v: 1 + i * 0.12, s: 'seed' });
          w.hazard(null, { shape: 'circle', x, y, r: 50, windup: 1 + i * 0.12, dmg: e.dmg, src: e.kind, style: 'seed' });
        }
        recover(e, 0.6, 1.9); e.n++; halo(w, e);
      }
      return;
    }
    // yer değiştirirken de saldıran sayılır; sıra doluysa bekler
    if (e.state === 'recover') { if (e.t >= e.dur) { if (e.n < 2) e.state = 'move'; else if (w.attackers < cap(w)) { e.state = 'vanish'; e.t = 0; e.dur = 1.1; w.attackers++; } } return; }
    if (canAttack(w, e)) windup(w, e, 0.55);
  },
};

/** "Halka saçan" Ustaların ek yeteneği. */
function halo(w: World, e: Enemy): void {
  if (e.trait !== 'halka') return;
  const off = w.crng.range(0, 1);
  w.hazard(e, { shape: 'circle', x: e.x, y: e.y, r: 34, windup: 0.5, dmg: e.dmg * 0.8, then: () => { for (let i = 0; i < 8; i++) w.enemyShot(e, 'ember', off + (i / 8) * Math.PI * 2, 135, 9, e.dmg * 0.7); } });
}
export const faceTo = (e: Enemy, x: number, y: number, k: number): void => { e.face += angDiff(atan2(y - e.y, x - e.x), e.face) * k; };
