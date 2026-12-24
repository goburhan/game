import { BOON_BY_ID } from '../data/boons';
import { BARGAINS } from '../data/bargains';
import { ENEMIES } from '../data/enemies';
import { FUSION_BY_ID, ankaWave } from '../data/fusions';
import { PREVIEW_LAYOUT, REGIONS, SPRING_LAYOUT, VENT_NAMES } from '../data/regions';
import { GOD_IDS } from '../data/gods';
import { TUNE } from '../data/tuning';
import { CHARMS } from '../data/weapons';
import { hitEnemy, killEnemy, targetable } from './combat';
import { applyBurn, applyChill, freeze } from './effects';
import { updateEnemies } from './enemies';
import type { EventExtra, EventType, GameEvent } from './events';
import { Grid } from './grid';
import { threat, turnBack, updateBirds, updateHazards, updateProjs, updateZones } from './objects';
import { updateStars } from './stars';
import { boonCard, godCount, makeOffer } from './offers';
import { makePlayer, updatePlayer } from './player';
import { Rng } from './rng';
import { buildArena, buildWaves, collide, edgeDist, freeSpot, indexOf, placeDoors, regionOf, rollDoors, rollGods } from './rooms';
import type {
  Arena, Bird, Card, Door, Enemy, EnemyKind, GodId, Hazard, HitOpts, Hooks, Input, Inst, Offer, OfferReq, Phase, Pickup,
  Player, PowerDef, Proj, ProjKind, Rarity, RewardKind, RunConfig, RunSave, RunStats, SavedInst, Slot, Stats, Zone,
} from './types';

type HookList = { [K in keyof Hooks]-?: { fn: NonNullable<Hooks[K]>; inst: Inst }[] };
const HOOK_KEYS: (keyof Hooks)[] = ['onHit', 'onKill', 'onAnyKill', 'onSwing', 'onSpecialPre', 'onSpecial', 'onDashStart', 'onDashEnd', 'onDashPass', 'onUlt', 'onPerfect', 'onTick', 'onBurn', 'onBirdHit', 'onShieldEnd', 'onRoom', 'onFatal', 'dmgBonus', 'critBonus'];
const CHARM_DEF = Object.fromEntries(CHARMS.map((c) => [c.id, c]));
const BARGAIN_DEF = Object.fromEntries(BARGAINS.map((c) => [c.id, c]));

export const baseStats = (): Stats => ({
  dmg: 0, crit: TUNE.player.crit, atkSpeed: 0, moveSpeed: 0, dashCharges: TUNE.player.dashCharges,
  birdCap: TUNE.bird.cap, birdDmg: 0, burnCap: TUNE.burn.cap, burnDur: 1, burnRate: 0,
  freezeNeed: TUNE.chill.need, freezeDur: 1, freezeImm: TUNE.chill.immune, chain: 0, lightDmg: 0,
  chillAtk: 0, chillMove: 0, perfect: 0,
});
export const newRunStats = (): RunStats => ({ time: 0, kills: 0, maxHit: 0, maxCombo: 0, killer: '', perfects: 0, shadowBeaten: false, rooms: 0 });

export class World {
  cfg: RunConfig;
  rng: Rng; crng: Rng;
  tick = 0; time = 0;
  phase: Phase = 'intro'; phaseT = 0;
  room = 1; stage: 'room' | 'spring' | 'boss' = 'room';
  reward: RewardKind = 'boon'; rewardGod: GodId | null = null;
  gods: GodId[] = [];
  arena!: Arena; layout = -1;
  player: Player = makePlayer();
  enemies: Enemy[] = []; projs: Proj[] = []; hazards: Hazard[] = []; zones: Zone[] = []; birds: Bird[] = [];
  doors: Door[] = []; orb: Pickup | null = null; springAt: { x: number; y: number; used: boolean } | null = null;
  boons: Inst[] = []; fusions: Inst[] = []; charms = new Set<string>(); bargains = new Set<string>();
  bargainInst: Inst[] = [];
  stats: Stats = baseStats(); hooks: HookList;
  run: RunStats = newRunStats();
  events: GameEvent[] = [];
  offer: Offer | null = null; offerReq: OfferReq | null = null; pending: OfferReq[] = [];
  pity = 0; rerolls = 0; ember = 0; charmTaken = false; revives = 0; ankaRegion = -1; shadowDone = false;
  waves: EnemyKind[][] = []; waveI = 0; waveT = 0; eliteLeft = 0;
  attackers = 0; hpScale = 1; dmgScale = 1; enemyDmg = 1; enemySpeed = 1; roomHp = 1;
  freeze = 0; stopBudget: number = TUNE.hitstop.budget; slowT = 0; slowScale = 1;
  immortal = false; lastHurt = '';
  streak = 0; streakT = 0; addT = 0;
  drops: { x: number; y: number; t: number; v: number }[] = [];
  /** Kam asasının yere bıraktığı yıldızlar, düşüş sırasıyla. */
  stars: { x: number; y: number; t: number }[] = []; starN = 0; orbitA = 0; orbitT = 0;
  edge = 0; edgeTo = 0; edgeTick = 0; dark = 0; blizzard = 0;
  twin = { x: 0, y: 0, px: 0, py: 0, ang: 0, swing: 0 };
  view = { x: 0, y: 0, hw: 230, hh: 420 };
  tasteGauge = 0; tasteT = 0; ventT: number[] = [];
  boss: Enemy | null = null;
  snapshot: RunSave | null = null; begun = false; pickLog: string[] = [];
  lastPick: Card | null = null;
  previewMode = false;
  fxProcessed = 0;
  private grid = new Grid();
  private nextId = 1;
  private pool: Enemy[] = [];
  private queue: { depth: number; fn: () => void }[] = [];
  private timers: { t: number; depth: number; fn: () => void }[] = [];
  private fading: { to: Door | null } = { to: null };

  constructor(cfg: RunConfig, save?: RunSave) {
    this.cfg = cfg;
    this.rng = new Rng(cfg.seed); this.crng = new Rng(cfg.seed ^ 0x9e3779b9);
    this.hooks = this.emptyHooks();
    if (save) this.restore(save);
    else {
      this.gods = rollGods(this.rng);
      this.rerolls = TUNE.rerolls + cfg.meta.rerolls;
      this.revives = cfg.meta.revive;
      this.rewardGod = this.rng.pick(this.gods);
      this.recompute();
      this.player.hp = this.player.maxHp;
    }
  }
  static load(save: RunSave): World { return new World(save.cfg, save); }
  /** Yapıcıdan sonra bir kez çağrılır. */
  begin(): void { this.enterRoom(); }

