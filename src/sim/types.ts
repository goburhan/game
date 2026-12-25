import type { World } from './world';

export type GodId = 'ulgen' | 'od' | 'ayaz' | 'yel' | 'umay';
export type Slot = 'attack' | 'special' | 'dash' | 'ult';
export type BoonSlot = Slot | 'passive';
export type Rarity = 0 | 1 | 2 | 3;
export type WeaponId = 'kilic' | 'hancer' | 'gurz' | 'asa';
export type RewardKind = 'boon' | 'charm' | 'heal' | 'ember' | 'bargain' | 'elite' | 'hp';
export type EnemyKind =
  | 'kormos' | 'cor' | 'hortlak' | 'kozcu' | 'boynuzlu' | 'balbal' | 'albasti' | 'kuzgun' | 'davulcu' | 'yarik'
  | 'kukla' | 'golge' | 'tepegoz' | 'kenevir' | 'yelbegen' | 'erlik' | 'ikiz';
export type EliteTrait = '' | 'kalkan' | 'patlak' | 'hizli' | 'halka';
export type DmgSrc =
  | 'attack' | 'special' | 'dash' | 'ult' | 'lightning' | 'burn' | 'fire' | 'ice' | 'wind' | 'bird'
  | 'steam' | 'shadow' | 'charm' | 'other';

export interface Input {
  mx: number; my: number;
  attack: boolean; special: boolean;
  attackDown: boolean; specialDown: boolean; dashDown: boolean; ultDown: boolean;
}
export const emptyInput = (): Input => ({
  mx: 0, my: 0, attack: false, special: false, attackDown: false, specialDown: false, dashDown: false, ultDown: false,
});

export interface Player {
  x: number; y: number; px: number; py: number;
  vx: number; vy: number; face: number; r: number;
  hp: number; maxHp: number; shield: number; shieldT: number;
  act: 'none' | 'attack' | 'special' | 'charge' | 'spin' | 'ult';
  actT: number; actHit: boolean; step: number; comboT: number; aim: number;
  actDur: number; chargeV: number; spinTick: number; swingId: number;
  lungeX: number; lungeY: number; castX: number; castY: number;
  dashT: number; dashAng: number; dashX: number; dashY: number; dashCharges: number; dashRe: number; dashSpeed: number;
  dashHit: number[];
  iframes: number; specialCd: number; specialMax: number;
  gauge: number; suretT: number; suretGod: GodId | null;
  bufAtk: number; bufDash: number; bufSpec: number; bufUlt: number;
  perfectReady: boolean; perfectSwing: boolean;
  combo: number; comboHitT: number; hitCount: number; atkBuffT: number; atkBuff: number;
  hurtT: number; moving: boolean; walked: number;
  slowWorldT: number;
  /** yere düştü; bir arkadaşı kaldırana kadar bekler */ down: boolean; reviveT: number;
}

export interface Enemy {
  id: number; kind: EnemyKind; alive: boolean;
  x: number; y: number; px: number; py: number;
  kx: number; ky: number; r: number; mass: number;
  hp: number; maxHp: number; shield: number; maxShield: number; dmg: number; speed: number;
  face: number; state: string; t: number; dur: number; cd: number; n: number;
  tx: number; ty: number; ang: number; flying: boolean;
  elite: boolean; trait: EliteTrait; traitT: number; dummy: boolean; boss: boolean; hidden: boolean;
  burn: number; burnT: number; burnTick: number; burnPow: number; burnDepth: number;
  chill: number; chillT: number; frozen: number; freezeImm: number; slowT: number;
  shock: number; steamed: boolean; stun: number; thrown: number; thrownHit: number[];
  flash: number; squash: number; spawnT: number; age: number; moving: boolean;
  gen: Generator<number, void, void> | null; wait: number; phase: number; eye: number; heads: number;
  atkName: string; atkT: number; lastAtk: string; say: number;
  /** hedef aldığı, son vuran, yakan ve üşüten oyuncuların koltukları */ aim: number; aimT: number; by: number; burnBy: number; chillBy: number;
}

export interface Hazard {
  active: boolean; shape: 'circle' | 'line' | 'cone' | 'ring';
  x: number; y: number; r: number; r2: number; ang: number; arc: number; len: number; w: number;
  t: number; windup: number; linger: number; dmg: number; struck: boolean; /** vurduğu koltukların bit kümesi */ hit: number; who: number;
  owner: number; bound: boolean; src: string; visual: boolean; style: string;
  gap: number; gapW: number; spin: number; then: (() => void) | null;
}

