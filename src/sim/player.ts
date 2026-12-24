import { TUNE } from '../data/tuning';
import { WEAPONS, type ComboStep } from '../data/weapons';
import { angDiff, targetable } from './combat';
import { burst, shoot } from './effects';
import { collide, inPit } from './rooms';
import { bindStars, starFocus, starShot } from './stars';
import type { CastCtx, Enemy, Input, Player } from './types';
import type { World } from './world';

const T = TUNE.player;

export function makePlayer(): Player {
  return {
    x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, face: -Math.PI / 2, r: T.r, hp: T.hp, maxHp: T.hp, shield: 0, shieldT: 0,
    act: 'none', actT: 0, actHit: false, step: 0, comboT: 0, aim: 0, actDur: 0, chargeV: 0, spinTick: 0, swingId: 0, lungeX: 0, lungeY: 0, castX: 0, castY: 0,
    dashT: 0, dashAng: 0, dashX: 0, dashY: 0, dashCharges: T.dashCharges, dashRe: 0, dashSpeed: 0, dashHit: [],
    iframes: 0, specialCd: 0, specialMax: 1, gauge: 0, suretT: 0, suretGod: null,
    bufAtk: 0, bufDash: 0, bufSpec: 0, bufUlt: 0, perfectReady: false, perfectSwing: false,
    combo: 0, comboHitT: 0, hitCount: 0, atkBuffT: 0, atkBuff: 0, hurtT: 0, moving: false, walked: 0, slowWorldT: 0,
  };
}

const ranged = (w: World): boolean => !!WEAPONS[w.cfg.weapon].ranged;
/** Nişan yardımı: önce yön konisi, boşsa menzildeki en yakın düşman. Uzaktan vuran silah ekranın dışına nişan almaz. */
export function pickTarget(w: World, mx: number, my: number, range: number): Enemy | null {
  const p = w.player;
  const far = ranged(w), has = Math.hypot(mx, my) > 0.25, a = Math.atan2(my, mx);
  let cone: Enemy | null = null, cd = Infinity, near: Enemy | null = null, nd = Infinity;
  for (const e of w.enemies) {
    if (!targetable(e) || (far && (Math.abs(e.x - p.x) > w.view.hw + e.r || Math.abs(e.y - p.y) > w.view.hh + e.r))) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
    if (d < nd && d < range) { nd = d; near = e; }
    if (has && d < range * (far ? 1 : 1.25) && d < cd && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), a)) <= T.aimCone / 2) { cd = d; cone = e; }
  }
  return cone ?? near;
}

export const comboLen = (w: World): number => WEAPONS[w.cfg.weapon].combo.length + (w.charms.has('k_dortlu') ? 1 : 0);
const RIFT: ComboStep = { dmg: 62, wind: 0.16, act: 0.12, rec: 0.3, range: 210, arc: 0, lunge: 20, knock: 420, heavy: true, shape: 'line', off: 0 };
export function comboStep(w: World, i: number): ComboStep {
  const c = WEAPONS[w.cfg.weapon].combo;
  return i < c.length ? c[i]! : RIFT;
}
const attackSpeed = (w: World): number => 1 + T.haste + w.frenzy * TUNE.streak.atk + w.stats.atkSpeed + (w.player.atkBuffT > 0 ? w.player.atkBuff : 0) + (w.player.suretT > 0 ? 0.15 : 0);
export const reach = (w: World): number => (w.charms.has('k_uzun') ? 1.35 : 1) * (w.player.suretT > 0 ? 1.2 : 1);