  // ───────── yardımcılar
  get region(): number { return regionOf(this.room); }
  get idx(): number { return indexOf(this.room); }
  get timeScale(): number { return this.slowT > 0 ? this.slowScale : 1; }
  /** 0–1: üst üste öldürmelerin verdiği hız. */
  get frenzy(): number { return Math.min(1, this.streak / TUNE.streak.full); }
  get worldRate(): number { return this.player.slowWorldT > 0 ? 0.3 : 1; }

  emit(type: EventType, x: number, y: number, o?: EventExtra): void {
    if (this.events.length > 3000) this.events.length = 0;
    this.events.push({ type, x, y, dir: o?.dir ?? 0, v: o?.v ?? 0, x2: o?.x2 ?? 0, y2: o?.y2 ?? 0, id: o?.id ?? 0, s: o?.s ?? '', flag: o?.flag ?? false, heavy: o?.heavy ?? false });
  }
  /** Yeni etkiyi kuyruğa koyar; derinlik sınırını aşan etki doğmaz. */
  fx(depth: number, fn: () => void): void { if (depth <= TUNE.fx.maxDepth) this.queue.push({ depth, fn }); }
  later(t: number, depth: number, fn: () => void): void { if (depth <= TUNE.fx.maxDepth) this.timers.push({ t, depth, fn }); }
  hit(e: Enemy, dmg: number, o: HitOpts): number { return hitEnemy(this, e, dmg, o); }
  query(x: number, y: number, r: number, cb: (e: Enemy) => void): void { this.grid.query(x, y, r, cb); }
  nearest(x: number, y: number, r: number, ok?: (e: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null, bd = r;
    for (const e of this.enemies) {
      if (!targetable(e)) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd && (!ok || ok(e))) { bd = d; best = e; }
    }
    return best;
  }
  onScreen(x: number, y: number, pad: number): boolean { const v = this.view; return Math.abs(x - v.x) < v.hw + pad && Math.abs(y - v.y) < v.hh + pad; }
  hitstop(t: number): void {
    const add = Math.min(t, this.stopBudget) - this.freeze;
    if (add > 0) { this.freeze += add; this.stopBudget -= add; }
  }
  slow(t: number, k: number): void { this.slowT = Math.max(this.slowT, t); this.slowScale = k; }
  heal(n: number): void {
    const p = this.player; if (p.hp <= 0) return;
    if (this.cfg.cile === 3 || this.cfg.cile === 5) n *= 0.5;
    const b = p.hp; p.hp = Math.min(p.maxHp, p.hp + n);
    if (p.hp - b > 0.4) this.emit('heal', p.x, p.y, { v: p.hp - b });
  }
  addGauge(d: number): void {
    const p = this.player, b = p.gauge;
    p.gauge = Math.min(1, b + (d / this.roomHp) * (this.stage === 'boss' ? TUNE.ult.perBoss : TUNE.ult.perRoom));
    if (b < 1 && p.gauge >= 1) this.emit('ultReady', p.x, p.y);
  }
  say(text: string): void { this.emit('bossSay', this.boss?.x ?? 0, this.boss?.y ?? 0, { s: text }); }
  threatWithin(t: number): boolean { return threat(this, t); }
  mainGod(): GodId | null {
    let g: GodId | null = null, n = 0;
    for (const k of GOD_IDS) { const c = godCount(this, k); if (c > n) { n = c; g = k; } }
    return g;
  }
  suretGod(): GodId | null { const g = this.mainGod(); return g && godCount(this, g) >= TUNE.suret.need ? g : null; }
  godCount(g: GodId): number { return godCount(this, g); }
  slotBoon(s: Slot): Inst | undefined { return this.boons.find((b) => BOON_BY_ID[b.id]!.slot === s); }
  slotGod(s: Slot): GodId | null { const b = this.slotBoon(s); return b ? BOON_BY_ID[b.id]!.god : null; }

