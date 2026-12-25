export type EventType =
  | 'swing' | 'hit' | 'kill' | 'dash' | 'perfectDodge' | 'hurt' | 'shieldHit' | 'shieldGain' | 'bolt' | 'strike'
  | 'explode' | 'freeze' | 'shatter' | 'burn' | 'birdSpawn' | 'birdDive' | 'heal' | 'meteor' | 'pull' | 'nova'
  | 'ult' | 'suret' | 'suretEnd' | 'enemySpawn' | 'telegraph' | 'hazard' | 'roomStart' | 'wave' | 'roomClear'
  | 'lastKill' | 'reward' | 'rewardTaken' | 'offer' | 'boonPicked' | 'tasteStart' | 'tasteEnd' | 'doorsOpen'
  | 'doorEnter' | 'bossIntro' | 'bossStart' | 'bossPhase' | 'bossDown' | 'bossSay' | 'teleport' | 'shoot' | 'throw'
  | 'recall' | 'quake' | 'charge' | 'ultReady' | 'drum' | 'wallHit' | 'headFall' | 'death' | 'revive' | 'victory'
  | 'fissure' | 'spin' | 'reflect' | 'dark' | 'egg' | 'spring' | 'shadowMeet' | 'lob' | 'edge' | 'streak' | 'drop' | 'dropTaken' | 'split' | 'star'
  | 'down' | 'helped' | 'vote' | 'vigor' | 'glass' | 'smoke';

export interface GameEvent {
  type: EventType;
  x: number;
  y: number;
  /** yön (radyan) */
  dir: number;
  /** ana sayı: hasar, yarıçap, miktar */
  v: number;
  x2: number;
  y2: number;
  id: number;
  /** alt tür: tanrı, silah, düşman adı */
  s: string;
  flag: boolean;
  heavy: boolean;
  /** olayın oyuncusu: koltuk sırası */
  who: number;
}
export type EventExtra = Partial<Omit<GameEvent, 'type' | 'x' | 'y'>>;