export function updatePlayer(w: World, inp: Input, dt: number): void {
  const p = w.player;
  const free = w.phase !== 'bossIntro' && w.phase !== 'transit' && w.phase !== 'dead';
  const mag = Math.min(1, Math.hypot(inp.mx, inp.my));
  const mx = free ? inp.mx : 0, my = free ? inp.my : 0;

  p.iframes = Math.max(0, p.iframes - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.specialCd = Math.max(0, p.specialCd - dt);
  p.atkBuffT = Math.max(0, p.atkBuffT - dt);
  p.slowWorldT = Math.max(0, p.slowWorldT - dt);
  p.comboT = Math.max(0, p.comboT - dt);
  if (p.act === 'none' && p.comboT <= 0) p.step = 0;
  if (p.comboHitT > 0) { p.comboHitT -= dt; if (p.comboHitT <= 0) p.combo = 0; }
  if (p.shieldT > 0) {
    p.shieldT -= dt;
    if (p.shieldT <= 0 && p.shield > 0) { p.shield = 0; for (const h of w.hooks.onShieldEnd) h.fn(w, h.inst); }
  }
  if (p.suretT > 0) { p.suretT -= dt; if (p.suretT <= 0) { w.emit('suretEnd', p.x, p.y, { s: p.suretGod ?? '' }); p.suretGod = null; } }
  if (p.dashCharges < w.stats.dashCharges) {
    p.dashRe += dt;
    if (p.dashRe >= T.dashRecharge) { p.dashRe = 0; p.dashCharges++; }
  } else p.dashRe = 0;

  if (free) {
    if (p.bufDash > 0 && p.dashCharges > 0 && p.dashT <= 0.04) startDash(w, mag > 0.2 ? Math.atan2(my, mx) : p.face);
    if (p.dashT <= 0) {
      if (p.bufUlt > 0 && p.gauge >= 1 && p.act !== 'ult') startUlt(w);
      else if (p.bufSpec > 0 && p.act === 'none' && p.specialCd <= 0) startSpecial(w, mx, my);
      else if (p.act === 'none' && (p.bufAtk > 0 || inp.attack)) startAttack(w, mx, my);
    }
  }
  p.bufAtk -= dt; p.bufDash -= dt; p.bufSpec -= dt; p.bufUlt -= dt;

  if (p.dashT > 0) stepDash(w, dt);
  else {
    let k = 1;
    if (p.act === 'attack') k = WEAPONS[w.cfg.weapon].moveMul;
    else if (p.act === 'special') k = 0.55;
    else if (p.act === 'charge') k = 0.55;
    else if (p.act === 'spin') k = 0.85;
    else if (p.act === 'ult') k = 0.15;
    const sp = T.speed * (1 + w.stats.moveSpeed + w.frenzy * TUNE.streak.move) * (p.suretT > 0 ? 1.12 : 1) * k;
    const tx = mx * sp, ty = my * sp;
    const acc = 1 - Math.exp(-dt * (mag > 0.1 ? 18 : 14));
    p.vx += (tx - p.vx) * acc; p.vy += (ty - p.vy) * acc;
    p.moving = mag > 0.15 && free;
    if (p.moving && p.act === 'none') p.face = Math.atan2(my, mx);
    p.x += (p.vx + p.lungeX) * dt; p.y += (p.vy + p.lungeY) * dt;
    const ld = Math.exp(-dt * 13); p.lungeX *= ld; p.lungeY *= ld;
    p.walked += Math.hypot(p.vx, p.vy) * dt;
    separate(w, p);
    collide(w.arena, p, p.r, true);
  }
  stepAct(w, inp, dt, mx, my);
}

function separate(w: World, p: Player): void {
  w.query(p.x, p.y, p.r * 0.6, (e) => {
    if (e.flying || e.dummy) return;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, m = e.r + p.r * 0.6;
    if (d < m) { const k = (m - d) * (e.boss ? 1 : 0.5); p.x += (dx / d) * k; p.y += (dy / d) * k; }
  });
}

function startDash(w: World, ang: number): void {
  const p = w.player;
  p.bufDash = 0;
  p.dashCharges--;
  p.act = 'none'; p.lungeX = p.lungeY = 0;
  const x0 = p.x, y0 = p.y;
  if (w.phase === 'fight' && w.threatWithin(TUNE.perfect.window * (1 + w.stats.perfect))) {
    p.perfectReady = true;
    w.slow(TUNE.perfect.slow, TUNE.perfect.slowScale);
    w.run.perfects++;
    w.emit('perfectDodge', p.x, p.y, { dir: ang });
    for (const h of w.hooks.onPerfect) h.fn(w, h.inst);
  }
  p.dashT = T.dashTime; p.dashAng = ang; p.face = ang; p.dashX = x0; p.dashY = y0; p.dashHit.length = 0;
  p.dashSpeed = T.dashDist / T.dashTime;
  w.emit('dash', p.x, p.y, { dir: ang });
  for (const h of w.hooks.onDashStart) h.fn(w, h.inst, { x0, y0, x: p.x, y: p.y, ang });
}

function stepDash(w: World, dt: number): void {
  const p = w.player;
  p.dashT -= dt;
  p.x += Math.cos(p.dashAng) * p.dashSpeed * dt; p.y += Math.sin(p.dashAng) * p.dashSpeed * dt;
  p.vx = Math.cos(p.dashAng) * T.speed; p.vy = Math.sin(p.dashAng) * T.speed;
  collide(w.arena, p, p.r, false);
  if (w.hooks.onDashPass.length) w.query(p.x, p.y, p.r + 14, (e) => {
    if (p.dashHit.includes(e.id)) return;
    p.dashHit.push(e.id);
    for (const h of w.hooks.onDashPass) h.fn(w, h.inst, e);
  });
  if (p.dashT <= 0) {
    // çukurun üstünde biterse karşıya kadar sürer
    if (inPit(w.arena, p.x, p.y) && p.dashT > -0.3) { p.dashT = dt * 0.5; return; }
    p.dashT = 0;
    collide(w.arena, p, p.r, true);
    for (const h of w.hooks.onDashEnd) h.fn(w, h.inst, { x0: p.dashX, y0: p.dashY, x: p.x, y: p.y, ang: p.dashAng });
  }
}

function consumePerfect(p: Player): void { p.perfectSwing = p.perfectReady; p.perfectReady = false; }

function startAttack(w: World, mx: number, my: number): void {
  const p = w.player;
  p.bufAtk = 0;
  if (p.step >= comboLen(w)) p.step = 0;
  const st = comboStep(w, p.step);
  const far = ranged(w), t = pickTarget(w, mx, my, st.range * reach(w) + (far ? 0 : 110));
  if (t) p.face = Math.atan2(t.y - p.y, t.x - p.x);
  else if (Math.hypot(mx, my) > 0.2) p.face = Math.atan2(my, mx);
  p.aim = p.face;
  const gap = t ? Math.max(0, Math.hypot(t.x - p.x, t.y - p.y) - t.r - p.r - 10) : 40;
  const lunge = far ? st.lunge : Math.min(gap, st.lunge + (t && gap > st.range * 0.7 ? 34 : 0));
  p.lungeX = Math.cos(p.aim) * lunge * 13; p.lungeY = Math.sin(p.aim) * lunge * 13;
  p.act = 'attack'; p.actT = 0; p.actHit = false;
  p.actDur = (st.wind + st.act + st.rec) / attackSpeed(w);
  consumePerfect(p);
}

/** Vuruşu verilen noktadan uygular; ikiz ve gölge de bunu kullanır. */
export function swing(w: World, x: number, y: number, ang: number, idx: number, mul: number, depth: number, src: 'attack' | 'shadow'): void {
  const st = comboStep(w, idx), R = st.range * reach(w), fin = idx === comboLen(w) - 1;
  const cx = x + Math.cos(ang) * st.off, cy = y + Math.sin(ang) * st.off;
  w.emit('swing', cx, cy, { dir: ang, v: R, x2: st.arc, s: st.shape, flag: fin, heavy: st.heavy, id: src === 'shadow' ? 1 : 0, y2: idx });
  if (st.shape === 'shot') { starShot(w, x, y, ang, idx, st.dmg, R, mul, depth, src); return; }
  const tip = w.charms.has('k_uzun');
  const apply = (e: Enemy) => {
    let m = mul;
    if (tip && Math.hypot(e.x - x, e.y - y) - e.r * 0.5 > R * 0.55) m *= 1.5;
    w.hit(e, st.dmg, { depth, src, dir: st.shape === 'circle' ? Math.atan2(e.y - cy, e.x - cx) : ang, knock: st.knock, heavy: st.heavy, finisher: fin, mul: m });
    if (w.charms.has('g_carpma') && !e.boss && e.mass < 50) { e.thrown = 0.45; e.thrownHit.length = 0; e.kx += Math.cos(ang) * 420; e.ky += Math.sin(ang) * 420; }
  };
  if (st.shape === 'line') {
    const c = Math.cos(ang), s = Math.sin(ang);
    w.query(x + c * R * 0.5, y + s * R * 0.5, R * 0.55, (e) => {
      const dx = e.x - x, dy = e.y - y, u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c);
      if (u > -10 && u < R + e.r && v < 30 + e.r) apply(e);
    });
  } else w.query(cx, cy, R, (e) => {
    if (st.shape === 'arc') {
      const d = Math.hypot(e.x - x, e.y - y);
      const slack = Math.atan2(e.r, Math.max(d, 1));
      if (d > e.r + 12 && Math.abs(angDiff(Math.atan2(e.y - y, e.x - x), ang)) > st.arc / 2 + slack) return;
    }
    apply(e);
  });
}