  // ───────── havuzlar
  newProj(): Proj {
    let p = this.projs.find((q) => !q.active);
    if (!p) { p = { hitIds: [] as number[] } as Proj; this.projs.push(p); }
    p.active = true; p.hostile = false; p.age = 0; p.hitIds.length = 0; p.homing = 0; p.src = ''; p.chill = 0; p.state = 0; p.bounce = 0; p.mul = 1; p.stay = false; p.pierce = 0;
    return p;
  }
  newZone(): Zone { let z = this.zones.find((q) => !q.active); if (!z) { z = {} as Zone; this.zones.push(z); } z.active = true; return z; }
  enemyShot(e: Enemy, kind: ProjKind, ang: number, speed: number, r: number, dmg: number): Proj {
    const q = this.newProj();
    q.kind = kind; q.hostile = true; q.x = q.px = e.x + Math.cos(ang) * e.r; q.y = q.py = e.y + Math.sin(ang) * e.r;
    q.vx = Math.cos(ang) * speed; q.vy = Math.sin(ang) * speed; q.ang = ang; q.r = r; q.dmg = dmg; q.life = 6; q.depth = 0; q.src = e.kind; q.dsrc = 'other';
    this.emit('shoot', e.x, e.y, { dir: ang, s: kind });
    return q;
  }
  /** Tehlike alanı açar. Haber verme süresi hiçbir zaman en alt sınırın altına inmez. */
  hazard(owner: Enemy | null, o: Partial<Hazard> & Pick<Hazard, 'shape' | 'x' | 'y' | 'windup' | 'dmg'>): Hazard {
    let h = this.hazards.find((q) => !q.active);
    if (!h) { h = {} as Hazard; this.hazards.push(h); }
    Object.assign(h, { active: true, r: 60, r2: 0, ang: 0, arc: 1, len: 100, w: 20, t: 0, linger: 0, struck: false, hit: false, owner: owner ? owner.id : 0, bound: !!owner, src: owner ? owner.kind : 'other', visual: false, style: '', gap: 0, gapW: 0, spin: 0, then: null }, o);
    h.windup = Math.max(TUNE.minTelegraph, h.windup);
    return h;
  }
  cancelAttack(e: Enemy): void {
    for (const h of this.hazards) if (h.active && h.owner === e.id && (!h.struck || h.linger > 0)) h.active = false;
    if (!e.boss && (e.state === 'windup' || e.state === 'charge')) { e.state = 'move'; e.cd = Math.max(e.cd, 0.7); }
  }
  clearHostile(): void { for (const h of this.hazards) h.active = false; for (const p of this.projs) if (p.hostile) p.active = false; }
  daggersOut(): number { let n = 0; for (const p of this.projs) if (p.active && p.kind === 'dagger') n++; return n; }
  recallDaggers(): void {
    this.emit('recall', this.player.x, this.player.y);
    for (const p of this.projs) if (p.active && p.kind === 'dagger') { turnBack(p); p.dmg = 22; p.stay = false; }
  }
  reflectAround(x: number, y: number, r: number): void {
    for (const p of this.projs) if (p.active && p.hostile && Math.hypot(p.x - x, p.y - y) < r + p.r) {
      p.hostile = false; p.vx *= -2.4; p.vy *= -2.4; p.ang += Math.PI; p.dmg = 30; p.depth = 1; p.dsrc = 'charm'; p.life = 2; p.pierce = 1; p.homing = 4;
      this.emit('reflect', p.x, p.y);
    }
  }
  addBird(kind: 'kus' | 'buz', life = 26, pow = 1, phase = 0): void {
    const temp = life < 26;
    if (!temp) {
      let n = 0, old: Bird | null = null;
      for (const b of this.birds) if (b.active && !b.temp) { n++; if (!old || b.life < old.life) old = b; }
      if (n >= this.stats.birdCap) { if (old) old.life = life; return; }
    } else { let n = 0; for (const b of this.birds) if (b.active) n++; if (n >= 32) return; }
    let b = this.birds.find((q) => !q.active);
    if (!b) { b = { hitIds: [] as number[] } as Bird; this.birds.push(b); }
    const p = this.player;
    Object.assign(b, { active: true, kind, x: p.x, y: p.y, px: p.x, py: p.y, ang: phase ? phase * 6.283 : this.crng.range(0, 6.283), state: 'orbit', t: 0, cd: temp ? 0.2 + phase * 0.9 : 0.5, target: 0, life, temp, vx: 0, vy: 0, pow });
    b.hitIds.length = 0;
    this.emit('birdSpawn', p.x, p.y, { s: kind });
  }
  flock(ang: number): void {
    for (const b of this.birds) if (b.active) { b.state = 'flock'; b.t = 0; b.vx = Math.cos(ang); b.vy = Math.sin(ang); b.hitIds.length = 0; }
  }

  // ───────── build
  private emptyHooks(): HookList { const h = {} as Record<string, unknown[]>; for (const k of HOOK_KEYS) h[k] = []; return h as unknown as HookList; }
  recompute(): void {
    const s = baseStats();
    this.hooks = this.emptyHooks();
    const add = (def: PowerDef, i: Inst) => {
      const m = def.mods?.(i);
      if (m) for (const k of Object.keys(m) as (keyof Stats)[]) s[k] += m[k] ?? 0;
      if (def.hooks) for (const k of HOOK_KEYS) { const fn = def.hooks[k]; if (fn) (this.hooks[k] as { fn: unknown; inst: Inst }[]).push({ fn, inst: i }); }
    };
    for (const i of this.boons) { i.m = TUNE.rarity.mult[i.rarity] * (i.level > 1 ? TUNE.level2 : 1); add(BOON_BY_ID[i.id]!, i); }
    for (const i of this.fusions) add(FUSION_BY_ID[i.id]!, i);
    for (const i of this.bargainInst) add(BARGAIN_DEF[i.id]!, i);
    for (const id of this.charms) add(CHARM_DEF[id]!, { id, level: 1, rarity: 2, m: 1, n: 0, t: 0, a: 0 });
    s.freezeNeed = Math.max(2, s.freezeNeed); s.freezeImm = Math.max(0.5, s.freezeImm);
    const p = this.player, before = this.stats.dashCharges;
    this.stats = s;
    if (s.dashCharges > before) p.dashCharges += s.dashCharges - before;
    p.dashCharges = Math.min(p.dashCharges, s.dashCharges);
    p.maxHp = this.bargains.has('kalp') ? 60 : TUNE.player.hp + this.cfg.meta.hp;
    p.hp = Math.min(p.hp, p.maxHp);
  }
  addBoon(id: string, rarity: Rarity, level = 1): Inst {
    const own = this.boons.find((b) => b.id === id);
    if (own) { own.level = Math.min(3, Math.max(level, own.level)); own.rarity = Math.max(own.rarity, rarity) as Rarity; this.recompute(); return own; }
    const d = BOON_BY_ID[id]!;
    if (d.slot !== 'passive') this.boons = this.boons.filter((b) => BOON_BY_ID[b.id]!.slot !== d.slot);
    const i: Inst = { id, level, rarity, m: 1, n: 0, t: 0, a: 0 };
    this.boons.push(i); this.recompute();
    return i;
  }
  addFusion(id: string): void { if (!this.fusions.some((f) => f.id === id)) { this.fusions.push({ id, level: 1, rarity: 3, m: 1, n: 0, t: 0, a: 0 }); this.recompute(); } }
  addCharm(id: string): void { this.charms.add(id); this.recompute(); }
  addBargain(id: string): void { if (this.bargains.has(id)) return; this.bargains.add(id); this.bargainInst.push({ id, level: 1, rarity: 3, m: 1, n: 0, t: 0, a: 0 }); this.recompute(); }

