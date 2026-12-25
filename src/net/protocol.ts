import type { Input, RunConfig, RunSave, WeaponId, MetaMods } from '../sim/types';

/** [adım sayısı, koltuk başına x y tuş sıra, komutlar]. Basma anları yalnızca paketin ilk adımında geçerlidir. */
export type Frame = [number, number[], [number, number, number][]?];
export interface Profile { name: string; weapon: WeaponId; meta: MetaMods; known: string[]; cile: number; view: [number, number] }
export interface RoomPlayer { name: string; weapon: WeaponId; here: boolean; seat: number }
export interface RoomInfo { code: string; you: number; host: number; run: boolean; url: string; max: number; cile: number; players: RoomPlayer[] }
export interface RunMsg { cfg: RunConfig; seat: number; tick: number; save: RunSave | null; frames: Frame[] }
export type ServerMsg =
  | { t: 'in'; code: string; token: string } | ({ t: 'room' } & RoomInfo) | ({ t: 'run' } & RunMsg) | { t: 'f'; f: Frame }
  | { t: 'over'; won: boolean } | { t: 'err'; code: string } | { t: 'p'; n: number };

/** Tuşlar: 1 saldırı, 2 özel (basılı); 4 saldırı, 8 özel, 16 atılma, 32 tecelli (basma anı). */
export const packInput = (i: Input): [number, number, number] => [
  Math.round(i.mx * 127), Math.round(i.my * 127),
  (i.attack ? 1 : 0) | (i.special ? 2 : 0) | (i.attackDown ? 4 : 0) | (i.specialDown ? 8 : 0) | (i.dashDown ? 16 : 0) | (i.ultDown ? 32 : 0),
];
export function unpackInput(i: Input, x: number, y: number, b: number, first: boolean): void {
  i.mx = x / 127; i.my = y / 127; i.attack = !!(b & 1); i.special = !!(b & 2);
  i.attackDown = first && !!(b & 4); i.specialDown = first && !!(b & 8); i.dashDown = first && !!(b & 16); i.ultDown = first && !!(b & 32);
}
export function hashText(s: string): number { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