function strikeNow(w: World): void {
  const p = w.player;
  const st = comboStep(w, p.step), fin = p.step === comboLen(w) - 1;
  const mul = p.perfectSwing ? TUNE.perfect.mult : 1;
  p.swingId++;
  if (fin && w.charms.has('h_isin')) {
    const t = pickTarget(w, Math.cos(p.aim), Math.sin(p.aim), 230);
    if (t) {
      w.emit('teleport', p.x, p.y, { x2: t.x, y2: t.y, s: 'yula' });
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      p.x = t.x + Math.cos(a) * (t.r + 26); p.y = t.y + Math.sin(a) * (t.r + 26);
      collide(w.arena, p, p.r, true);
      p.aim = p.face = Math.atan2(t.y - p.y, t.x - p.x); p.lungeX = p.lungeY = 0;
      swing(w, p.x, p.y, p.aim, p.step, mul * 1.6, 0, 'attack');
    } else swing(w, p.x, p.y, p.aim, p.step, mul, 0, 'attack');
  } else swing(w, p.x, p.y, p.aim, p.step, mul, 0, 'attack');
  const cast = { x: p.x, y: p.y, ang: p.aim, finisher: fin, r: st.range };
  for (const h of w.hooks.onSwing) h.fn(w, h.inst, cast);
  if (fin && w.charms.has('k_hilal')) shoot(w, 'crescent', p.x + Math.cos(p.aim) * 30, p.y + Math.sin(p.aim) * 30, p.aim, 520, 44, 26 * mul, 200 / 520, 1, 'charm');
  if (fin && w.charms.has('g_yarik')) {
    const a = p.aim, x = p.x, y = p.y;
    for (let k = 1; k <= 3; k++) {
      const fx = x + Math.cos(a) * (60 + k * 62), fy = y + Math.sin(a) * (60 + k * 62);
      w.emit('fissure', fx, fy, { dir: a, v: k });
      w.later(0.12 + k * 0.13, 1, () => burst(w, fx, fy, 62, 34, 1, 'charm', 'quake', { depth: 1, src: 'charm', knock: 260, heavy: true }));
    }
  }
  if (w.charms.has('h_ikiz') && p.swingId % 3 === 0) { const s = p.step, a = p.aim; w.later(0.09, 1, () => swing(w, p.x, p.y, a, s, mul, 1, 'shadow')); }
  if (w.bargains.has('golge')) {
    const s = p.step;
    w.later(0.16, 1, () => {
      const t = w.nearest(w.twin.x, w.twin.y, ranged(w) ? st.range : 190);
      w.twin.ang = t ? Math.atan2(t.y - w.twin.y, t.x - w.twin.x) : p.face; w.twin.swing = 0.22;
      swing(w, w.twin.x, w.twin.y, w.twin.ang, s, 0.35, 1, 'shadow');
    });
  }
}