  // ───────── kart seçimi
  pick(i: number): boolean {
    const o = this.offer, c = o?.cards[i];
    if (this.phase !== 'offer' || !o || !c) return false;
    let prep: PowerDef['prep'];
    if (c.type === 'boon') { this.addBoon(c.id, c.rarity, c.level); prep = BOON_BY_ID[c.id]!.prep; }
    else if (c.type === 'fusion') { this.addFusion(c.id); prep = FUSION_BY_ID[c.id]!.prep; }
    else if (c.type === 'charm') { this.addCharm(c.id); if (this.region < 2) this.charmTaken = true; }
    else this.addBargain(c.id);
    this.pickLog.push(c.id);
    this.emit('boonPicked', this.player.x, this.player.y, { s: c.id, v: c.rarity, id: c.level, flag: c.type === 'fusion' });
    this.offer = null; this.lastPick = c;
    this.startTaste(c.id, prep);
    return true;
  }
  reroll(): boolean {
    if (this.phase !== 'offer' || !this.offer?.canReroll || !this.offerReq || this.rerolls <= 0) return false;
    this.rerolls--;
    this.offer = makeOffer(this, this.offerReq, true);
    this.emit('offer', 0, 0, { s: this.offer.kind, flag: true });
    return true;
  }
  /** Destan'da normal kartlara döner, pazarlıkta 25 can verir. */
  decline(): boolean {
    const o = this.offer;
    if (this.phase !== 'offer' || !o?.canDecline || !this.offerReq) return false;
    if (o.kind === 'fusion') { this.offer = makeOffer(this, this.offerReq, true); this.emit('offer', 0, 0, { s: 'boon' }); return true; }
    this.heal(TUNE.reward.decline);
    this.offer = null;
    this.nextOffer();
    return true;
  }
  private nextOffer(): void {
    const r = this.pending.shift();
    if (!r) { this.offerReq = null; if (!this.begun) { this.begun = true; this.setPhase('intro'); } else this.openDoors(); return; }
    this.offerReq = r;
    this.offer = makeOffer(this, r);
    this.setPhase('offer');
    this.emit('offer', 0, 0, { s: this.offer.kind });
  }

  // ───────── güç tadımı
  startTaste(id: string, prep: PowerDef['prep']): void {
    const p = this.player;
    this.setPhase('taste');
    this.tasteT = TUNE.taste.time; this.tasteGauge = p.gauge;
    const hp = TUNE.taste.hp * this.hpScale;
    for (let i = 0; i < TUNE.taste.dummies; i++) {
      const a = (i / TUNE.taste.dummies) * 6.283 + 0.5, r = 92 + (i % 2) * 42;
      let x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (edgeDist(this.arena, x, y) < 30) { x = p.x - Math.cos(a) * r * 0.7; y = p.y - Math.sin(a) * r * 0.7; }
      const e = this.spawnEnemy('kukla', x, y, 0.12 + i * 0.03);
      e.dummy = true; e.hp = e.maxHp = hp;
    }
    if (prep === 'gauge') { p.gauge = 1; this.emit('ultReady', p.x, p.y); }
    if (prep === 'birds' || prep === 'count') for (let i = 0; i < 3; i++) this.addBird('kus', 8, 1, i / 3 + 0.01);
    if (prep === 'count') { const i = this.boons.find((b) => b.id === id); if (i) i.n = 9; }
    this.later(0.34, 0, () => {
      for (const e of this.enemies) if (e.alive && e.dummy) {
        if (prep === 'burn') applyBurn(this, e, 3, 1);
        if (prep === 'chill') applyChill(this, e, 2, 1);
        if (prep === 'shock') e.shock = 5;
        if (prep === 'freeze' || prep === 'freezeburn') freeze(this, e, 3.4);
        if (prep === 'freezeburn') this.later(0.5, 0, () => applyBurn(this, e, 1, 0));
      }
      if (id === 'f_anka') ankaWave(this);
    });
    if (id === 'f_kirik') this.later(0.9, 0, () => { const e = this.nearest(p.x, p.y, 300); if (e) { e.shock = 4; this.emit('strike', e.x, e.y, { v: 40 }); this.hit(e, 6, { depth: 0, src: 'lightning' }); } });
    this.emit('tasteStart', p.x, p.y, { s: id });
  }
  skipTaste(): void { if (this.phase === 'taste') this.tasteT = Math.min(this.tasteT, 0.01); }
  private endTaste(): void {
    for (const e of this.enemies) if (e.alive && e.dummy) { this.emit('kill', e.x, e.y, { s: 'kukla', id: e.id, v: e.r }); e.alive = false; }
    this.player.gauge = this.tasteGauge; this.player.suretT = 0; this.player.suretGod = null; this.player.slowWorldT = 0;
    for (const i of [...this.boons]) i.n = 0;
    this.emit('tasteEnd', 0, 0);
    this.nextOffer();
  }

  // ───────── koşu
  setPhase(p: Phase): void { this.phase = p; this.phaseT = 0; }

