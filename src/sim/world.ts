import { BOON_BY_ID } from '../data/boons';
import { BARGAINS } from '../data/bargains';
import { ENEMIES } from '../data/enemies';
import { FUSION_BY_ID, ankaWave } from '../data/fusions';
import { LAST_REGION, PREVIEW_LAYOUT, REGIONS, SPRING_LAYOUT, VENT_NAMES } from '../data/regions';
import { GOD_IDS } from '../data/gods';
import { TUNE } from '../data/tuning';
import { CHARMS } from '../data/weapons';
import { hitEnemy, hurtPlayer, killEnemy, targetable } from './combat';
import { applyBurn, applyChill, freeze } from './effects';
import { updateEnemies } from './enemies';
import type { EventExtra, EventType, GameEvent } from './events';
import { Grid } from './grid';
import { threat, turnBack, updateBirds, updateHazards, updateProjs, updateZones } from './objects';
import { updateStars } from './stars';
import { boonCard, godCount, makeOffer } from './offers';
import { updatePlayer } from './player';
import { Rng } from './rng';
import { buildArena, buildWaves, collide, edgeDist, freeSpot, indexOf, placeDoors, regionOf, rollDoors, rollGods } from './rooms';
import { HOOK_KEYS, Seat, baseStats, emptyHooks, newRunStats, type HookList } from './seat';
import type {
  Arena, Bird, Card, Door, Enemy, EnemyKind, GodId, Hazard, HitOpts, Input, Inst, MetaMods, Offer, OfferReq, Phase, Pickup,
  Player, PowerDef, Proj, ProjKind, Rarity, RewardKind, RunConfig, RunSave, RunStats, SavedInst, SeatSave, Slot, Stats, WeaponId, Zone,
} from './types';
import { emptyInput } from './types';
import { sin, cos, exp, hypot } from './dmath';

const CHARM_DEF = Object.fromEntries(CHARMS.map((c) => [c.id, c]));
const BARGAIN_DEF = Object.fromEntries(BARGAINS.map((c) => [c.id, c]));

/** Birlikte oyunda sıraya giren seçim: kart sırası, yenileme ya da reddetme. */
export type SeatCmd = number | 'reroll' | 'decline';
const TC = TUNE.coop;
const IDLE = emptyInput();

export class World {
  cfg: RunConfig;
  rng: Rng; crng: Rng;
  tick = 0; time = 0;
  phase: Phase = 'intro'; phaseT = 0;
  room = 1; stage: 'room' | 'spring' | 'boss' = 'room';
  reward: RewardKind = 'boon'; rewardGod: GodId | null = null;
  gods: GodId[] = [];
  arena!: Arena; layout = -1;
  /**
   * Koltuklar. `cur` o an adına iş yapılan oyuncudur; `player`, `boons`, `stats` gibi alanlar hep ona bakar.
   * Güçler, düşmanlar ve mermiler kendi sahiplerini seçerek çalışır, kalan kod tek oyuncu varmış gibi yazılır.
   */
  seats: Seat[]; cur: Seat;
  /** Bu cihazın koltuğu. Yalnızca çizim ve arayüz içindir, hesaba karışmaz. */ me = 0;
  /** Ayakta olanlar. */ standing: Seat[];
  /** Birlikte oyun: zaman yavaşlamaz ve durmaz, herkeste aynı akar. */ readonly net: boolean;
  /** Sonraki odanın kaydı. Birlikte oyunda herkes odaya bu kayıttan kurulan yeni bir dünyayla girer. */ handoff: RunSave | null = null;
  /** Görüş alanını çizim mi belirliyor? Yoksa oyuncunun çevresi alınır. */ freeView = false;
  doorT = 0;
  enemies: Enemy[] = []; projs: Proj[] = []; hazards: Hazard[] = []; zones: Zone[] = [];
  doors: Door[] = []; orb: Pickup | null = null; springAt: { x: number; y: number; used: boolean } | null = null;
  events: GameEvent[] = [];
  ember = 0; shadowDone = false;
  waves: EnemyKind[][] = []; waveI = 0; waveT = 0; eliteLeft = 0;
  attackers = 0; hpScale = 1; dmgScale = 1; enemyDmg = 1; enemySpeed = 1; roomHp = 1; /** saldırı sıklığı ve yürüyüş hızı, odaya göre */ rate = 1; pace = 1;
  freeze = 0; stopBudget: number = TUNE.hitstop.budget; slowT = 0; slowScale = 1;
  immortal = false; lastHurt = '';
  streak = 0; streakT = 0; addT = 0;
  drops: { x: number; y: number; t: number; v: number }[] = [];
  edge = 0; edgeTo = 0; dark = 0;
  tasteGauge = 0; tasteT = 0; ventT: number[] = [];
  boss: Enemy | null = null;
  snapshot: RunSave | null = null; begun = false;
  previewMode = false;
  fxProcessed = 0;
  private grid = new Grid();
  private nextId = 1;
  private pool: Enemy[] = [];
  private queue: { depth: number; who: number; fn: () => void }[] = [];
  private timers: { t: number; depth: number; who: number; fn: () => void }[] = [];
  private fading: { to: Door | null } = { to: null };

  constructor(cfg: RunConfig, save?: RunSave) {
    this.cfg = cfg;
    this.rng = new Rng(cfg.seed); this.crng = new Rng(cfg.seed ^ 0x9e3779b9);
    this.net = !!cfg.players;
    this.seats = (cfg.players ?? [{ name: '', weapon: cfg.weapon, meta: cfg.meta, known: cfg.known, hw: 230, hh: 420 }]).map((c, i) => new Seat(i, c));
    this.cur = this.seats[0]!; this.standing = [...this.seats];
    if (save) this.restore(save);
    else {
      this.gods = rollGods(this.rng);
      this.rewardGod = this.rng.pick(this.gods);
      this.each(() => { this.rerolls = TUNE.rerolls + this.meta.rerolls; this.revives = this.meta.revive; this.recompute(); this.player.hp = this.player.maxHp; });
    }
  }