function stepAct(w: World, inp: Input, dt: number, mx: number, my: number): void {
  const p = w.player;
  if (p.act === 'none') return;
  p.actT += dt;
  const sp = WEAPONS[w.cfg.weapon].special;
  switch (p.act) {
    case 'attack': {
      const st = comboStep(w, p.step), k = attackSpeed(w);
      if (!p.actHit && p.actT >= st.wind / k) { p.actHit = true; strikeNow(w); }
      if (p.actT >= p.actDur) { p.act = 'none'; p.step = (p.step + 1) % comboLen(w); p.comboT = T.comboReset; }
      return;
    }
    case 'ult': if (p.actT >= 0.4) p.act = 'none'; return;
    case 'special':
      if (!p.actHit && p.actT >= sp.wind) { p.actHit = true; castSpecial(w); }
      if (p.actT >= p.actDur) p.act = 'none';
      return;
    case 'spin': {
      p.spinTick -= dt;
      if (p.spinTick <= 0) { p.spinTick = 0.2; spinHit(w, 15, false); }
      if ((!inp.special && p.actT > 0.3) || p.actT > 2.6) { p.act = 'none'; setCd(w, sp.cd); }
      return;
    }
    case 'charge': {
      p.chargeV = Math.min(1, p.actT / 0.95);
      if (Math.hypot(mx, my) > 0.25) p.face = p.aim = Math.atan2(my, mx);
      if (w.charms.has('g_kalkan')) w.reflectAround(p.x, p.y, 46);
      if ((!inp.special && p.actT > 0.12) || p.actT > 2.4) { quake(w); p.act = 'special'; p.actT = 0; p.actHit = true; p.actDur = 0.26; setCd(w, sp.cd); }
      return;
    }
  }
}