  enterRoom(): void {
    this.snapshot = this.save();
    this.clearRoom();
    const reg = REGIONS[this.region]!;
    if (this.stage === 'spring') this.arena = buildArena(SPRING_LAYOUT, this.region, 90);
    else if (this.stage === 'boss') this.arena = buildArena(reg.bossLayout, this.region, 91);
    else {
      let l = this.idx === 0 && this.region === 0 ? 0 : this.rng.int(reg.layouts.length);
      if (l === this.layout) l = (l + 1) % reg.layouts.length;
      this.layout = l;
      this.arena = buildArena(reg.layouts[l]!, this.region, l);
    }
    const p = this.player;
    p.x = p.px = 0; p.y = p.py = this.arena.h / 2 - 70; p.face = -Math.PI / 2; p.vx = p.vy = 0;
    this.twin.x = this.twin.px = p.x - 30; this.twin.y = this.twin.py = p.y + 20;
    for (const b of this.birds) { b.x = b.px = p.x; b.y = b.py = p.y; }
    const n = this.room;
    this.hpScale = 1 + TUNE.scale.hp * (n - 1); this.dmgScale = 1 + TUNE.scale.dmg * (n - 1);
    this.enemyDmg = 1; this.enemySpeed = this.cfg.cile === 2 || this.cfg.cile === 5 ? 1.22 : 1;
    this.ventT = this.arena.vents.map((_, i) => 2.5 + i * 1.6);
    this.setPhase('intro');
    this.emit('roomStart', 0, 0, { v: n, s: this.stage, id: this.region });
    if (this.stage === 'spring') {
      this.springAt = { x: 0, y: 10, used: false };
      this.doors = placeDoors(this.arena, [{ reward: 'boon', god: null }], 'boss');
      this.setPhase('doors');
      this.emit('spring', 0, 10);
    } else if (this.stage === 'boss') {
      const b = this.spawnEnemy(reg.boss, 0, -this.arena.h * 0.22, 0);
      this.boss = b; b.wait = 0.5; b.heads = 7; this.addT = TUNE.bossAdds.every;
      this.roomHp = b.maxHp;
      if (reg.boss === 'erlik' && this.bargains.has('kan')) this.enemyDmg = 1.2;
      this.setPhase('bossIntro');
      this.emit('bossIntro', b.x, b.y, { s: reg.boss });
    } else if (this.isShadowRoom()) {
      const sy = -this.arena.h * 0.18;
      // Karşılaşma net görünsün: tanışma hattındaki engeller kalkar.
      this.arena.pillars = this.arena.pillars.filter((q) => Math.abs(q.x) > 130 || q.y < sy - 90);
      this.arena.pits = this.arena.pits.filter((q) => Math.abs(q.x) > 130 || q.y < sy - 90);
      const b = this.spawnEnemy('golge', 0, sy, 0);
      this.boss = b; b.wait = 0.6; this.roomHp = b.maxHp;
      this.setPhase('bossIntro');
      this.emit('shadowMeet', b.x, b.y, { s: this.cfg.shadow!.killer });
    } else {
      this.waves = buildWaves(this.rng, n);
      this.waveI = 0; this.waveT = 0.35;
      this.roomHp = this.waves.flat().reduce((s, k) => s + (ENEMIES[k].hp + (k === 'hortlak' ? ENEMIES.cor.hp * 2 : 0)) * this.hpScale, 0);
      const c = this.cfg.cile === 1 || this.cfg.cile === 5;
      this.eliteLeft = (this.reward === 'elite' ? 2 + this.region : 0) + (n > 2 && this.rng.chance(0.3 + this.region * 0.2) ? 1 : 0) + (c && n > 1 ? 1 + this.rng.int(2) : 0);
    }
    for (const h of this.hooks.onRoom) h.fn(this, h.inst);
    if (!this.begun) {
      if (this.cfg.meta.startBoon > 0 && n === 1 && !this.boons.length) {
        this.pending.push({ kind: 'boon', god: this.rng.pick(this.gods), bump: this.cfg.meta.startBoon - 1, min: 0 });
        this.nextOffer();
      } else this.begun = true;
    }
    this.grid.rebuild(this.enemies);
  }
  isShadowRoom(): boolean { return !!this.cfg.shadow && !this.shadowDone && this.stage === 'room' && this.idx === 4 && this.region === this.cfg.shadow.region; }

  private clearRoom(): void {
    for (const e of this.enemies) { e.alive = false; this.pool.push(e); }
    this.enemies.length = 0; this.queue.length = 0; this.timers.length = 0;
    for (const l of [this.projs, this.hazards, this.zones]) for (const o of l) o.active = false;
    this.doors = []; this.orb = null; this.springAt = null; this.boss = null; this.offer = null; this.offerReq = null; this.pending = [];
    this.stars.length = 0; this.drops.length = 0; this.streak = 0; this.streakT = 0;
    this.edge = this.edgeTo = 0; this.dark = 0; this.freeze = 0; this.slowT = 0; this.waves = [];
    const p = this.player;
    p.act = 'none'; p.dashT = 0; p.combo = 0; p.suretT = 0; p.suretGod = null; p.slowWorldT = 0; p.dashCharges = this.stats.dashCharges; p.specialCd = 0; p.step = 0; p.lungeX = p.lungeY = 0; p.perfectReady = false;
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number, delay: number, elite = false): Enemy {
    const d = ENEMIES[kind];
    const e: Enemy = this.pool.pop() ?? ({ thrownHit: [] as number[] } as unknown as Enemy);
    const scaleHp = d.boss && kind !== 'golge' ? (TUNE.bossHp[kind] ?? 1) : this.hpScale, scaleDmg = d.boss && kind !== 'golge' ? 1 : this.dmgScale;
    Object.assign(e, {
      id: this.nextId++, kind, alive: true, x, y, px: x, py: y, kx: 0, ky: 0, r: d.r * (elite ? 1.25 : 1), mass: d.mass * (elite ? 1.8 : 1),
      hp: d.hp * scaleHp * (elite ? TUNE.elite.hp : 1), shield: 0, maxShield: 0, dmg: d.dmg * scaleDmg * (elite ? TUNE.elite.dmg : 1), speed: d.speed,
      face: Math.PI / 2, state: 'move', t: 0, dur: 0, cd: this.crng.range(0.3, 1.2), n: 0, tx: 0, ty: 0, ang: this.crng.range(0, 6.28), flying: !!d.flying,
      elite, trait: elite ? this.crng.pick(['kalkan', 'patlak', 'hizli', 'halka'] as const) : '', traitT: 0.5, dummy: false, boss: !!d.boss, hidden: false,
      burn: 0, burnT: 0, burnTick: 0.5, burnPow: 1, burnDepth: 0, chill: 0, chillT: 0, frozen: 0, freezeImm: 0, slowT: 0, shock: 0, steamed: false, stun: 0, thrown: 0,
      flash: 0, squash: 0, spawnT: delay, age: 0, moving: false, gen: null, wait: 0, phase: 1, eye: 0, heads: 7, atkName: '', atkT: 0, lastAtk: '', say: 0,
    });
    e.maxHp = e.hp; e.thrownHit.length = 0;
    this.enemies.push(e);
    this.emit('enemySpawn', x, y, { s: kind, v: delay, id: e.id, flag: elite });
    return e;
  }

  private spawnWave(): void {
    const list = this.waves[this.waveI++]!;
    const p = this.player;
    let pack: { x: number; y: number } | null = null, k = 0;
    for (const kind of list) {
      const def = ENEMIES[kind];
      let s: { x: number; y: number };
      if (def.pack) {
        if (!pack || k % def.pack === 0) pack = freeSpot(this.arena, this.crng, p.x, p.y, 180, 380);
        s = { x: pack.x + this.crng.range(-46, 46), y: pack.y + this.crng.range(-46, 46) }; k++;
      } else s = freeSpot(this.arena, this.crng, p.x, p.y, 150, 380);
      const elite = this.eliteLeft > 0 && !def.pack && (this.waveI === this.waves.length || this.crng.chance(0.3)) && kind !== 'davulcu';
      if (elite) this.eliteLeft--;
      this.spawnEnemy(kind, s.x, s.y, 0.45 + this.crng.range(0, 0.75), elite);
    }
    this.emit('wave', 0, 0, { v: this.waveI, id: this.waves.length });
  }