  // ───────── koltuklar
  get player(): Player { return this.cur.player; }
  get weapon(): WeaponId { return this.cur.cfg.weapon; }
  get meta(): MetaMods { return this.cur.cfg.meta; }
  get known(): string[] { return this.cur.cfg.known; }
  get boons(): Inst[] { return this.cur.boons; } set boons(v) { this.cur.boons = v; }
  get fusions(): Inst[] { return this.cur.fusions; } set fusions(v) { this.cur.fusions = v; }
  get charms(): Set<string> { return this.cur.charms; } set charms(v) { this.cur.charms = v; }
  get bargains(): Set<string> { return this.cur.bargains; }
  get bargainInst(): Inst[] { return this.cur.bargainInst; }
  get stats(): Stats { return this.cur.stats; } set stats(v) { this.cur.stats = v; }
  get hooks(): HookList { return this.cur.hooks; } set hooks(v) { this.cur.hooks = v; }
  get run(): RunStats { return this.cur.run; } set run(v) { this.cur.run = v; }
  get offer(): Offer | null { return this.cur.offer; } set offer(v) { this.cur.offer = v; }
  get offerReq(): OfferReq | null { return this.cur.offerReq; } set offerReq(v) { this.cur.offerReq = v; }
  get pending(): OfferReq[] { return this.cur.pending; } set pending(v) { this.cur.pending = v; }
  get pity(): number { return this.cur.pity; } set pity(v) { this.cur.pity = v; }
  get rerolls(): number { return this.cur.rerolls; } set rerolls(v) { this.cur.rerolls = v; }
  get charmTaken(): boolean { return this.cur.charmTaken; } set charmTaken(v) { this.cur.charmTaken = v; }
  get revives(): number { return this.cur.revives; } set revives(v) { this.cur.revives = v; }
  get ankaRegion(): number { return this.cur.ankaRegion; } set ankaRegion(v) { this.cur.ankaRegion = v; }
  get pickLog(): string[] { return this.cur.pickLog; } set pickLog(v) { this.cur.pickLog = v; }
  get lastPick(): Card | null { return this.cur.lastPick; } set lastPick(v) { this.cur.lastPick = v; }
  get birds(): Bird[] { return this.cur.birds; }
  /** Kam asasının yere bıraktığı yıldızlar, düşüş sırasıyla. */
  get stars(): Seat['stars'] { return this.cur.stars; }
  get starN(): number { return this.cur.starN; } set starN(v) { this.cur.starN = v; }
  get orbitA(): number { return this.cur.orbitA; } set orbitA(v) { this.cur.orbitA = v; }
  get orbitT(): number { return this.cur.orbitT; } set orbitT(v) { this.cur.orbitT = v; }
  get blizzard(): number { return this.cur.blizzard; } set blizzard(v) { this.cur.blizzard = v; }
  get twin(): Seat['twin'] { return this.cur.twin; }
  get view(): Seat['view'] { return this.cur.view; }
  /** Koşuda bulunan oyuncu sayısı, düşenler dahil. */
  get crew(): number { let n = 0; for (const s of this.seats) if (!s.gone) n++; return Math.max(1, n); }
  /** Koşudaki her oyuncu adına bir işi yapar. */
  each(fn: (s: Seat) => void, up = false): void {
    const was = this.cur;
    for (const s of this.seats) if (up ? s.up : !s.gone) { this.cur = s; fn(s); }
    this.cur = was;
  }
  private count(): void { this.standing = this.seats.filter((s) => s.up); }
  /** Pazarlıkların Erlik'e verdiği güç: birinin yapması yeter. */
  pact(id: string): boolean { return this.seats.some((s) => !s.gone && s.bargains.has(id)); }
  /** Gövdesiyle değen düşman ya da mermi: dokunduğu herkese vurur. */
  bump(x: number, y: number, r: number, dmg: number, src: string, dir: number): boolean {
    const was = this.cur; let any = false;
    for (const s of this.standing) if (hypot(s.player.x - x, s.player.y - y) < r + s.player.r) { this.cur = s; any = hurtPlayer(this, dmg, src, dir) || any; }
    this.cur = was; return any;
  }
  private someone(): Seat { const l = this.standing; return l.length > 1 ? this.crng.pick(l) : l[0] ?? this.seats[0]!; }
  static load(save: RunSave): World { return new World(save.cfg, save); }
  /** Yapıcıdan sonra bir kez çağrılır. */
  begin(): void { this.enterRoom(); }

  // ───────── yardımcılar
  get region(): number { return regionOf(this.room); }
  get idx(): number { return indexOf(this.room); }
  get timeScale(): number { return this.slowT > 0 ? this.slowScale : 1; }
  /** 0–1: üst üste öldürmelerin verdiği hız. */
  get frenzy(): number { return Math.min(1, this.streak / TUNE.streak.full); }
  get worldRate(): number { for (const s of this.seats) if (s.player.slowWorldT > 0) return 0.3; return 1; }

