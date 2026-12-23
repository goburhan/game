/** Oyunun bütün ayar sayıları burada durur. */
export const TUNE = {
  dt: 1 / 60,
  maxStepsPerFrame: 5,
  squash: 0.78, // dünyanın y ekseninin ekrandaki basıklığı
  viewShort: 460, // kısa kenarın gösterdiği dünya birimi
  player: {
    hp: 100, speed: 230, r: 14, crit: 0.05, critMult: 2, iframes: 0.6,
    dashDist: 150, dashTime: 0.18, dashCharges: 2, dashRecharge: 0.9,
    buffer: 0.14, aimCone: (100 * Math.PI) / 180, comboReset: 0.5, comboWindow: 1.7,
  },
  perfect: { window: 0.12, slow: 0.35, slowScale: 0.3, mult: 2 },
  hitstop: { light: 0.04, heavy: 0.09, boss: 0.25, budget: 0.13, regen: 0.26 },
  flash: 0.06,
  lastKill: { slow: 0.5, scale: 0.28 },
  numbers: { merge: 0.55 },
  minTelegraph: 0.45,
  maxAttackers: 3,
  burn: { dps: 4, dur: 3, cap: 8, tick: 0.5 },
  chill: { need: 5, freeze: 1.2, immune: 3, vuln: 1.3, dur: 4, bossSlow: 0.25, bossDur: 2 },
  shock: { dur: 4 },
  bird: { dmg: 10, every: 1.2, cap: 4 },
  ult: { dmg: 70, r: 270, perRoom: 0.52, perBoss: 1.5 },
  suret: { need: 5, dur: 8, scale: 1.28 },
  fx: { perStep: 60, maxDepth: 2 },
  scale: { hp: 0.16, dmg: 0.05 },
  count: { from: 6, to: 18 },
  rarity: { mult: [1, 1.3, 1.7, 2.2], chance: [0.6, 0.27, 0.1, 0.03], pity: 3 },
  level2: 1.4,
  godBias: 1.6,
  fusionNeed: 2, maxFusions: 2,
  rerolls: 2,
  taste: { time: 4, dummies: 6, hp: 26 },
  reward: { heal: 30, ember: 14, spring: 25, decline: 25, regionHeal: 15 },
  meta: { base: 12, perRoom: 3, perBoss: 15, win: 60 },
  elite: { hp: 3, dmg: 1.15 },
  /** Patron canı = tablo canı × bu. 50–90 sn'lik savaş hedefini tutturur. */
  bossHp: { tepegoz: 3.2, yelbegen: 3.4, erlik: 3.2 } as Record<string, number>,
} as const;