  onEnemyDead(e: Enemy): void {
    if (e.dummy) { if (this.previewMode) return; if (!this.enemies.some((o) => o.alive && o.dummy)) this.tasteT = Math.min(this.tasteT, 0.75); return; }
    if (e.trait === 'patlak') this.hazard(null, { shape: 'circle', x: e.x, y: e.y, r: 96, windup: 0.8, dmg: e.dmg, src: e.kind, style: 'seed' });
    if (this.phase !== 'fight') return;
    if (e === this.boss) {
      for (const o of this.enemies) if (o.alive) { o.shield = 0; killEnemy(this, o, { e: o, dmg: 0, depth: 2, src: 'other', crit: false, heavy: false, finisher: false }); }
      this.clearHostile();
      this.freeze = TUNE.hitstop.boss;
      this.slow(1.1, 0.25);
      this.emit('bossDown', e.x, e.y, { s: e.kind });
      this.finishFight(e.x, e.y, true);
      return;
    }
    if (e.kind === 'hortlak' && (!this.boss || this.boss.alive)) {
      this.emit('split', e.x, e.y, { v: e.r });
      for (const s of [-1, 1]) { const q = { x: e.x + s * 16, y: e.y + 6 }; collide(this.arena, q, 10, true); const o = this.spawnEnemy('cor', q.x, q.y, 0.3); o.kx = s * 190; }
    }
    if (this.waveI >= this.waves.length && !this.enemies.some((o) => o.alive) && !this.boss) {
      this.slow(TUNE.lastKill.slow, TUNE.lastKill.scale);
      this.emit('lastKill', e.x, e.y);
      this.finishFight(e.x, e.y, false);
    }
  }
  /** Kıyım sayacı ve can damlaları. */
  onKillStreak(e: Enemy): void {
    if (this.phase !== 'fight') return;
    this.streak++; this.streakT = TUNE.streak.window;
    if ((TUNE.streak.steps as readonly number[]).includes(this.streak)) this.emit('streak', this.player.x, this.player.y, { v: this.streak });
    if (e.boss || (!e.elite && !this.crng.chance(TUNE.drop.chance)) || this.drops.length >= TUNE.drop.max) return;
    this.drops.push({ x: e.x, y: e.y, t: 0, v: e.elite ? TUNE.drop.elite : TUNE.drop.heal });
    this.emit('drop', e.x, e.y);
  }
  private updateDrops(dt: number): void {
    const p = this.player, all = this.phase !== 'fight';
    if (this.streakT > 0 && this.phase === 'fight') { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const o = this.drops[i]!, dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1;
      o.t += dt;
      if (o.t > 0.25 && (all || d < TUNE.drop.pull)) { const s = Math.min(d, (all ? 620 : 380) * dt); o.x += (dx / d) * s; o.y += (dy / d) * s; }
      if (o.t > 0.25 && d < 24) { this.drops.splice(i, 1); this.heal(o.v); this.emit('dropTaken', p.x, p.y); } else if (o.t > TUNE.drop.life) this.drops.splice(i, 1);
    }
  }
  /** Patron dövüşü de boş kalmasın: aralıklarla yerden Çor çıkar. */
  private bossAdds(dt: number): void {
    if (this.boss!.kind === 'golge' || !this.boss!.alive) return;
    this.addT -= dt;
    if (this.addT > 0) return;
    this.addT = TUNE.bossAdds.every;
    const p = this.player; let alive = 0; for (const e of this.enemies) if (e.alive && !e.boss) alive++;
    if (alive >= TUNE.bossAdds.cap) return;
    const q = freeSpot(this.arena, this.crng, p.x, p.y, 170, 340);
    for (let i = 0; i < TUNE.bossAdds.n + this.region; i++) this.spawnEnemy('cor', q.x + this.crng.range(-40, 40), q.y + this.crng.range(-40, 40), 0.5 + this.crng.range(0, 0.4));
  }
  private orbAt = { x: 0, y: 0 };
  private finishFight(x: number, y: number, boss: boolean): void {
    this.clearHostile();
    this.orbAt = { x, y };
    this.setPhase('clear');
    this.run.rooms = this.room;
    this.dark = 0;
    this.emit('roomClear', x, y, { v: this.room, flag: boss });
  }
  private grant(): void {
    const r = this.reward, g = this.rewardGod;
    this.pending = [];
    if (this.boss?.kind === 'golge') { this.shadowDone = true; this.run.shadowBeaten = true; this.pending.push({ kind: 'inherit' }); }
    if (this.stage === 'boss') {
      this.ember += TUNE.meta.perBoss;
      this.heal(TUNE.reward.regionHeal + this.cfg.meta.regionHeal);
      const god = this.rng.weighted(this.gods, (x) => (godCount(this, x) > 0 ? TUNE.godBias : 1));
      this.pending.push({ kind: 'boon', god, bump: 0, min: 2 });
    } else {
      if (r === 'boon' && g) this.pending.push({ kind: 'boon', god: g, bump: 0, min: 0 });
      else if (r === 'elite' && g) this.pending.push({ kind: 'boon', god: g, bump: 1, min: 1 });
      else if (r === 'charm') this.pending.push({ kind: 'charm' });
      else if (r === 'bargain') this.pending.push({ kind: 'bargain' });
      else if (r === 'heal') this.heal(TUNE.reward.heal);
      else if (r === 'ember') { this.ember += TUNE.reward.ember + this.region * 5; }
      if (this.idx === 4 && this.region < 2 && !this.charmTaken && r !== 'charm') this.pending.push({ kind: 'charm' });
    }
    this.emit('rewardTaken', this.player.x, this.player.y, { s: this.stage === 'boss' ? 'boss' : r });
    this.nextOffer();
  }
  private openDoors(): void {
    this.setPhase('doors');
    if (this.stage === 'room' && this.idx === 4) this.doors = placeDoors(this.arena, [{ reward: 'heal', god: null }], 'spring');
    else {
      if (this.stage === 'boss') this.charmTaken = false;
      const list = rollDoors(this.rng, this.room + 1, {
        gods: this.gods, owned: Object.fromEntries(GOD_IDS.map((g) => [g, godCount(this, g)])) as Record<GodId, number>,
        charmTaken: this.charmTaken, hpRatio: this.player.hp / this.player.maxHp, bargains: this.bargains.size, cile: this.cfg.cile,
      });
      this.doors = placeDoors(this.arena, list, 'room');
    }
    this.emit('doorsOpen', 0, 0, { v: this.doors.length });
  }
  chooseDoor(d: Door): void {
    if (this.phase !== 'doors') return;
    this.fading.to = d;
    this.setPhase('transit');
    this.emit('doorEnter', d.x, d.y, { s: d.reward });
  }
  private throughDoor(): void {
    const d = this.fading.to!;
    if (d.to === 'spring') { this.room++; this.stage = 'spring'; }
    else if (d.to === 'boss') this.stage = 'boss';
    else { this.room++; this.stage = 'room'; this.reward = d.reward; this.rewardGod = d.god; }
    this.enterRoom();
  }