  emit(type: EventType, x: number, y: number, o?: EventExtra): void {
    if (this.events.length > 3000) this.events.length = 0;
    this.events.push({ type, x, y, dir: o?.dir ?? 0, v: o?.v ?? 0, x2: o?.x2 ?? 0, y2: o?.y2 ?? 0, id: o?.id ?? 0, s: o?.s ?? '', flag: o?.flag ?? false, heavy: o?.heavy ?? false, who: this.cur.i });
  }
  /** Yeni etkiyi kuyruğa koyar; derinlik sınırını aşan etki doğmaz. */
  fx(depth: number, fn: () => void): void { if (depth <= TUNE.fx.maxDepth) this.queue.push({ depth, who: this.cur.i, fn }); }
  later(t: number, depth: number, fn: () => void): void { if (depth <= TUNE.fx.maxDepth) this.timers.push({ t, depth, who: this.cur.i, fn }); }
  hit(e: Enemy, dmg: number, o: HitOpts): number { return hitEnemy(this, e, dmg, o); }
  query(x: number, y: number, r: number, cb: (e: Enemy) => void): void { this.grid.query(x, y, r, cb); }
  nearest(x: number, y: number, r: number, ok?: (e: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null, bd = r;
    for (const e of this.enemies) {
      if (!targetable(e)) continue;
      const d = hypot(e.x - x, e.y - y) - e.r;
      if (d < bd && (!ok || ok(e))) { bd = d; best = e; }
    }
    return best;
  }
  onScreen(x: number, y: number, pad: number): boolean { const v = this.view; return Math.abs(x - v.x) < v.hw + pad && Math.abs(y - v.y) < v.hh + pad; }
  hitstop(t: number): void {
    if (this.net) return;
    const add = Math.min(t, this.stopBudget) - this.freeze;
    if (add > 0) { this.freeze += add; this.stopBudget -= add; }
  }
  slow(t: number, k: number): void { if (this.net) return; this.slowT = Math.max(this.slowT, t); this.slowScale = k; }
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
    p.active = true; p.hostile = false; p.age = 0; p.hitIds.length = 0; p.homing = 0; p.src = ''; p.chill = 0; p.state = 0; p.bounce = 0; p.mul = 1; p.stay = false; p.pierce = 0; p.who = this.cur.i;
    return p;
  }
  newZone(): Zone { let z = this.zones.find((q) => !q.active); if (!z) { z = {} as Zone; this.zones.push(z); } z.active = true; z.who = this.cur.i; return z; }
  enemyShot(e: Enemy, kind: ProjKind, ang: number, speed: number, r: number, dmg: number): Proj {
    const q = this.newProj();
    q.kind = kind; q.hostile = true; q.x = q.px = e.x + cos(ang) * e.r; q.y = q.py = e.y + sin(ang) * e.r;
    q.vx = cos(ang) * speed; q.vy = sin(ang) * speed; q.ang = ang; q.r = r; q.dmg = dmg; q.life = 6; q.depth = 0; q.src = e.kind; q.dsrc = 'other';
    this.emit('shoot', e.x, e.y, { dir: ang, s: kind });
    return q;
  }
  /** Tehlike alanı açar. Haber verme süresi hiçbir zaman en alt sınırın altına inmez. */
  hazard(owner: Enemy | null, o: Partial<Hazard> & Pick<Hazard, 'shape' | 'x' | 'y' | 'windup' | 'dmg'>): Hazard {
    let h = this.hazards.find((q) => !q.active);
    if (!h) { h = {} as Hazard; this.hazards.push(h); }
    Object.assign(h, { active: true, r: 60, r2: 0, ang: 0, arc: 1, len: 100, w: 20, t: 0, linger: 0, struck: false, hit: 0, who: this.cur.i, owner: owner ? owner.id : 0, bound: !!owner, src: owner ? owner.kind : 'other', visual: false, style: '', gap: 0, gapW: 0, spin: 0, then: null }, o);
    h.windup = Math.max(TUNE.minTelegraph, h.windup);
    return h;
  }
  cancelAttack(e: Enemy): void {
    for (const h of this.hazards) if (h.active && h.owner === e.id && (!h.struck || h.linger > 0)) h.active = false;
    if (!e.boss && (e.state === 'windup' || e.state === 'charge')) { e.state = 'move'; e.cd = Math.max(e.cd, 0.7); }
  }
  clearHostile(): void { for (const h of this.hazards) h.active = false; for (const p of this.projs) if (p.hostile) p.active = false; }
  daggersOut(): number { let n = 0; for (const p of this.projs) if (p.active && p.kind === 'dagger' && p.who === this.cur.i) n++; return n; }
  recallDaggers(): void {
    this.emit('recall', this.player.x, this.player.y);
    for (const p of this.projs) if (p.active && p.kind === 'dagger' && p.who === this.cur.i) { turnBack(p); p.dmg = 22; p.stay = false; }
  }
  reflectAround(x: number, y: number, r: number): void {
    for (const p of this.projs) if (p.active && p.hostile && hypot(p.x - x, p.y - y) < r + p.r) {
      p.hostile = false; p.vx *= -2.4; p.vy *= -2.4; p.ang += Math.PI; p.dmg = 30; p.depth = 1; p.dsrc = 'charm'; p.life = 2; p.pierce = 1; p.homing = 4; p.who = this.cur.i;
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
    for (const b of this.birds) if (b.active) { b.state = 'flock'; b.t = 0; b.vx = cos(ang); b.vy = sin(ang); b.hitIds.length = 0; }
  }

  // ───────── build
  recompute(): void {
    const s = baseStats();
    this.hooks = emptyHooks();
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
    p.maxHp = Math.round((TUNE.player.hp + this.meta.hp + this.cur.vigor) * (this.bargains.has('kalp') ? 0.5 : 1));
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
  /** Azami canı koşu boyunca artırır, bir miktar da iyileştirir. */
  addVigor(n: number): void { const p = this.player, b = p.maxHp; this.cur.vigor += n; this.recompute(); this.emit('vigor', p.x, p.y, { v: p.maxHp - b }); this.heal(TUNE.vigor.heal); }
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
    if (this.net) { this.nextOffer(); return true; }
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
    if (!r) { this.offerReq = null; if (!this.net) this.afterOffers(); return; }
    this.offerReq = r;
    this.offer = makeOffer(this, r); this.cur.offerT = 0;
    if (this.phase !== 'offer') this.setPhase('offer');
    this.emit('offer', 0, 0, { s: this.offer.kind });
  }
  private afterOffers(): void { if (!this.begun) { this.begun = true; this.setPhase('intro'); } else this.openDoors(); }
  /** Birlikte oyunda bir oyuncunun kart seçimi. */
  command(seat: number, c: SeatCmd): void {
    const s = this.seats[seat]; if (!s) return;
    const was = this.cur; this.cur = s;
    if (c === 'reroll') this.reroll(); else if (c === 'decline') this.decline(); else this.pick(c);
    this.cur = was;
  }
  /** Oyuncu gelmediyse ya da süresi dolduysa kartını oyun seçer: en nadir olanı. */
  private autoPick(): void {
    for (let k = 0; k < 8 && this.offer; k++) {
      const o = this.offer; let b = 0; o.cards.forEach((c, i) => { if (c.rarity > o.cards[b]!.rarity) b = i; });
      if (o.kind === 'bargain' || !o.cards.length) this.decline(); else this.pick(b);
    }
  }
  /** Bağlantısı kopan oyuncu sahneden çekilir, dönen bir arkadaşının yanında belirir. */
  setGone(seat: number, gone: boolean): void {
    const s = this.seats[seat]; if (!s || s.gone === gone) return;
    const was = this.cur; this.cur = s; const p = s.player;
    s.gone = gone; s.vote = -1; p.act = 'none'; p.dashT = 0; p.vx = p.vy = p.lungeX = p.lungeY = 0;
    if (gone) { this.autoPick(); for (const q of this.projs) if (!q.hostile && q.who === seat) q.active = false; for (const z of this.zones) if (z.who === seat) z.active = false; for (const b of s.birds) b.active = false; s.stars.length = 0; }
    else { const o = this.standing[0]?.player; if (o) { p.x = p.px = o.x + 40; p.y = p.py = o.y + 10; collide(this.arena, p, p.r, true); } p.iframes = 2; if (p.hp <= 0) p.hp = Math.round(p.maxHp * TC.clearHp); p.down = false; p.reviveT = 0; }
    this.count(); this.cur = was;
    if (gone && !this.standing.length && this.seats.some((x) => !x.gone) && this.phase !== 'dead' && this.phase !== 'won') { this.cur = this.seats.find((x) => !x.gone)!; this.allDown(this.cur.run.killer); }
  }

  // ───────── güç tadımı
  startTaste(id: string, prep: PowerDef['prep']): void {
    const p = this.player;
    this.setPhase('taste');
    this.tasteT = TUNE.taste.time; this.tasteGauge = p.gauge;
    const hp = TUNE.taste.hp * this.hpScale;
    for (let i = 0; i < TUNE.taste.dummies; i++) {
      const a = (i / TUNE.taste.dummies) * 6.283 + 0.5, r = 92 + (i % 2) * 42;
      let x = p.x + cos(a) * r, y = p.y + sin(a) * r;
      if (edgeDist(this.arena, x, y) < 30) { x = p.x - cos(a) * r * 0.7; y = p.y - sin(a) * r * 0.7; }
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
    const crew = this.crew, more = crew - 1;
    if (this.stage === 'spring') this.arena = buildArena(SPRING_LAYOUT, this.region, 90, TUNE.room.spring);
    else if (this.stage === 'boss') this.arena = buildArena(reg.bossLayout, this.region, 91, TUNE.room.boss);
    else {
      let l = this.idx === 0 && this.region === 0 ? 0 : this.rng.int(reg.layouts.length);
      if (l === this.layout) l = (l + 1) % reg.layouts.length;
      this.layout = l;
      this.arena = buildArena(reg.layouts[l]!, this.region, l, TUNE.room.size);
    }
    this.count(); this.cur = this.standing[0] ?? this.seats[0]!;
    let k = 0;
    this.each(() => {
      const p = this.player;
      p.x = p.px = (k++ - more / 2) * 56; p.y = p.py = this.arena.h / 2 - (this.stage === 'room' ? 230 : 70); collide(this.arena, p, p.r, true); p.px = p.x; p.py = p.y; p.face = -Math.PI / 2; p.vx = p.vy = 0;
      this.twin.x = this.twin.px = p.x - 30; this.twin.y = this.twin.py = p.y + 20;
      for (const b of this.birds) { b.x = b.px = p.x; b.y = b.py = p.y; }
      if (!this.freeView) { this.view.x = p.x; this.view.y = p.y; }
    });
    const n = this.room;
    this.hpScale = (1 + TUNE.scale.hp * (n - 1)) * (1 + TC.hp * more); this.dmgScale = TUNE.scale.hit * (1 + TUNE.scale.dmg * (n - 1)) * (1 + TC.dmg * more);
    this.rate = 1 + TUNE.scale.rate * (n - 1); this.pace = 1 + TUNE.scale.pace * (n - 1);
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
      if (reg.boss === 'erlik' && this.pact('kan')) this.enemyDmg = 1.2;
      this.setPhase('bossIntro');
      this.emit('bossIntro', b.x, b.y, { s: reg.boss });
    } else if (this.isShadowRoom()) {
      const sy = -this.arena.h * 0.18;
      // Karşılaşma net görünsün: tanışma hattındaki engeller kalkar.
      this.arena.pillars = this.arena.pillars.filter((q) => Math.abs(q.x) > 150 || q.y < sy - 110);
      this.arena.pits = this.arena.pits.filter((q) => Math.abs(q.x) > 130 || q.y < sy - 90);
      const b = this.spawnEnemy('golge', 0, sy, 0);
      this.boss = b; b.wait = 0.6; this.roomHp = b.maxHp;
      this.setPhase('bossIntro');
      this.emit('shadowMeet', b.x, b.y, { s: this.cfg.shadow!.killer });
    } else {
      this.waves = buildWaves(this.rng, n, crew);
      this.waveI = 0; this.waveT = 0.35;
      this.roomHp = this.waves.flat().reduce((s, k) => s + (ENEMIES[k].hp + (k === 'hortlak' ? ENEMIES.cor.hp * 2 : 0)) * this.hpScale, 0);
      const c = this.cfg.cile === 1 || this.cfg.cile === 5;
      this.eliteLeft = (this.reward === 'elite' ? 2 + this.region : 0) + (n > 2 && this.rng.chance(0.3 + this.region * 0.2) ? 1 : 0) + (c && n > 1 ? 1 + this.rng.int(2) : 0) + (n > 1 ? TC.elites * more : 0);
    }
    this.roomHp /= crew;
    this.each(() => { for (const h of this.hooks.onRoom) h.fn(this, h.inst); });
    if (!this.begun) {
      this.each(() => {
        if (this.meta.startBoon <= 0 || n !== 1 || this.boons.length) return;
        this.pending.push({ kind: 'boon', god: this.rng.pick(this.gods), bump: this.meta.startBoon - 1, min: 0 });
        this.nextOffer();
      });
      if ((this.phase as Phase) !== 'offer') this.begun = true;
    }
    this.grid.rebuild(this.enemies);
  }
  isShadowRoom(): boolean { return !!this.cfg.shadow && !this.shadowDone && this.stage === 'room' && this.idx === 4 && this.region === this.cfg.shadow.region; }

  private clearRoom(): void {
    for (const e of this.enemies) { e.alive = false; this.pool.push(e); }
    this.enemies.length = 0; this.queue.length = 0; this.timers.length = 0;
    for (const l of [this.projs, this.hazards, this.zones]) for (const o of l) o.active = false;
    this.doors = []; this.orb = null; this.springAt = null; this.boss = null; this.drops.length = 0; this.doorT = 0; this.streak = 0; this.streakT = 0;
    this.edge = this.edgeTo = 0; this.dark = 0; this.freeze = 0; this.slowT = 0; this.waves = [];
    for (const s of this.seats) { this.cur = s; this.clearSeat(s); }
    this.cur = this.seats[0]!;
  }
  private clearSeat(s: Seat): void {
    const p = s.player; s.offer = null; s.offerReq = null; s.pending = []; s.stars.length = 0; s.vote = -1; p.down = false; p.reviveT = 0; if (p.hp <= 0) p.hp = 1;
    p.act = 'none'; p.dashT = 0; p.combo = 0; p.suretT = 0; p.suretGod = null; p.slowWorldT = 0; p.dashCharges = this.stats.dashCharges; p.specialCd = 0; p.step = 0; p.lungeX = p.lungeY = 0; p.perfectReady = false;
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number, delay: number, elite = false): Enemy {
    const d = ENEMIES[kind];
    const e: Enemy = this.pool.pop() ?? ({ thrownHit: [] as number[] } as unknown as Enemy);
    const scaleHp = d.boss && kind !== 'golge' ? (TUNE.bossHp[kind] ?? 1) * (1 + TC.boss * (this.crew - 1)) : this.hpScale, scaleDmg = d.boss && kind !== 'golge' ? TUNE.bossDmg[kind] ?? 1 : this.dmgScale;
    Object.assign(e, {
      id: this.nextId++, kind, alive: true, x, y, px: x, py: y, kx: 0, ky: 0, r: d.r * (elite ? 1.25 : 1), mass: d.mass * (elite ? 1.8 : 1),
      hp: d.hp * scaleHp * (elite ? TUNE.elite.hp : 1), shield: 0, maxShield: 0, dmg: d.dmg * scaleDmg * (elite ? TUNE.elite.dmg : 1), speed: d.speed,
      face: Math.PI / 2, state: 'move', t: 0, dur: 0, cd: this.crng.range(0.3, 1.2), n: 0, tx: 0, ty: 0, ang: this.crng.range(0, 6.28), flying: !!d.flying,
      elite, trait: elite ? this.crng.pick(['kalkan', 'patlak', 'hizli', 'halka'] as const) : '', traitT: 0.5, dummy: false, boss: !!d.boss, hidden: false,
      burn: 0, burnT: 0, burnTick: 0.5, burnPow: 1, burnDepth: 0, chill: 0, chillT: 0, frozen: 0, freezeImm: 0, slowT: 0, shock: 0, steamed: false, stun: 0, thrown: 0,
      flash: 0, squash: 0, spawnT: delay, age: 0, moving: false, gen: null, wait: 0, phase: 1, eye: 0, heads: 7, atkName: '', atkT: 0, lastAtk: '', say: 0, aim: this.cur.i, aimT: 0, by: this.cur.i, burnBy: this.cur.i, chillBy: this.cur.i,
    });
    e.maxHp = e.hp; e.thrownHit.length = 0;
    this.enemies.push(e);
    this.emit('enemySpawn', x, y, { s: kind, v: delay, id: e.id, flag: elite });
    return e;
  }

  private spawnWave(): void {
    const list = this.waves[this.waveI++]!;
    let pack: { x: number; y: number } | null = null, k = 0;
    for (const kind of list) {
      const def = ENEMIES[kind];
      if (!def.pack || k % def.pack === 0) this.cur = this.someone();
      const p = this.player;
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
      if (!this.net) this.freeze = TUNE.hitstop.boss;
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
    const all = this.phase !== 'fight';
    if (this.streakT > 0 && this.phase === 'fight') { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const o = this.drops[i]!; let near = Infinity;
      for (const s of this.standing) { const q = hypot(s.player.x - o.x, s.player.y - o.y); if (q < near) { near = q; this.cur = s; } }
      const p = this.player, dx = p.x - o.x, dy = p.y - o.y, d = hypot(dx, dy) || 1;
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
    this.cur = this.someone(); const p = this.player, more = this.crew - 1; let alive = 0; for (const e of this.enemies) if (e.alive && !e.boss) alive++;
    if (alive >= TUNE.bossAdds.cap + TC.adds * 2 * more) return;
    const q = freeSpot(this.arena, this.crng, p.x, p.y, 170, 340);
    for (let i = 0; i < TUNE.bossAdds.n + this.region + TC.adds * more; i++) this.spawnEnemy('cor', q.x + this.crng.range(-40, 40), q.y + this.crng.range(-40, 40), 0.5 + this.crng.range(0, 0.4));
  }
  private orbAt = { x: 0, y: 0 };
  private finishFight(x: number, y: number, boss: boolean): void {
    this.clearHostile();
    this.orbAt = { x, y };
    this.setPhase('clear');
    this.dark = 0;
    this.each((s) => { this.run.rooms = this.room; if (s.player.down) this.raise(s, TC.clearHp); });
    this.emit('roomClear', x, y, { v: this.room, flag: boss });
  }
  private grant(): void {
    const r = this.reward;
    if (this.stage === 'boss') this.ember += TUNE.meta.perBoss; else if (r === 'ember') this.ember += TUNE.reward.ember + this.region * 5;
    if (this.boss?.kind === 'golge') this.shadowDone = true;
    this.emit('rewardTaken', this.player.x, this.player.y, { s: this.stage === 'boss' ? 'boss' : r });
    if (this.net) this.setPhase('offer');
    this.each(() => this.grantSeat());
  }
  private grantSeat(): void {
    const r = this.reward, g = this.rewardGod;
    this.pending = [];
    if (this.boss?.kind === 'golge') { this.run.shadowBeaten = true; this.pending.push({ kind: 'inherit' }); }
    if (this.stage === 'boss') {
      this.heal(TUNE.reward.regionHeal + this.meta.regionHeal);
      const god = this.rng.weighted(this.gods, (x) => (godCount(this, x) > 0 ? TUNE.godBias : 1));
      this.pending.push({ kind: 'boon', god, bump: 0, min: 2 });
    } else {
      if (r === 'boon' && g) this.pending.push({ kind: 'boon', god: g, bump: 0, min: 0 });
      else if (r === 'elite' && g) this.pending.push({ kind: 'boon', god: g, bump: 1, min: 1 });
      else if (r === 'charm') this.pending.push({ kind: 'charm' });
      else if (r === 'bargain') this.pending.push({ kind: 'bargain' });
      else if (r === 'heal') this.heal(TUNE.reward.heal);
      else if (r === 'hp') this.addVigor(TUNE.vigor.add[this.region]!);
      if (this.idx === 4 && this.region < 2 && !this.charmTaken && r !== 'charm') this.pending.push({ kind: 'charm' });
    }
    this.nextOffer();
  }
  private openDoors(): void {
    this.setPhase('doors'); this.doorT = 0; for (const s of this.seats) s.vote = -1;
    const at = this.standing.length ? this.standing.map((s) => s.player) : [this.player];
    if (this.stage === 'room' && this.idx === 4) this.doors = placeDoors(this.arena, [{ reward: 'heal', god: null }], 'spring', at);
    else {
      if (this.stage === 'boss') for (const s of this.seats) s.charmTaken = false;
      const list = rollDoors(this.rng, this.room + 1, {
        gods: this.gods, owned: Object.fromEntries(GOD_IDS.map((g) => [g, godCount(this, g)])) as Record<GodId, number>,
        charmTaken: this.charmTaken, hpRatio: this.player.hp / this.player.maxHp, bargains: this.bargains.size, cile: this.cfg.cile,
      });
      this.doors = placeDoors(this.arena, list, 'room', at);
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
    if (this.net) this.handoff = this.save(); else this.enterRoom();
  }

  fatal(src: string): void {
    const p = this.player;
    for (const h of this.hooks.onFatal) if (h.fn(this, h.inst)) return;
    if (this.revives > 0) { this.revives--; this.reviveWith(Math.round(p.maxHp * 0.4), 'kok'); return; }
    p.hp = 0; this.run.killer = src;
    if (this.net) {
      p.down = true; p.reviveT = 0; p.act = 'none'; p.dashT = 0; p.vx = p.vy = p.lungeX = p.lungeY = 0; p.suretT = 0; p.suretGod = null; p.slowWorldT = 0; p.shield = 0; this.stars.length = 0; this.cur.vote = -1;
      this.count(); this.emit('down', p.x, p.y, { s: src });
      if (this.standing.length) return;
    }
    this.allDown(src);
  }
  private allDown(src: string): void {
    this.setPhase('dead');
    this.slow(1.2, 0.2);
    this.emit('death', this.player.x, this.player.y, { s: src });
  }
  /** Yerdeki oyuncuyu ayağa kaldırır. */
  private raise(s: Seat, k: number): void {
    const was = this.cur, p = s.player; this.cur = s;
    p.down = false; p.reviveT = 0; p.hp = Math.max(1, Math.round(p.maxHp * k)); p.iframes = 2; p.hurtT = 0; this.count();
    this.emit('helped', p.x, p.y); this.cur = was;
  }
  /** Yerdekinin yanında duran arkadaşı onu kaldırır; iki kişi daha çabuk kaldırır. */
  private updateDowned(dt: number): void {
    if (!this.net) return;
    for (const s of this.seats) {
      const p = s.player; if (s.gone || !p.down) continue;
      let n = 0; for (const o of this.standing) if (hypot(o.player.x - p.x, o.player.y - p.y) < TC.reviveR) n++;
      p.reviveT = n ? p.reviveT + (dt * (1 + (n - 1) * 0.5)) / TC.reviveT : Math.max(0, p.reviveT - dt * 0.25);
      if (p.reviveT >= 1) this.raise(s, TC.reviveHp);
    }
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
  step(inp: Input | Input[]): void {
    this.tick++;
    this.cur = this.standing[0] ?? this.seats[0]!;
    this.advance(Array.isArray(inp) ? inp : [inp]);
    this.cur = this.seats[this.me] ?? this.seats[0]!;
  }
  private advance(list: Input[]): void {
    const dt = TUNE.dt;
    for (const s of this.seats) {
      const p = s.player, inp = list[s.i] ?? s.inp, t = s.twin; s.inp = s.up && !(this.net && s.offer) ? inp : IDLE;
      p.px = p.x; p.py = p.y; t.px = t.x; t.py = t.y;
      if (s.inp.attackDown) p.bufAtk = TUNE.player.buffer;
      if (s.inp.dashDown) p.bufDash = TUNE.player.buffer;
      if (s.inp.specialDown) p.bufSpec = TUNE.player.buffer;
      if (s.inp.ultDown) p.bufUlt = TUNE.player.buffer;
    }
    for (const e of this.enemies) { e.px = e.x; e.py = e.y; }
    for (const q of this.projs) if (q.active) { q.px = q.x; q.py = q.y; }
    if ((this.phase === 'offer' && !this.net) || this.phase === 'won' || this.handoff) return;
    if (this.slowT > 0) this.slowT -= dt / this.slowScale;
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.stopBudget = Math.min(TUNE.hitstop.budget, this.stopBudget + TUNE.hitstop.regen * dt);
    this.time += dt; this.phaseT += dt;
    if (this.phase === 'dead') { updateProjs(this, dt, dt); return; }
    for (const s of this.seats) s.run.time += dt;

    this.grid.rebuild(this.enemies);
    this.each((s) => { updatePlayer(this, s.inp, dt); if (!this.freeView) { this.view.x = s.player.x; this.view.y = s.player.y; } updateStars(this, dt); this.updateTwin(dt); }, true);
    updateEnemies(this, dt);
    updateHazards(this, dt * this.worldRate);
    updateProjs(this, dt, dt * this.worldRate);
    updateZones(this, dt);
    this.each(() => { updateBirds(this, dt); for (const h of this.hooks.onTick) h.fn(this, h.inst, dt); }, true);
    this.updateArena(dt);
    this.updateDrops(dt);
    this.updateDowned(dt);
    this.runTimers(dt);
    this.runQueue();
    this.sweep();
    this.cur = this.standing[0] ?? this.seats[0]!;
    this.updatePhase(dt);
  }
  private runTimers(dt: number): void {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i]!; t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); this.queue.push({ depth: t.depth, who: t.who, fn: t.fn }); }
    }
  }
  private runQueue(): void {
    let n = 0;
    while (this.queue.length && n < TUNE.fx.perStep) { const q = this.queue.shift()!; this.cur = this.seats[q.who]!; q.fn(); n++; }
    this.fxProcessed = n;
  }
  get queued(): number { return this.queue.length; }
  private sweep(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]!; if (!e.alive) { this.enemies.splice(i, 1); if (e !== this.boss) this.pool.push(e); } }
  }
  private updateTwin(dt: number): void {
    if (!this.bargains.has('golge')) return;
    const p = this.player, t = this.twin;
    const tx = p.x - cos(p.face) * 44 - sin(p.face) * 22, ty = p.y - sin(p.face) * 44 + cos(p.face) * 22;
    const f = 1 - exp(-dt * 6); t.x += (tx - t.x) * f; t.y += (ty - t.y) * f; t.swing = Math.max(0, t.swing - dt);
  }
  private updateArena(dt: number): void {
    if (this.dark > 0) this.dark -= dt;
    if (this.edgeTo > this.edge) this.edge = Math.min(this.edgeTo, this.edge + dt * 34);
    if (this.phase !== 'fight') return;
    if (this.edge > 12) this.each((s) => { const p = s.player; if (p.dashT > 0 || edgeDist(this.arena, p.x, p.y) >= this.edge) { s.edgeTick = 0.45; return; }
      s.edgeTick -= dt;
      if (s.edgeTick <= 0) { s.edgeTick = 0.7; if (p.iframes <= 0 && p.hp > 0) { p.hp -= 5; p.hurtT = 0.25; this.emit('hurt', p.x, p.y, { v: 5, s: 'edge' }); if (this.immortal && p.hp < 1) p.hp = 1; if (p.hp <= 0) this.fatal('edge'); } }
    }, true);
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
          if (this.waveT <= 0 && alive + next <= TUNE.wave.alive + TC.alive * (this.crew - 1) && (few || this.waveT < -TUNE.wave.patience)) { this.spawnWave(); this.waveT = TUNE.wave.gap; }
        } else if (!this.enemies.length && this.waveI > 0) this.finishFight(p.x, p.y, false);
        break;
      case 'clear':
        if (this.phaseT > (this.stage === 'boss' ? 1.4 : 0.28)) {
          if (this.stage === 'boss' && this.region === LAST_REGION) { this.ember += TUNE.meta.perBoss; this.setPhase('won'); this.emit('victory', p.x, p.y); break; }
          this.orb = { x: this.orbAt.x, y: this.orbAt.y, t: 0, kind: this.stage === 'boss' ? 'boon' : this.reward, god: this.stage === 'boss' ? null : this.rewardGod };
          this.setPhase('orb'); this.emit('reward', this.orb.x, this.orb.y, { s: this.orb.god ?? this.orb.kind });
        }
        break;
      case 'orb': {
        const o = this.orb!; o.t += dt;
        const k = o.t < 0.28 ? 0 : 1 - exp(-dt * (4 + (o.t - 0.28) * 18));
        o.x += (p.x - o.x) * k; o.y += (p.y - o.y) * k;
        if (o.t > 0.28 && hypot(o.x - p.x, o.y - p.y) < 20) { this.orb = null; this.grant(); }
        break;
      }
      case 'taste':
        if (this.previewMode) break;
        this.tasteT -= dt; if (this.tasteT <= 0) this.endTaste();
        break;
      case 'offer': this.waitOffers(dt); break;
      case 'doors': {
        const s = this.springAt;
        if (s && !s.used && this.standing.some((o) => hypot(o.player.x - s.x, o.player.y - s.y) < 62)) { s.used = true; this.each(() => this.heal(TUNE.reward.spring)); this.emit('rewardTaken', s.x, s.y, { s: 'spring' }); }
        if (this.net) { this.voteDoors(dt); break; }
        if (this.phaseT > 0.25) for (const d of this.doors) if (hypot(p.x - d.x, p.y - d.y) < 44) { this.chooseDoor(d); break; }
        break;
      }
      case 'transit': if (this.phaseT > 0.24) this.throughDoor(); break;
      default: break;
    }
  }
  /** Herkes kartını seçince oda açılır; süresi dolanın yerine oyun seçer. */
  private waitOffers(dt: number): void {
    let left = false;
    this.each((s) => { if (!s.offer) return; s.offerT += dt; if (s.offerT > TC.offerTime) this.autoPick(); if (s.offer) left = true; });
    if (!left) this.afterOffers();
  }
  /** Kapıda durmak oy vermektir. Herkes seçince ya da süre dolunca en çok oy alan kapı açılır. */
  private voteDoors(dt: number): void {
    if (this.phaseT < 0.4) return;
    const votes = this.doors.map(() => 0); let n = 0;
    for (const s of this.standing) {
      let v = -1; this.doors.forEach((d, i) => { if (v < 0 && hypot(s.player.x - d.x, s.player.y - d.y) < TC.doorR) v = i; });
      if (v !== s.vote) { s.vote = v; if (v >= 0) { this.cur = s; this.emit('vote', s.player.x, s.player.y, { v }); } }
      if (v >= 0) { votes[v]!++; n++; }
    }
    this.doorT = n ? this.doorT + dt : 0;
    if (!n || (n < this.standing.length && this.doorT < TC.doorTime)) return;
    let b = 0; votes.forEach((v, i) => { if (v > votes[b]!) b = i; });
    if (n < this.standing.length || this.doorT > 0.35) this.chooseDoor(this.doors[b]!);
  }
  skipIntro(): void { if (this.phase === 'bossIntro' && this.phaseT > 0.5) this.phaseT = Math.max(this.phaseT, 2.4); }

  // ───────── kayıt
  save(): RunSave {
    const s = (l: Inst[]): SavedInst[] => l.map((i) => ({ id: i.id, level: i.level, rarity: i.rarity, n: i.n }));
    const seats = this.net ? this.seats.map((o): SeatSave => ({
      hp: o.player.hp, gauge: o.player.gauge, boons: s(o.boons), fusions: s(o.fusions), charms: [...o.charms], bargains: [...o.bargains], pity: o.pity, rerolls: o.rerolls,
      charmTaken: o.charmTaken, revives: o.revives, ankaRegion: o.ankaRegion, vigor: o.vigor, stats: { ...o.run }, pickLog: [...o.pickLog], gone: o.gone,
      birds: o.birds.filter((b) => b.active && !b.temp).map((b) => ({ kind: b.kind, life: b.life, pow: b.pow })),
    })) : undefined;
    return {
      ...(seats ? { seats } : {}),
      cfg: this.cfg, rng: this.rng.s, crng: this.crng.s, room: this.room, stage: this.stage, reward: this.reward, god: this.rewardGod,
      hp: this.player.hp, gauge: this.player.gauge, boons: s(this.boons), fusions: s(this.fusions), charms: [...this.charms], bargains: [...this.bargains],
      gods: [...this.gods], pity: this.pity, rerolls: this.rerolls, ember: this.ember, charmTaken: this.charmTaken, revives: this.revives, ankaRegion: this.ankaRegion, vigor: this.cur.vigor,
      shadowDone: this.shadowDone, layout: this.layout, stats: { ...this.run }, pickLog: [...this.pickLog], begun: this.begun,
    };
  }
  private restore(s: RunSave): void {
    this.rng.s = s.rng; this.crng.s = s.crng; this.room = s.room; this.stage = s.stage; this.reward = s.reward; this.rewardGod = s.god;
    this.gods = s.gods; this.ember = s.ember; this.shadowDone = s.shadowDone; this.layout = s.layout; this.begun = s.begun;
    if (!s.seats) { this.restoreSeat(s); return; }
    this.seats.forEach((o, i) => {
      const v = s.seats![i]; if (!v) return;
      this.cur = o; this.restoreSeat(v); o.gone = v.gone;
      for (const b of v.birds) this.addBird(b.kind, 26, b.pow); o.birds.forEach((b, k) => { b.life = v.birds[k]!.life; });
    });
    this.events.length = 0; this.count(); this.cur = this.seats[0]!;
  }
  private restoreSeat(s: Omit<SeatSave, 'gone' | 'birds'>): void {
    const l = (a: SavedInst[]): Inst[] => a.map((i) => ({ id: i.id, level: i.level, rarity: i.rarity, m: 1, n: i.n, t: 0, a: 0 }));
    this.boons = l(s.boons.filter((b) => BOON_BY_ID[b.id])); this.fusions = l(s.fusions.filter((f) => FUSION_BY_ID[f.id]));
    this.charms = new Set(s.charms.filter((c) => CHARM_DEF[c])); 
    for (const b of s.bargains) if (BARGAIN_DEF[b]) this.addBargain(b);
    this.pity = s.pity; this.rerolls = s.rerolls; this.charmTaken = s.charmTaken; this.revives = s.revives;
    this.cur.vigor = Number.isFinite(s.vigor) ? s.vigor! : 0; this.ankaRegion = s.ankaRegion; this.run = { ...newRunStats(), ...s.stats }; this.pickLog = [...s.pickLog];
    this.recompute();
    this.player.hp = Math.min(this.player.maxHp, s.hp); this.player.gauge = s.gauge; this.player.dashCharges = this.stats.dashCharges;
  }

  // ───────── geliştirici ve önizleme
  debugClear(): void { for (let k = 0; k < 2; k++) for (const e of [...this.enemies]) if (e.alive && !e.dummy) { this.waveI = this.waves.length; e.shield = 0; e.hidden = false; e.spawnT = 0; hitEnemy(this, e, 1e6, { depth: 2, src: 'other' }); } }
  debugGoto(room: number, stage: 'room' | 'spring' | 'boss'): void { this.room = room; this.stage = stage; this.begun = true; if (stage === 'room') { this.reward = 'boon'; this.rewardGod = this.rng.pick(this.gods); } this.enterRoom(); }
  debugBoon(id: string): void { const d = BOON_BY_ID[id]; if (d) { const c = boonCard(this, d, 1); if (c.level <= 3) this.addBoon(id, c.rarity, c.level); } else if (FUSION_BY_ID[id]) this.addFusion(id); else if (CHARM_DEF[id]) this.addCharm(id); else if (BARGAIN_DEF[id]) this.addBargain(id); }
  setupPreview(): void {
    this.previewMode = true; this.begun = true;
    this.arena = buildArena(PREVIEW_LAYOUT, this.region, 92, 1);
    this.player.x = this.player.px = 0; this.player.y = this.player.py = 0;
    this.setPhase('taste');
  }
  ventName(src: string): string { return VENT_NAMES[Number(src.slice(4))] ?? 'yer ateşi'; }
}