function setCd(w: World, cd: number): void { w.player.specialCd = w.player.specialMax = cd; }
const castAt = (w: World, at?: { x: number; y: number }): CastCtx => ({ x: at?.x ?? w.player.x, y: at?.y ?? w.player.y, ang: w.player.aim, finisher: false, r: WEAPONS[w.cfg.weapon].special.r, far: !!at });
/** Asanın lütufları oyuncunun değil, takımyıldızın üstünde çalışır. */
const focus = (w: World): { x: number; y: number } | undefined => (w.cfg.weapon === 'asa' ? starFocus(w) : undefined);

function startSpecial(w: World, mx: number, my: number): void {
  const p = w.player, sp = WEAPONS[w.cfg.weapon].special;
  p.bufSpec = 0;
  const t = pickTarget(w, mx, my, sp.r + 60);
  if (t) p.face = Math.atan2(t.y - p.y, t.x - p.x); else if (Math.hypot(mx, my) > 0.2) p.face = Math.atan2(my, mx);
  p.aim = p.face; p.actT = 0; p.actHit = false; p.chargeV = 0;
  p.castX = t ? t.x : p.x + Math.cos(p.aim) * 170; p.castY = t ? t.y : p.y + Math.sin(p.aim) * 170;
  if (w.cfg.weapon === 'gurz') { p.act = 'charge'; w.emit('charge', p.x, p.y); return; }
  consumePerfect(p);
  for (const h of w.hooks.onSpecialPre) h.fn(w, h.inst, castAt(w, focus(w)));
  if (w.cfg.weapon === 'kilic' && w.charms.has('k_donus')) {
    p.act = 'spin'; p.spinTick = sp.wind;
    for (const h of w.hooks.onSpecial) h.fn(w, h.inst, castAt(w));
    return;
  }
  p.act = 'special'; p.actDur = w.cfg.weapon === 'kilic' ? 0.36 : 0.24;
}