  fatal(src: string): void {
    const p = this.player;
    for (const h of this.hooks.onFatal) if (h.fn(this, h.inst)) return;
    if (this.revives > 0) { this.revives--; this.reviveWith(Math.round(p.maxHp * 0.4), 'kok'); return; }
    p.hp = 0; this.run.killer = src;
    this.setPhase('dead');
    this.slow(1.2, 0.2);
    this.emit('death', p.x, p.y, { s: src });
  }
  reviveWith(hp: number, how: string): void {
    const p = this.player;
    p.hp = Math.min(p.maxHp, hp); p.iframes = 2; p.hurtT = 0;
    this.clearHostile();
    this.slow(0.6, 0.25);
    this.emit('revive', p.x, p.y, { s: how });
    if (how === 'anka') this.fx(0, () => ankaWave(this));
    else this.query(p.x, p.y, 200, (e) => this.hit(e, 40, { depth: 1, src: 'other', knock: 420, heavy: true }));
  }

  // ───────── adım
  step(inp: Input): void {
    this.tick++;
    const dt = TUNE.dt, p = this.player;
    p.px = p.x; p.py = p.y; this.twin.px = this.twin.x; this.twin.py = this.twin.y;
    for (const e of this.enemies) { e.px = e.x; e.py = e.y; }
    for (const q of this.projs) if (q.active) { q.px = q.x; q.py = q.y; }
    if (inp.attackDown) p.bufAtk = TUNE.player.buffer;
    if (inp.dashDown) p.bufDash = TUNE.player.buffer;
    if (inp.specialDown) p.bufSpec = TUNE.player.buffer;
    if (inp.ultDown) p.bufUlt = TUNE.player.buffer;
    if (this.phase === 'offer' || this.phase === 'won') return;
    if (this.slowT > 0) this.slowT -= dt / this.slowScale;
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.stopBudget = Math.min(TUNE.hitstop.budget, this.stopBudget + TUNE.hitstop.regen * dt);
    this.time += dt; this.phaseT += dt;
    if (this.phase === 'dead') { updateProjs(this, dt, dt); return; }
    this.run.time += dt;

    this.grid.rebuild(this.enemies);
    updatePlayer(this, inp, dt);
    updateStars(this, dt);
    this.updateTwin(dt);
    updateEnemies(this, dt);
    updateHazards(this, dt * this.worldRate);
    updateProjs(this, dt, dt * this.worldRate);
    updateZones(this, dt);
    updateBirds(this, dt);
    for (const h of this.hooks.onTick) h.fn(this, h.inst, dt);
    this.updateArena(dt);
    this.updateDrops(dt);
    this.runTimers(dt);
    this.runQueue();
    this.sweep();
    this.updatePhase(dt);
  }
  private runTimers(dt: number): void {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i]!; t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); this.queue.push({ depth: t.depth, fn: t.fn }); }
    }
  }
  private runQueue(): void {
    let n = 0;
    while (this.queue.length && n < TUNE.fx.perStep) { this.queue.shift()!.fn(); n++; }
    this.fxProcessed = n;
  }
  get queued(): number { return this.queue.length; }
  private sweep(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]!; if (!e.alive) { this.enemies.splice(i, 1); if (e !== this.boss) this.pool.push(e); } }
  }
  private updateTwin(dt: number): void {
    if (!this.bargains.has('golge')) return;
    const p = this.player, t = this.twin;
    const tx = p.x - Math.cos(p.face) * 44 - Math.sin(p.face) * 22, ty = p.y - Math.sin(p.face) * 44 + Math.cos(p.face) * 22;
    const f = 1 - Math.exp(-dt * 6); t.x += (tx - t.x) * f; t.y += (ty - t.y) * f; t.swing = Math.max(0, t.swing - dt);
  }
  private updateArena(dt: number): void {
    const p = this.player;
    if (this.dark > 0) this.dark -= dt;
    if (this.edgeTo > this.edge) this.edge = Math.min(this.edgeTo, this.edge + dt * 34);
    if (this.phase !== 'fight') return;
    if (this.edge > 12 && p.dashT <= 0 && edgeDist(this.arena, p.x, p.y) < this.edge) {
      this.edgeTick -= dt;
      if (this.edgeTick <= 0) { this.edgeTick = 0.7; if (p.iframes <= 0 && p.hp > 0) { p.hp -= 5; p.hurtT = 0.25; this.emit('hurt', p.x, p.y, { v: 5, s: 'edge' }); if (this.immortal && p.hp < 1) p.hp = 1; if (p.hp <= 0) this.fatal('edge'); } }
    } else this.edgeTick = 0.45;
    this.arena.vents.forEach((v, i) => {
      this.ventT[i]! -= dt * this.worldRate;
      if (this.ventT[i]! > 0) return;
      this.ventT[i] = 4.6;
      const h = this.hazard(null, { shape: 'circle', x: v.x, y: v.y, r: v.r, windup: 1.1, dmg: 8 * this.dmgScale, src: 'vent' + this.region, style: 'vent' });
      h.then = () => this.query(v.x, v.y, v.r, (e) => this.hit(e, 24 * this.hpScale, { depth: 2, src: 'other', noCrit: true }));
    });
  }
  private updatePhase(dt: number): void {
    const p = this.player;
    switch (this.phase) {
      case 'intro': if (this.phaseT > 0.3 && this.begun) this.setPhase('fight'); break;
      case 'bossIntro': if (this.phaseT > 2.4) { this.setPhase('fight'); this.emit('bossStart', this.boss!.x, this.boss!.y, { s: this.boss!.kind }); } break;
      case 'fight':
        if (this.boss) { this.bossAdds(dt); break; }
        this.waveT -= dt;
        if (this.waveI < this.waves.length) {
          let alive = 0; for (const e of this.enemies) if (e.alive) alive++;
          const next = this.waves[this.waveI]!.length, few = this.waveI === 0 || alive <= Math.max(3, this.waves[this.waveI - 1]!.length * TUNE.wave.next);
          if (this.waveT <= 0 && alive + next <= TUNE.wave.alive && (few || this.waveT < -TUNE.wave.patience)) { this.spawnWave(); this.waveT = TUNE.wave.gap; }
        } else if (!this.enemies.length && this.waveI > 0) this.finishFight(p.x, p.y, false);
        break;
      case 'clear':
        if (this.phaseT > (this.stage === 'boss' ? 1.4 : 0.28)) {
          if (this.stage === 'boss' && this.region === 2) { this.ember += TUNE.meta.perBoss; this.setPhase('won'); this.emit('victory', p.x, p.y); break; }
          this.orb = { x: this.orbAt.x, y: this.orbAt.y, t: 0, kind: this.stage === 'boss' ? 'boon' : this.reward, god: this.stage === 'boss' ? null : this.rewardGod };
          this.setPhase('orb'); this.emit('reward', this.orb.x, this.orb.y, { s: this.orb.god ?? this.orb.kind });
        }
        break;
      case 'orb': {
        const o = this.orb!; o.t += dt;
        const k = o.t < 0.28 ? 0 : 1 - Math.exp(-dt * (4 + (o.t - 0.28) * 18));
        o.x += (p.x - o.x) * k; o.y += (p.y - o.y) * k;
        if (o.t > 0.28 && Math.hypot(o.x - p.x, o.y - p.y) < 20) { this.orb = null; this.grant(); }
        break;
      }
      case 'taste':
        if (this.previewMode) break;
        this.tasteT -= dt; if (this.tasteT <= 0) this.endTaste();
        break;
      case 'doors': {
        const s = this.springAt;
        if (s && !s.used && Math.hypot(p.x - s.x, p.y - s.y) < 62) { s.used = true; this.heal(TUNE.reward.spring); this.emit('rewardTaken', s.x, s.y, { s: 'spring' }); }
        if (this.phaseT > 0.25) for (const d of this.doors) if (Math.hypot(p.x - d.x, p.y - d.y) < 44) { this.chooseDoor(d); break; }
        break;
      }
      case 'transit': if (this.phaseT > 0.24) this.throughDoor(); break;
      default: break;
    }
  }
  skipIntro(): void { if (this.phase === 'bossIntro' && this.phaseT > 0.5) this.phaseT = Math.max(this.phaseT, 2.4); }

  // ───────── kayıt
  save(): RunSave {
    const s = (l: Inst[]): SavedInst[] => l.map((i) => ({ id: i.id, level: i.level, rarity: i.rarity, n: i.n }));
    return {
      cfg: this.cfg, rng: this.rng.s, crng: this.crng.s, room: this.room, stage: this.stage, reward: this.reward, god: this.rewardGod,
      hp: this.player.hp, gauge: this.player.gauge, boons: s(this.boons), fusions: s(this.fusions), charms: [...this.charms], bargains: [...this.bargains],
      gods: [...this.gods], pity: this.pity, rerolls: this.rerolls, ember: this.ember, charmTaken: this.charmTaken, revives: this.revives, ankaRegion: this.ankaRegion,
      shadowDone: this.shadowDone, layout: this.layout, stats: { ...this.run }, pickLog: [...this.pickLog], begun: this.begun,
    };
  }
  private restore(s: RunSave): void {
    this.rng.s = s.rng; this.crng.s = s.crng; this.room = s.room; this.stage = s.stage; this.reward = s.reward; this.rewardGod = s.god;
    const l = (a: SavedInst[]): Inst[] => a.map((i) => ({ id: i.id, level: i.level, rarity: i.rarity, m: 1, n: i.n, t: 0, a: 0 }));
    this.boons = l(s.boons.filter((b) => BOON_BY_ID[b.id])); this.fusions = l(s.fusions.filter((f) => FUSION_BY_ID[f.id]));
    this.charms = new Set(s.charms.filter((c) => CHARM_DEF[c])); 
    for (const b of s.bargains) if (BARGAIN_DEF[b]) this.addBargain(b);
    this.gods = s.gods; this.pity = s.pity; this.rerolls = s.rerolls; this.ember = s.ember; this.charmTaken = s.charmTaken; this.revives = s.revives;
    this.ankaRegion = s.ankaRegion; this.shadowDone = s.shadowDone; this.layout = s.layout; this.run = { ...newRunStats(), ...s.stats }; this.pickLog = [...s.pickLog]; this.begun = s.begun;
    this.recompute();
    this.player.hp = Math.min(this.player.maxHp, s.hp); this.player.gauge = s.gauge; this.player.dashCharges = this.stats.dashCharges;
  }

  // ───────── geliştirici ve önizleme
  debugClear(): void { for (let k = 0; k < 2; k++) for (const e of [...this.enemies]) if (e.alive && !e.dummy) { this.waveI = this.waves.length; e.shield = 0; e.hidden = false; e.spawnT = 0; hitEnemy(this, e, 1e6, { depth: 2, src: 'other' }); } }
  debugGoto(room: number, stage: 'room' | 'spring' | 'boss'): void { this.room = room; this.stage = stage; this.begun = true; if (stage === 'room') { this.reward = 'boon'; this.rewardGod = this.rng.pick(this.gods); } this.enterRoom(); }
  debugBoon(id: string): void { const d = BOON_BY_ID[id]; if (d) { const c = boonCard(this, d, 1); if (c.level <= 3) this.addBoon(id, c.rarity, c.level); } else if (FUSION_BY_ID[id]) this.addFusion(id); else if (CHARM_DEF[id]) this.addCharm(id); else if (BARGAIN_DEF[id]) this.addBargain(id); }
  setupPreview(): void {
    this.previewMode = true; this.begun = true;
    this.arena = buildArena(PREVIEW_LAYOUT, this.region, 92);
    this.player.x = this.player.px = 0; this.player.y = this.player.py = 0;
    this.setPhase('taste');
  }
  ventName(src: string): string { return VENT_NAMES[Number(src.slice(4))] ?? 'yer ateşi'; }
}
