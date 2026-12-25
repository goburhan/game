import { TUNE } from '../data/tuning';
import { makePlayer } from './player';
import { emptyInput, type Bird, type Card, type Hooks, type Input, type Inst, type Offer, type OfferReq, type Player, type RunStats, type SeatConfig, type Stats } from './types';

export type HookList = { [K in keyof Hooks]-?: { fn: NonNullable<Hooks[K]>; inst: Inst }[] };
export const HOOK_KEYS: (keyof Hooks)[] = ['onHit', 'onKill', 'onAnyKill', 'onSwing', 'onSpecialPre', 'onSpecial', 'onDashStart', 'onDashEnd', 'onDashPass', 'onUlt', 'onPerfect', 'onTick', 'onBurn', 'onBirdHit', 'onShieldEnd', 'onRoom', 'onFatal', 'dmgBonus', 'critBonus'];
export const emptyHooks = (): HookList => { const h = {} as Record<string, unknown[]>; for (const k of HOOK_KEYS) h[k] = []; return h as unknown as HookList; };
export const baseStats = (): Stats => ({
  dmg: 0, crit: TUNE.player.crit, atkSpeed: 0, moveSpeed: 0, dashCharges: TUNE.player.dashCharges,
  birdCap: TUNE.bird.cap, birdDmg: 0, burnCap: TUNE.burn.cap, burnDur: 1, burnRate: 0,
  freezeNeed: TUNE.chill.need, freezeDur: 1, freezeImm: TUNE.chill.immune, chain: 0, lightDmg: 0,
  chillAtk: 0, chillMove: 0, perfect: 0,
});
export const newRunStats = (): RunStats => ({ time: 0, kills: 0, maxHit: 0, maxCombo: 0, killer: '', perfects: 0, shadowBeaten: false, rooms: 0 });

/** Bir oyuncuya ait her şey: beden, güçler, kartlar, yıldızlar, kuşlar. Tek kişilik koşuda bir tane vardır. */
export class Seat {
  player: Player = makePlayer();
  boons: Inst[] = []; fusions: Inst[] = []; charms = new Set<string>(); bargains = new Set<string>(); bargainInst: Inst[] = [];
  stats: Stats = baseStats(); hooks: HookList = emptyHooks(); run: RunStats = newRunStats();
  offer: Offer | null = null; offerReq: OfferReq | null = null; pending: OfferReq[] = []; offerT = 0;
  pity = 0; rerolls = 0; charmTaken = false; revives = 0; ankaRegion = -1; /** can kapılarından kazanılan azami can */ vigor = 0;
  pickLog: string[] = []; lastPick: Card | null = null;
  birds: Bird[] = []; stars: { x: number; y: number; t: number }[] = []; starN = 0; orbitA = 0; orbitT = 0; blizzard = 0; edgeTick = 0;
  twin = { x: 0, y: 0, px: 0, py: 0, ang: 0, swing: 0 };
  view: { x: number; y: number; hw: number; hh: number };
  inp: Input = emptyInput();
  /** bağlantısı kopan oyuncu sahneden çekilir, geri dönerse kaldığı yerden sürer */ gone = false;
  /** seçtiği kapı; -1: henüz yok */ vote = -1;
  constructor(public i: number, public cfg: SeatConfig) { this.view = { x: 0, y: 0, hw: cfg.hw, hh: cfg.hh }; }
  get up(): boolean { return !this.gone && !this.player.down; }
}