function spinHit(w: World, dmg: number, heavy: boolean): void {
  const p = w.player, R = WEAPONS.kilic.special.r * reach(w), mul = p.perfectSwing ? TUNE.perfect.mult : 1;
  p.perfectSwing = false;
  w.emit('spin', p.x, p.y, { v: R, dir: p.aim, heavy });
  w.query(p.x, p.y, R, (e) => w.hit(e, dmg, { depth: 0, src: 'special', dir: Math.atan2(e.y - p.y, e.x - p.x), knock: heavy ? 300 : 90, heavy, mul }));
}

function castSpecial(w: World): void {
  const p = w.player, sp = WEAPONS[w.cfg.weapon].special;
  let at: { x: number; y: number } | undefined;
  if (w.cfg.weapon === 'kilic') { spinHit(w, sp.dmg, true); setCd(w, sp.cd); }
  else if (w.cfg.weapon === 'asa') { at = bindStars(w, p.perfectSwing ? TUNE.perfect.mult : 1); p.perfectSwing = false; setCd(w, sp.cd); }
  else {
    const mul = p.perfectSwing ? TUNE.perfect.mult : 1;
    p.perfectSwing = false;
    if (w.charms.has('h_yerde') && w.daggersOut() >= 6) { w.recallDaggers(); setCd(w, sp.cd); }
    else {
      for (const o of [-0.09, 0.09]) {
        const d = shoot(w, 'dagger', p.x, p.y, p.aim + o, 720, 15, sp.dmg, 9, 0, 'special');
        d.mul = mul; d.stay = w.charms.has('h_yerde'); d.bounce = w.charms.has('h_sekme') ? 4 : 0; d.state = 0;
      }
      w.emit('throw', p.x, p.y, { dir: p.aim });
      setCd(w, d2cd(w, sp.cd));
    }
  }
  for (const h of w.hooks.onSpecial) h.fn(w, h.inst, castAt(w, at));
}
const d2cd = (w: World, cd: number): number => (w.charms.has('h_yerde') ? 0.4 : cd);

function quake(w: World): void {
  const p = w.player, c = p.chargeV;
  consumePerfect(p);
  for (const h of w.hooks.onSpecialPre) h.fn(w, h.inst, castAt(w));
  const R = (90 + 85 * c) * reach(w), dmg = 30 + 50 * c, mul = p.perfectSwing ? TUNE.perfect.mult : 1;
  p.perfectSwing = false;
  const wave = (k: number, r: number) => {
    w.emit('quake', p.x, p.y, { v: r, heavy: c > 0.6 && k === 1 });
    w.query(p.x, p.y, r, (e) => w.hit(e, dmg * k, { depth: 0, src: 'special', dir: Math.atan2(e.y - p.y, e.x - p.x), knock: 380, heavy: k === 1, mul }));
  };
  wave(1, R);
  if (w.charms.has('g_dalga')) { w.later(0.2, 0, () => wave(0.7, R * 1.4)); w.later(0.4, 0, () => wave(0.55, R * 1.85)); }
  for (const h of w.hooks.onSpecial) h.fn(w, h.inst, castAt(w));
}

function startUlt(w: World): void {
  const p = w.player;
  p.bufUlt = 0; p.gauge = 0; p.act = 'ult'; p.actT = 0; p.iframes = Math.max(p.iframes, 0.7);
  const god = w.slotGod('ult');
  w.emit('ult', p.x, p.y, { s: god ?? 'davul', v: TUNE.ult.r });
  if (god) for (const h of w.hooks.onUlt) h.fn(w, h.inst);
  else burst(w, p.x, p.y, TUNE.ult.r, TUNE.ult.dmg, 0, 'ult', 'drum', { depth: 0, src: 'ult', heavy: true, knock: 420 });
  const sg = w.suretGod();
  if (sg) { p.suretT = TUNE.suret.dur; p.suretGod = sg; w.emit('suret', p.x, p.y, { s: sg }); }
}