export type ProjKind =
  | 'ember' | 'rock' | 'wind' | 'ice' | 'shard' | 'feather' | 'dagger' | 'crescent' | 'spit' | 'orb' | 'star' | 'comet' | 'leaf';
export interface Proj {
  active: boolean; kind: ProjKind; hostile: boolean;
  x: number; y: number; px: number; py: number; vx: number; vy: number; ang: number; r: number;
  dmg: number; life: number; age: number; pierce: number; hitIds: number[]; depth: number;
  homing: number; src: string; dsrc: DmgSrc; chill: number; state: number; bounce: number; mul: number; stay: boolean; /** atanın ya da hedefin koltuğu */ who: number;
}

export type ZoneKind = 'fire' | 'fireline' | 'tornado' | 'wire' | 'cut' | 'egg' | 'hole';
export interface Zone {
  active: boolean; kind: ZoneKind; x: number; y: number; x2: number; y2: number; r: number;
  life: number; max: number; tick: number; every: number; dmg: number; depth: number; ang: number; pow: number; who: number;
}

export interface Bird {
  active: boolean; kind: 'kus' | 'buz'; x: number; y: number; px: number; py: number; ang: number;
  state: 'orbit' | 'dive' | 'flock'; t: number; cd: number; target: number; life: number; temp: boolean;
  vx: number; vy: number; hitIds: number[]; pow: number;
}

export interface Pickup { x: number; y: number; t: number; kind: RewardKind; god: GodId | null }
export interface Door { x: number; y: number; reward: RewardKind; god: GodId | null; to: 'room' | 'spring' | 'boss' }

export interface Stats {
  dmg: number; crit: number; atkSpeed: number; moveSpeed: number; dashCharges: number;
  birdCap: number; birdDmg: number; burnCap: number; burnDur: number; burnRate: number;
  freezeNeed: number; freezeDur: number; freezeImm: number; chain: number; lightDmg: number;
  chillAtk: number; chillMove: number; perfect: number;
}

export interface HitOpts {
  depth: number; src: DmgSrc; dir?: number; knock?: number; heavy?: boolean; finisher?: boolean;
  noCrit?: boolean; mul?: number; quiet?: boolean;
}
export interface HitCtx {
  e: Enemy; dmg: number; depth: number; src: DmgSrc; crit: boolean; heavy: boolean; finisher: boolean;
}
/** far: etki oyuncunun yanında değil, uzaktaki (x, y) noktasında */
export interface CastCtx { x: number; y: number; ang: number; finisher: boolean; r: number; far?: boolean }
export interface DashCtx { x0: number; y0: number; x: number; y: number; ang: number }

/** Bir gücün koşudaki örneği: seviye, nadirlik ve küçük sayaçlar. */
export interface Inst { id: string; level: number; rarity: Rarity; m: number; n: number; t: number; a: number }

/** Güçler motora yalnızca bu olay kancalarıyla bağlanır. */
export interface Hooks {
  onHit?(w: World, i: Inst, c: HitCtx): void;
  onKill?(w: World, i: Inst, c: HitCtx): void;
  onAnyKill?(w: World, i: Inst, c: HitCtx): void;
  onSwing?(w: World, i: Inst, c: CastCtx): void;
  onSpecialPre?(w: World, i: Inst, c: CastCtx): void;
  onSpecial?(w: World, i: Inst, c: CastCtx): void;
  onDashStart?(w: World, i: Inst, c: DashCtx): void;
  onDashEnd?(w: World, i: Inst, c: DashCtx): void;
  onDashPass?(w: World, i: Inst, e: Enemy): void;
  onUlt?(w: World, i: Inst): void;
  onPerfect?(w: World, i: Inst): void;
  onTick?(w: World, i: Inst, dt: number): void;
  onBurn?(w: World, i: Inst, e: Enemy, depth: number): void;
  onBirdHit?(w: World, i: Inst, e: Enemy, depth: number): void;
  onShieldEnd?(w: World, i: Inst): void;
  onRoom?(w: World, i: Inst): void;
  onFatal?(w: World, i: Inst): boolean;
  dmgBonus?(w: World, i: Inst, e: Enemy, src: DmgSrc): number;
  critBonus?(w: World, i: Inst, e: Enemy, src: DmgSrc): number;
}

