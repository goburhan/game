/** Oyunun bütün ayar sayıları burada durur. */
export const TUNE = {
  dt: 1 / 60,
  maxStepsPerFrame: 5,
  squash: 0.78, // dünyanın y ekseninin ekrandaki basıklığı
  viewShort: 460, // kısa kenarın gösterdiği dünya birimi
  player: {
    hp: 70, speed: 264, r: 14, crit: 0.05, critMult: 2, iframes: 0.6,
    dashDist: 168, dashTime: 0.155, dashCharges: 2, dashRecharge: 0.68,
    /** bütün saldırıların taban hız çarpanı */ haste: 0.2,
    buffer: 0.14, aimCone: (100 * Math.PI) / 180, comboReset: 0.5, comboWindow: 1.7,
  },
  perfect: { window: 0.12, slow: 0.35, slowScale: 0.3, mult: 2 },
  hitstop: { light: 0.022, heavy: 0.055, boss: 0.25, budget: 0.09, regen: 0.18 },
  flash: 0.06,
  lastKill: { slow: 0.5, scale: 0.28 },
  numbers: { merge: 0.55 },
  minTelegraph: 0.45,
  /** Aynı anda saldırabilen düşman: koşu ilerledikçe artar. */
  attackers: { from: 5, every: 3, max: 10, bossAdds: 2 },
  burn: { dps: 4, dur: 3, cap: 8, tick: 0.5 },
  chill: { need: 5, freeze: 1.2, immune: 3, vuln: 1.3, dur: 4, bossSlow: 0.25, bossDur: 2 },
  shock: { dur: 4 },
  bird: { dmg: 10, every: 1.2, cap: 4 },
  ult: { dmg: 70, r: 270, perRoom: 0.52, perBoss: 1.5 },
  suret: { need: 5, dur: 8, scale: 1.28 },
  fx: { perStep: 60, maxDepth: 2 },
  /** Oda boyları tablodakinin kaç katı; engeller de alana göre çoğalır. */
  room: { size: 1.9, boss: 1.4, spring: 1.25 },
  /** Savaş dışında yürüyüş çarpanı: geniş odalarda yol sıkmasın. */ rush: 1.4,
  /** Hedefinden uzak düşen düşman bu mesafeden sonra koşar. */ chase: { from: 330, per: 260, max: 2.4 },
  /** Birlikte oyun: her ek oyuncu için artışlar. */
  coop: {
    max: 4, count: 0.7, hp: 0.4, dmg: 0.08, boss: 0.95, alive: 11, attackers: 1, elites: 1, adds: 2,
    reviveR: 84, reviveT: 2.4, reviveHp: 0.4, clearHp: 0.3, offerTime: 30, doorTime: 5, doorR: 62,
  },
  /**
   * Oda geçtikçe artan zorluk. hit: ilk odadaki hasar çarpanı; hp, dmg: her odada can ve hasar artışı;
   * rate: saldırılar arası bekleme her odada bu kadar kısalır; pace: yürüyüş her odada bu kadar hızlanır.
   */
  scale: { hit: 1.2, hp: 0.18, dmg: 0.11, rate: 0.05, pace: 0.012 },
  /** Tek vuruş azami canın en çok bu kadarını götürür. */ hitCap: 0.55,
  /** Kalabalık oyuncuyu bu oranda iter; çok iterse kendi vuruşunun önünden kaçırır. */ shove: 0.06,
  count: { from: 22, to: 64 },
  wave: { min: 3, alive: 34, next: 0.8, patience: 7, gap: 0.7 },
  /** Kıyım: üst üste öldürmeler hız verir. */
  streak: { window: 2.4, full: 25, atk: 0.16, move: 0.1, steps: [10, 20, 35, 55, 80] },
  /** Can damlası: ölenlerden düşer, yaklaşınca kendiliğinden gelir. */
  drop: { chance: 0.075, heal: 4, elite: 9, life: 9, pull: 105, max: 14 },
  /** Patronun yanına yerden çıkan sürü. */
  bossAdds: { every: 9, n: 4, cap: 8 },
  rarity: { mult: [1, 1.3, 1.7, 2.2], chance: [0.6, 0.27, 0.1, 0.03], pity: 3 },
  level2: 1.4,
  godBias: 1.6,
  fusionNeed: 2, maxFusions: 2,
  rerolls: 2,
  taste: { time: 4, dummies: 6, hp: 26 },
  /** Can kapısı: azami canı kalıcı artırır (bölgeye göre) ve bu kadar iyileştirir. */ vigor: { add: [15, 20, 20, 25], heal: 25 },
  reward: { heal: 30, ember: 14, spring: 25, decline: 25, regionHeal: 15 },
  meta: { base: 12, perRoom: 3, perBoss: 15, win: 60 },
  elite: { hp: 3, dmg: 1.15 },
  /** Kam asası: mermiler, bıraktıkları yıldızlar ve takımyıldız. */
  asa: {
    speed: 660, r: 12, cometSpeed: 480, cometR: 16, boom: 60, side: 5,
    max: 7, min: 3, life: 8, gap: 44, step: 0.045,
    line: 14, perStar: 2, width: 18, node: 42, seven: 34, sevenR: 140,
    orbitR: 74, orbitDmg: 8,
  },
  /** Patron hasarı = tablo hasarı × bu. */
  bossDmg: { tepegoz: 1, kenevir: 1, yelbegen: 1.65, erlik: 2 } as Record<string, number>,
  /** Patron canı = tablo canı × bu. 50–90 sn'lik savaş hedefini tutturur. */
  bossHp: { tepegoz: 4.2, kenevir: 4.1, yelbegen: 4.4, erlik: 4.7 } as Record<string, number>,
} as const;