export interface PowerNum { k: string; v: (m: number, level: number) => string }
export interface PowerDef {
  id: string; name: string; desc: string; hooks?: Hooks;
  mods?: (i: Inst) => Partial<Stats>;
  nums?: PowerNum[];
  /** Kart önizlemesinde kuklaların hazır gelmesi gereken durum. */
  prep?: 'burn' | 'chill' | 'shock' | 'birds' | 'freeze' | 'gauge' | 'freezeburn' | 'count';
}
export interface BoonDef extends PowerDef { god: GodId; slot: BoonSlot; lvl3: string; needs?: 'lightning' | 'burn' | 'chill' | 'bird' }
export interface FusionDef extends PowerDef { gods: [GodId, GodId]; motto: string }
export interface CharmDef extends PowerDef { weapon: WeaponId }
export interface BargainDef extends PowerDef { cost: string; erlik: string }

export interface Card {
  type: 'boon' | 'fusion' | 'charm' | 'bargain';
  id: string; rarity: Rarity; level: number; fromLevel: number;
  tag: '' | 'new' | 'up' | 'swap'; replaces: string; hint: string;
}
export interface Offer {
  kind: 'boon' | 'fusion' | 'charm' | 'bargain' | 'inherit'; god: GodId | null; cards: Card[]; canReroll: boolean; canDecline: boolean;
}
export type OfferReq = { kind: 'boon'; god: GodId; bump: number; min: Rarity } | { kind: 'charm' } | { kind: 'bargain' } | { kind: 'inherit' };

export interface SavedInst { id: string; level: number; rarity: Rarity; n: number }
export interface ShadowRecord { weapon: WeaponId; boons: SavedInst[]; god: GodId | null; region: number; killer: string }

export interface MetaMods {
  hp: number; rerolls: number; rarity: number; /** Öz Su: pınarın verdiği ek can */ regionHeal: number; revive: number; startBoon: number;
}
/** Odadaki bir oyuncu. hw, hh: ekranının yarı genişliği ve yüksekliği, dünya birimiyle. */
export interface SeatConfig { name: string; weapon: WeaponId; meta: MetaMods; known: string[]; hw: number; hh: number }
export interface RunConfig {
  seed: number; weapon: WeaponId; meta: MetaMods; cile: number; shadow: ShadowRecord | null;
  known: string[]; firstRun: boolean;
  /** Birlikte oynanan koşu: zaman herkes için aynı akar, koltuklar buradan kurulur. */ players?: SeatConfig[];
}
export interface SeatSave {
  hp: number; gauge: number; boons: SavedInst[]; fusions: SavedInst[]; charms: string[]; bargains: string[]; pity: number; rerolls: number;
  charmTaken: boolean; revives: number; ankaRegion: number; /** can kapılarından gelen azami can */ vigor?: number; stats: RunStats; pickLog: string[]; gone: boolean; birds: { kind: 'kus' | 'buz'; life: number; pow: number }[];
}

export interface RunSave {
  cfg: RunConfig; rng: number; crng: number; room: number; stage: 'room' | 'spring' | 'boss';
  reward: RewardKind; god: GodId | null; hp: number; gauge: number; boons: SavedInst[]; fusions: SavedInst[];
  charms: string[]; bargains: string[]; gods: GodId[]; pity: number; rerolls: number; ember: number;
  charmTaken: boolean; revives: number; ankaRegion: number; vigor?: number; shadowDone: boolean; layout: number;
  stats: RunStats; pickLog: string[]; begun: boolean; seats?: SeatSave[];
}
export interface RunStats { time: number; kills: number; maxHit: number; maxCombo: number; killer: string; perfects: number; shadowBeaten: boolean; rooms: number }

export type Phase =
  | 'intro' | 'bossIntro' | 'fight' | 'clear' | 'orb' | 'offer' | 'preview' | 'doors' | 'transit' | 'dead' | 'won';

export interface Circle { x: number; y: number; r: number }
export interface Arena {
  w: number; h: number; poly: [number, number][]; edges: { x: number; y: number; nx: number; ny: number }[];
  pillars: Circle[]; pits: Circle[]; vents: Circle[]; region: number; layout: number;
}
