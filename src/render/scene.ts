import { BOON_BY_ID } from '../data/boons';
import { GODS } from '../data/gods';
import { REGIONS } from '../data/regions';
import { TUNE } from '../data/tuning';
import type { GameEvent } from '../sim/events';
import { leafWidth, ringRadius } from '../sim/objects';
import { comboStep } from '../sim/player';
import { orbitAt } from '../sim/stars';
import type { Enemy, GodId, Hazard, Proj, Zone } from '../sim/types';
import type { Seat } from '../sim/seat';
import type { World } from '../sim/world';
import { drawGate, drawPillar, drawVoid, paintArena, type ArenaArt } from './arena';
import { Camera } from './camera';
import { Darkness, Gore, TORCH, drawDrop, drawEyes, drawTorch, torchSpots } from './dark';
import { FOE_COLOR, drawBoss, drawFoe } from './foes';
import { drawIcon } from './icons';
import { fingerPath, leafHazard, spinArrows, spinTrail } from './leaf';
import { Particles } from './particles';
import { INK, dot, glow, ink, line, makeCanvas, part, put, rgba, shadow, type Ctx } from './sprites';
import { drawFx, drawNum, star4, zigzag, type Fx, type Num } from './trails';
import { Cape, LOOKS, LOOK_SHADE, LOOK_YULA, SEAT_COLOR, drawYula, weaponPart, yulaState } from './yula';

const SQ = TUNE.squash;
export const REWARD_COLOR: Record<string, string> = { charm: '#f0c76a', hp: '#ff6a78', heal: '#8df08a', ember: '#ffb347', bargain: '#b98aff', elite: '#ffe28a', boss: '#ffe28a', spring: '#7fe6ff' };
const DANGER = '#ff4a38', HOT = '#fff1e8';
export interface SceneOpts { numbers: boolean; quality: number; calm: boolean }
/** Başka bir oyuncudan gelse de herkesin ekranını etkileyen olaylar. */
const SHARED = new Set(['bossDown', 'bossPhase', 'lastKill', 'roomStart', 'death', 'reward', 'rewardTaken', 'streak']);
/** Dünyanın yaptığı işler: kimin adına geldiği önemsizdir, ekranda görünüyorsa hissedilir. */
const AMBIENT = new Set(['hazard', 'wallHit', 'headFall', 'enemySpawn', 'drum']);
/** Kendi hareketinden doğan izler, gecikmeyi gizleyen kaymayla birlikte çizilir. */
const OWN = new Set(['swing', 'spin', 'dash', 'quake', 'throw', 'recall', 'ult']);
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Bir dünyayı bir tuvale çizer. Kart önizlemeleri de aynı sınıfı kullanır. */
export class Scene {
  cam = new Camera();
  ps: Particles;
  fx: Fx[] = []; nums: Num[] = [];
  time = 0; opts: SceneOpts = { numbers: true, quality: 0, calm: false };
  private art: ArenaArt | null = null; private artKey = '';
  private capes = new Map<string, Cape>();
  private phases = [0, 0, 0, 0]; private fxPool: Fx[] = []; private vignette: HTMLCanvasElement | null = null;
  private flash = 0; private flashCol = '#ffffff'; private zoomT = 0; private amb = 0; private doorA = 0; private deadT = 0; private darkA = 0;
  private corpses: { e: Enemy; x: number; y: number; t: number }[] = [];
  private hurtA = 0; private list: { y: number; f: () => void }[] = [];
  bossAlt = false;
  private dark: Darkness | null = null; private gore = new Gore(); private torches: { x: number; y: number }[] = [];

  constructor(private mini = false) { this.ps = new Particles(mini ? 70 : 400); }
  reset(): void { this.fx.length = 0; this.nums.length = 0; this.corpses.length = 0; this.ps.clear(); this.bossAlt = false; this.doorA = 0; this.deadT = 0; }

  private push(kind: string, x: number, y: number, life: number, color: string, o: Partial<Fx> = {}): Fx {
    const f = this.fxPool.pop() ?? ({} as Fx);
    Object.assign(f, { kind, x, y, x2: x, y2: y, r: 40, dir: 0, arc: 2, t: 0, life, color, big: false, seed: Math.floor(Math.random() * 1000), s: '' }, o);
    if (this.fx.length > 90) this.fxPool.push(this.fx.shift()!);
    this.fx.push(f); return f;
  }
  private burst(x: number, y: number, n: number, color: string, sp: number, size = 5, dir = 0, spread = 6.284, z = 24): void {
    if (this.opts.quality > 0) n = Math.ceil(n * (this.opts.quality > 1 ? 0.35 : 0.6)); if (this.mini) n = Math.ceil(n * 0.4); if (this.quiet) n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) this.ps.add('spark', x, y, z, dir + (Math.random() - 0.5) * spread, sp * (0.4 + Math.random()), (Math.random() - 0.2) * sp * 0.45, 0.18 + Math.random() * 0.26, size * (0.7 + Math.random() * 0.7), color, 420, 3.4);
  }
  /** Saldırı lütfunun rengi, yoksa ay ışığı. */
  private atkColor(w: World, slot: 'attack' | 'special' = 'attack'): string { const g = w.player.suretGod ?? w.slotGod(slot); return g ? GODS[g].color : w.weapon === 'asa' ? '#b9a4ff' : '#9ff5ea'; }

  onEvent(w: World, e: GameEvent): void {
    if (!w.net) { this.show(w, e); return; }
    const mine = e.who === w.me, cam = this.cam, was = w.cur, feel = SHARED.has(e.type) || (AMBIENT.has(e.type) ? cam.sees(e.x, e.y, 60) : mine);
    if (!SHARED.has(e.type) && !cam.sees(e.x, e.y, 320)) return;
    const o = [cam.shake, cam.kx, cam.ky, this.flash, this.zoomT, this.hurtA, this.nums.length] as const;
    w.cur = w.seats[e.who] ?? was; this.quiet = !feel; this.show(w, mine && OWN.has(e.type) && (cam.ox || cam.oy) ? { ...e, x: e.x + cam.ox, y: e.y + cam.oy } : e); this.quiet = false; w.cur = was;
    if (!feel) { [cam.shake, cam.kx, cam.ky, this.flash, this.zoomT, this.hurtA] = o; this.nums.length = Math.min(this.nums.length, o[6]); }
  }
  private quiet = false;
  private show(w: World, e: GameEvent): void {
    const cam = this.cam, god = (GODS as Record<string, { color: string }>)[e.s]?.color;
    switch (e.type) {
      case 'swing': {
        const col = e.id === 1 ? '#c79aff' : this.atkColor(w);
        if (e.s === 'shot') { const x = e.x + Math.cos(e.dir) * 52, y = e.y + Math.sin(e.dir) * 52; this.push('puff', x, y, 0.14, col, { r: e.heavy ? 46 : 28 }); this.burst(x, y, e.heavy ? 8 : 4, col, 220, 5, e.dir, 1.1); if (e.heavy) cam.kick(e.dir + Math.PI, 4); }
        else if (e.s === 'line') this.push('rift', e.x, e.y, 0.32, col, { r: e.v, dir: e.dir });
        else if (e.s === 'circle') { this.push('quake', e.x, e.y, 0.5, col, { r: e.v }); this.push('boom', e.x, e.y, 0.3, col, { r: e.v * 0.9 }); }
        else this.push('slash', e.x, e.y, e.heavy ? 0.26 : 0.19, col, { r: e.v, dir: e.dir, arc: e.x2, big: e.heavy, seed: e.y2 });
        break;
      }
      case 'spin': this.push('spin', e.x, e.y, 0.32, this.atkColor(w, 'special'), { r: e.v, dir: e.dir }); break;
      case 'quake': this.push('quake', e.x, e.y, 0.65, this.atkColor(w, 'special'), { r: e.v }); this.push('nova', e.x, e.y, 0.35, this.atkColor(w, 'special'), { r: e.v }); cam.shake += e.heavy ? 9 : 5; this.burst(e.x, e.y, 14, '#e8d2b0', 300, 5); break;
      case 'hit': {
        const direct = e.x2 === 0, col = e.s === 'burn' || e.s === 'fire' ? '#ffb347' : e.s === 'lightning' ? '#8fd3ff' : e.s === 'ice' ? '#d6f4ff' : e.s === 'wind' ? '#7dffb8' : e.s === 'bird' ? '#ffb3e6' : this.atkColor(w);
        if (direct || e.s === 'dash' || e.s === 'charm') {
          this.burst(e.x, e.y, e.heavy ? 13 : 7, col, e.heavy ? 420 : 290, e.heavy ? 8 : 6, e.dir, 1.5); this.burst(e.x, e.y, e.heavy ? 4 : 2, '#ffffff', 260, 6, e.dir, 0.8);
          this.push('puff', e.x, e.y, 0.12, '#ffffff', { r: e.heavy ? 34 : 22 }); cam.kick(e.dir, e.heavy ? 8 : 3.2); if (e.heavy) cam.shake += 3.4;
        } else if (e.s !== 'burn') this.burst(e.x, e.y, 3, col, 200, 4, e.dir, 2.5);
        this.number(e, col); break;
      }
      case 'kill': this.death(w, e); break;
      case 'dash': if (e.id) { this.push('ghost', e.x, e.y, 0.3, '#c79aff', { dir: e.dir, r: 1 }); break; } this.burst(e.x, e.y, 6, '#bff5ea', 150, 5, e.dir + Math.PI, 1.2, 8); break;
      case 'perfectDodge': if (!this.mini) this.nums.push({ x: e.x, y: e.y, v: 0, t: 0, id: -9, crit: false, color: '#fff6d8', pop: 1, big: false, text: 'Kusursuz!' }); this.push('perfect', e.x, e.y, 0.5, '#fff6d8'); this.setFlash('#fff6d8', 0.32); this.zoomT = 0.35; break;
      case 'hurt': this.hurtA = 1; cam.shake += 8; if (e.dir) cam.kick(e.dir, 9); this.burst(e.x, e.y, 10, '#ff8a7a', 260, 6, e.dir, 2); this.nums.push({ x: e.x, y: e.y, v: e.v, t: 0, id: -1, crit: false, color: '#ff7a6a', pop: 1, big: false }); break;
      case 'shieldHit': this.burst(e.x, e.y, e.flag ? 12 : 4, '#ffe9a8', 220, 5); if (e.flag) this.push('nova', e.x, e.y, 0.25, '#ffe9a8', { r: 46 }); break;
      case 'shieldGain': this.push('nova', e.x, e.y, 0.35, '#ffb3e6', { r: 60 }); break;
      case 'star': this.push('puff', e.x, e.y, 0.3, this.atkColor(w, 'special'), { r: 34 }); if (e.v >= TUNE.asa.max) this.push('nova', e.x, e.y, 0.35, this.atkColor(w, 'special'), { r: 60 }); break;
      case 'bolt': if (e.s === 'star') { this.push('beam', e.x, e.y, 0.5, this.atkColor(w, 'special'), { x2: e.x2, y2: e.y2 }); break; } if (e.s === 'yel' || e.s === 'dagger') this.push('cut', e.x, e.y, 0.16, e.s === 'yel' ? '#7dffb8' : '#bff5ea', { x2: e.x2, y2: e.y2 }); else this.push('bolt', e.x, e.y, 0.2, '#8fd3ff', { x2: e.x2, y2: e.y2, big: e.v > 20 }); break;
      case 'strike': this.push('strike', e.x, e.y, 0.3, '#8fd3ff', { r: e.v }); this.push('scorch', e.x, e.y, 1.1, 'rgba(8,14,30,.8)', { r: e.v * 0.5 }); this.burst(e.x, e.y, 8, '#8fd3ff', 300, 5); if (e.v > 80) { cam.shake += 5; this.setFlash('#8fd3ff', 0.16); } break;
      case 'explode': {
        const C: Record<string, string> = { fire: '#ff9a2e', meteor: '#ffb347', ice: '#d6f4ff', steam: '#f2f6ff', wind: '#7dffb8', light: '#ffb3e6', drum: '#9ff5ea', quake: '#e8c890', fusion: '#ffd24a' };
        const col = e.s === 'star' ? this.atkColor(w) : e.s === 'yedigen' ? this.atkColor(w, 'special') : C[e.s] ?? '#ffffff'; if (e.s === 'yedigen') { this.push('pillar', e.x, e.y, 0.4, col, { r: 54 }); this.push('nova', e.x, e.y, 0.45, col, { r: e.v * 1.1 }); cam.shake += 5; } this.push('boom', e.x, e.y, e.s === 'drum' ? 0.55 : 0.4, col, { r: e.s === 'yedigen' ? e.v * 0.5 : e.v, s: e.s }); this.burst(e.x, e.y, e.s === 'meteor' ? 18 : 9, col, 340, 6);
        if (e.s === 'steam') for (let i = 0; i < 12; i++) this.ps.add('smoke', e.x, e.y, 10, Math.random() * 6.28, 60 + Math.random() * 150, 40, 0.7 + Math.random() * 0.4, 26, '#e8f0ff', -30, 2.4);
        if (e.s === 'fire' || e.s === 'meteor') this.push('scorch', e.x, e.y, 1.6, 'rgba(20,8,4,.85)', { r: e.v * 0.7 });
        if (e.s === 'meteor' || e.s === 'drum') cam.shake += 7; else cam.shake += 2; break;
      }
      case 'freeze': this.push('boom', e.x, e.y, 0.3, '#d6f4ff', { r: e.v * 2.2, s: 'ice' }); break;
      case 'shatter': for (let i = 0; i < 9; i++) this.ps.add('chunk', e.x, e.y, 26, Math.random() * 6.28, 120 + Math.random() * 190, 120 + Math.random() * 130, 0.6, 7, i % 2 ? '#eafaff' : '#8fd0ea', 700, 1); this.push('puff', e.x, e.y, 0.2, '#eafaff', { r: 50 }); break;
      case 'birdSpawn': this.push('puff', e.x, e.y, 0.3, e.s === 'buz' ? '#d6f4ff' : '#ffb3e6', { r: 26 }); break;
      case 'heal': for (let i = 0; i < 9; i++) this.ps.add('glow', e.x + (Math.random() - 0.5) * 40, e.y + (Math.random() - 0.5) * 20, 4, 0, 0, 50 + Math.random() * 60, 0.8, 8, '#8df08a', 0, 0); this.nums.push({ x: e.x, y: e.y, v: e.v, t: 0, id: -2, crit: false, color: '#9dff9a', pop: 1, big: false }); break;
      case 'vigor': this.push('nova', e.x, e.y, 0.7, '#ff6a78', { r: 240 }); this.push('pillar', e.x, e.y, 0.7, '#ff6a78', { r: 90 }); this.nums.push({ x: e.x, y: e.y - 34, v: 0, t: 0, id: -8, crit: false, color: '#ff9aa4', pop: 1, big: false, text: `+${e.v} azami can` }); break;
      case 'meteor': this.push('meteor', e.x, e.y, e.x2, '#ffb347', { r: e.v }); break;
      case 'pull': this.push('pull', e.x, e.y, 0.4, '#7dffb8', { r: e.v }); break;
      case 'nova': this.push('nova', e.x, e.y, 0.7, god ?? '#ffffff', { r: e.v }); this.setFlash(god ?? '#ffffff', e.v > 300 ? 0.3 : 0.1); if (e.heavy) cam.shake += 12; break;
      case 'ult': this.push('pillar', e.x, e.y, 0.55, god ?? '#9ff5ea', { r: 90 }); this.setFlash(god ?? '#9ff5ea', 0.35); cam.shake += 9; this.zoomT = 0.3; break;
      case 'suret': this.push('pillar', e.x, e.y, 0.9, god ?? '#ffffff', { r: 170 }); this.push('nova', e.x, e.y, 0.9, god ?? '#ffffff', { r: 420 }); this.setFlash(god ?? '#ffffff', 0.6); cam.shake += 13; break;
      case 'suretEnd': this.push('nova', e.x, e.y, 0.4, god ?? '#ffffff', { r: 90 }); break;
      case 'enemySpawn': if (e.v > 0) this.push('pillar', e.x, e.y, Math.max(0.5, e.v + 0.15), e.s === 'kukla' ? '#8f7fe0' : FOE_COLOR[e.s] ?? '#ffffff', { r: e.flag ? 64 : e.s === 'cor' ? 13 : 24 }); if (!this.mini && e.v > 0) for (let i = 0; i < 3; i++) this.ps.add('chunk', e.x, e.y, 4, Math.random() * 6.28, 40 + Math.random() * 70, 110 + Math.random() * 90, 0.6, 4, '#2a1a18', 620, 1); break;
      case 'hazard': { if (e.s === 'circle') { this.push('boom', e.x, e.y, 0.32, '#ff6a4a', { r: e.v }); cam.shake += e.heavy ? 4 : 2; } else if (e.s === 'cone') { const f = this.push('slash', e.x, e.y, 0.24, '#ff6a4a', { r: e.v, dir: e.dir, arc: e.x2, big: true, seed: 0 }); f.y = e.y; cam.shake += 1.5; } else if (e.s === 'line') this.push('rift', e.x, e.y, 0.26, '#ff6a4a', { r: e.v, dir: e.dir }); break; }
      case 'boonPicked': this.push('pillar', e.x, e.y, 0.8, this.powerColor(e.s), { r: 120 }); this.push('nova', e.x, e.y, 0.7, this.powerColor(e.s), { r: 300 }); this.setFlash(this.powerColor(e.s), 0.4); cam.shake += 6; break;
      case 'reward': this.push('nova', e.x, e.y, 0.5, god ?? REWARD_COLOR[e.s] ?? '#ffffff', { r: 110 }); break;
      case 'rewardTaken': this.push('nova', e.x, e.y, 0.4, REWARD_COLOR[e.s] ?? '#fff6d8', { r: 120 }); break;
      case 'lastKill': this.zoomT = 0.55; break;
      case 'bossDown': this.zoomT = 1.2; this.setFlash('#ffffff', 0.7); cam.shake += 22; for (let i = 0; i < 5; i++) this.push('nova', e.x, e.y, 0.6 + i * 0.22, i % 2 ? '#ffe28a' : '#ffffff', { r: 220 + i * 90 }); this.burst(e.x, e.y, 60, '#ffe28a', 560, 9); break;
      case 'bossPhase': this.push('nova', e.x, e.y, 0.9, '#ffe28a', { r: 520 }); cam.shake += 14; this.setFlash('#ffcf8a', 0.45); if (e.s === 'erlik') this.bossAlt = true; break;
      case 'teleport': this.push('puff', e.x, e.y, 0.35, e.s === 'yula' ? '#9ff5ea' : '#c9a0ff', { r: 60 }); if (e.s === 'yula') this.push('cut', e.x, e.y, 0.2, '#9ff5ea', { x2: e.x2, y2: e.y2 }); break;
      case 'throw': case 'recall': this.burst(e.x, e.y, 5, '#bff5ea', 240, 5, e.dir, 1); break;
      case 'lob': this.push('lob', e.x, e.y, e.v, '#ffffff', { x2: e.x2, y2: e.y2, s: e.s }); break;
      case 'glass': this.push('puff', e.x, e.y, 0.3, '#ffc24a', { r: 60 }); cam.shake += 2; for (let i = 0; i < 9; i++) this.ps.add('chunk', e.x, e.y, 8, Math.random() * 6.28, 110 + Math.random() * 190, 120 + Math.random() * 150, 0.55, 5, i % 3 ? '#a85c22' : '#e01c26', 720, 1); this.burst(e.x, e.y, 9, '#fff0c0', 260, 5); break;
      case 'smoke': if (this.opts.quality < 3) for (let i = 0; i < (this.opts.quality ? 14 : 26); i++) this.ps.add('smoke', e.x, e.y, 34, e.dir + (Math.random() - 0.5) * e.x2, 160 + Math.random() * e.v * 1.6, 8 + Math.random() * 20, 0.9 + Math.random() * 0.7, 26 + Math.random() * 20, i % 4 ? '#cfe0b0' : '#9fb87c', 0, 1.7); break;
      case 'fissure': this.push('fissure', e.x, e.y, 0.9, this.atkColor(w), { dir: e.dir }); break;
      case 'drum': this.push('nova', e.x, e.y, 0.4, '#8a7038', { r: e.v }); break;
      case 'wallHit': cam.shake += e.heavy ? 14 : 6; for (let i = 0; i < 10; i++) this.ps.add('chunk', e.x, e.y, 20, Math.random() * 6.28, 90 + Math.random() * 150, 130, 0.6, 7, '#a08a90', 700, 1); break;
      case 'headFall': cam.shake += 9; this.burst(e.x, e.y - 40, 24, '#c8ffb0', 380, 8); this.push('boom', e.x, e.y - 60, 0.4, '#c8ffb0', { r: 90 }); break;
      case 'death': this.zoomT = 9; this.setFlash('#ff8a7a', 0.5); cam.shake += 14; this.deadT = 0.001; break;
      case 'down': this.hurtA = 1; this.zoomT = 0.4; cam.shake += 12; this.setFlash('#ff5a4a', 0.4); this.push('nova', e.x, e.y, 0.6, '#ff5a4a', { r: 150 }); this.burst(e.x, e.y, 18, '#ff8a7a', 320, 6); break;
      case 'helped': this.push('pillar', e.x, e.y, 0.8, '#9dff9a', { r: 90 }); this.push('nova', e.x, e.y, 0.6, '#9dff9a', { r: 150 }); break;
      case 'vote': this.push('nova', e.x, e.y, 0.35, SEAT_COLOR[e.who]!, { r: 70 }); break;
      case 'revive': this.push('pillar', e.x, e.y, 1, e.s === 'anka' ? '#ff9a2e' : '#9dff9a', { r: 180 }); this.setFlash('#fff2c0', 0.7); break;
      case 'reflect': this.push('nova', e.x, e.y, 0.25, '#ffe9a8', { r: 60 }); break;
      case 'roomStart': this.reset(); if (!this.mini) this.gore.reset(w.arena); break;
      case 'split': this.push('puff', e.x, e.y, 0.3, '#a8ff6a', { r: 46 }); this.burst(e.x, e.y, 8, '#9fc070', 240, 6); break;
      case 'streak': this.push('nova', e.x, e.y, 0.5, '#ff4a38', { r: 120 + Math.min(200, e.v * 3) }); this.setFlash('#ff3a2a', 0.16); cam.shake += 4; break;
      case 'dropTaken': this.push('puff', e.x, e.y, 0.25, '#ff2a3a', { r: 44 }); break;
      case 'egg': this.push('puff', e.x, e.y, 0.3, '#d6f4ff', { r: 30 }); break;
      default: break;
    }
  }
  private powerColor(id: string): string { const b = BOON_BY_ID[id]; return b ? GODS[b.god].color : id.startsWith('f_') ? '#ffe28a' : BOON_BY_ID[id] ? '#fff' : id.includes('_') ? '#f0c76a' : '#b98aff'; }
  private setFlash(c: string, a: number): void { this.flash = Math.max(this.flash, a * (this.opts.calm ? 0.35 : 1)); this.flashCol = c; }
  private number(e: GameEvent, col: string): void {
    if (!this.opts.numbers || this.mini || this.quiet || e.v < 1) return;
    const c = e.flag ? '#ffe25a' : e.x2 === 0 ? '#ffffff' : col;
    for (let i = this.nums.length - 1; i >= 0; i--) { const n = this.nums[i]!; if (n.id === e.id && n.t < TUNE.numbers.merge) { n.v += e.v; n.t = Math.min(n.t, 0.12); n.pop = 1; n.x = lerp(n.x, e.x, 0.5); n.y = lerp(n.y, e.y, 0.5); n.crit = n.crit || e.flag; n.big = n.big || e.heavy; if (e.flag || e.x2 === 0) n.color = n.crit ? '#ffe25a' : c; return; } }
    if (this.nums.length > 28) this.nums.shift();
    this.nums.push({ x: e.x + (Math.random() - 0.5) * 14, y: e.y, v: e.v, t: 0, id: e.id, crit: e.flag, color: c, pop: 1, big: e.heavy });
  }
  private death(w: World, e: GameEvent): void {
    if (!this.mini && e.s !== 'kukla') { const ash = e.s === 'balbal' || e.s === 'kozcu', shade = e.s === 'golge' || e.s === 'ikiz'; this.gore.splat(e.x, e.y, e.v * (e.heavy ? 2.2 : 1.25), e.dir, shade ? '#1a0a26' : ash ? '#1c1816' : e.s === 'hortlak' ? '#2c3010' : '#4a060c', !shade && e.s !== 'kuzgun' && (e.s !== 'cor' || Math.random() < 0.3)); if (!ash && !shade) for (let i = 0; i < (e.s === 'cor' || e.s === 'kuzgun' ? 3 : 7); i++) this.ps.add('chunk', e.x, e.y, 20, e.dir + (Math.random() - 0.5) * 2, 80 + Math.random() * 260, 60 + Math.random() * 160, 0.45, 3 + Math.random() * 3, '#8a0c16', 760, 1); }
    const col = FOE_COLOR[e.s] ?? '#ffffff', ice = e.x2 > 0, n = e.heavy ? 26 : e.s === 'kuzgun' || e.s === 'cor' ? 3 : 8;
    for (let i = 0; i < n; i++) this.ps.add('chunk', e.x, e.y, 14 + Math.random() * 30, e.dir + (Math.random() - 0.5) * 2.4, 90 + Math.random() * 240, 90 + Math.random() * 190, 0.5 + Math.random() * 0.4, 5 + Math.random() * 5, ice ? '#cdefff' : i % 3 ? '#1c1226' : col, 760, 1.2);
    this.burst(e.x, e.y, e.heavy ? 30 : 8, y2(e) ? '#ffb347' : col, 300, 6, e.dir, 3);
    this.push('puff', e.x, e.y, 0.22, col, { r: 34 + e.v }); if (e.flag) { this.push('nova', e.x, e.y, 0.5, '#ffe28a', { r: 130 }); this.cam.shake += 5; }
    const src = w.enemies.find((o) => o.id === e.id); if (src && !this.mini && e.s !== 'golge' && e.s !== 'ikiz' && !e.heavy) { if (this.corpses.length > 14) this.corpses.shift(); this.corpses.push({ e: { ...src, flash: 1, frozen: 0, burn: 0, shield: 0, chill: 0, squash: 0, state: 'move' }, x: src.x, y: src.y, t: 0 }); }
  }

  /** dt gerçek zaman; ts dünyanın hızı (yavaşlatmada efektler de yavaşlar). */
  update(w: World, dt: number, frozen: boolean): void {
    this.time += dt;
    const ts = frozen ? 0.25 : w.timeScale, d = dt * Math.max(0.2, ts);
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]!; f.t += d; if (f.t >= f.life) { this.fxPool.push(f); this.fx.splice(i, 1); } }
    for (let i = this.nums.length - 1; i >= 0; i--) { const n = this.nums[i]!; n.t += d; n.pop -= dt * 7; if (n.t > 0.85) this.nums.splice(i, 1); }
    for (let i = this.corpses.length - 1; i >= 0; i--) { const k = this.corpses[i]!; k.t += d; if (k.t > 0.22) this.corpses.splice(i, 1); }
    this.ps.limit = this.opts.quality > 1 ? 160 : this.opts.quality > 0 ? 260 : 400;
    this.ps.update(d);
    this.flash = Math.max(0, this.flash - dt * 2.6); this.hurtA = Math.max(0, this.hurtA - dt * 2.4); this.zoomT = Math.max(0, this.zoomT - dt);
    this.doorA = w.phase === 'doors' || w.phase === 'transit' ? Math.min(1, this.doorA + dt * 2) : 0;
    this.darkA += ((w.dark > 0 ? 1 : 0) - this.darkA) * (1 - Math.exp(-dt * 5));
    if (this.deadT > 0) this.deadT += dt;
    for (const s of w.seats) { const p = s.player; this.phases[s.i]! += dt * ts * 15 * Math.min(1, Math.hypot(p.vx, p.vy) / 230); }
    this.cam.update(w, dt, w.phase === 'dead' ? 1.35 : this.zoomT > 0 ? 1.12 : w.phase === 'bossIntro' ? 1.05 : 1);
    if (!this.mini) { this.amb += dt; if (this.amb > 0.022) { this.amb = 0; for (const s of w.seats) if (s.up && s.player.dashT > 0) this.as(w, s, () => { const p = s.player, g = w.slotGod('dash'), me = s.i === w.me; this.push('ghost', p.x + (me ? this.cam.ox : 0), p.y + (me ? this.cam.oy : 0), 0.26, g ? GODS[g].color : w.net ? SEAT_COLOR[s.i]! : '#7fe8dc', { dir: p.dashAng, r: p.suretT > 0 ? 1.28 : 1 }); }); } }
    if (!this.mini && this.opts.quality < 2 && Math.random() < dt * 9) {
      const v = this.cam.view, x = v.x + (Math.random() - 0.5) * v.hw * 2.2, y = v.y + (Math.random() - 0.5) * v.hh * 2, r = w.region;
      if (r === 0 || this.bossAlt) this.ps.add('glow', x, y, 0, Math.random() * 6, 14, 34 + Math.random() * 40, 2.4, 4 + Math.random() * 3, '#ff8a3a', 0, 0.2);
      else if (REGIONS[r]!.id === 'duman') { if (Math.random() < 0.5) this.ps.add('smoke', x, y, 10, Math.random() * 6, 16, 12, 3.2, 34, '#a8c088', 0, 0.2); else this.ps.add('glow', x, y, 10, Math.random() * 6, 16, 12, 2.8, 5, Math.random() < 0.5 ? '#d0ff7a' : '#d89aff', 0, 0.1); }
      else if (REGIONS[r]!.id === 'bozkir') this.ps.add('glow', x, y, 18, Math.random() * 6, 18, 5, 2.6, 5, '#e8e08a', 0, 0.1);
      else this.ps.add('leaf', x, y, 150, 0.4, 34, -44, 3, 5, Math.random() < 0.5 ? '#ffe9a8' : '#e0a84a', 0, 0);
    }
  }

  /** Bir işi başka bir koltuğun gözünden yapar. */
  private as(w: World, s: Seat, f: () => void): void { const q = w.cur; w.cur = s; f(); w.cur = q; }

  draw(c: Ctx, w: World, a: number): void {
    const cam = this.cam, W = cam.w * cam.dpr, H = cam.h * cam.dpr;
    const key = w.region + ':' + w.arena.layout + ':' + (this.bossAlt ? 1 : 0);
    if (key !== this.artKey) { this.artKey = key; this.art = paintArena(w.arena, this.bossAlt, this.mini ? 0.7 : this.opts.quality > 1 ? 0.9 : 1.2); if (!this.mini) this.torches = torchSpots(w.arena); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    drawVoid(c, w.region, this.bossAlt, W, H, cam.x, cam.y * SQ, this.time, cam.dpr);
    cam.apply(c);
    const art = this.art!; c.drawImage(art.img, -art.ox, -art.oy, art.img.width / art.k, art.img.height / art.k);
    if (!this.mini) this.gore.draw(c, cam.view);
    const p = w.player, px = lerp(p.px, p.x, a) + cam.ox, py = lerp(p.py, p.y, a) + cam.oy, team = w.seats.filter((s) => !s.gone);
    const at = (s: Seat): [number, number] => (s.i === w.me ? [px, py] : [lerp(s.player.px, s.player.x, a), lerp(s.player.py, s.player.y, a)]);
    if (w.edge > 2) this.edge(c, w);
    for (const f of this.fx) drawFx(c, f, true);
    for (const z of w.zones) if (z.active) this.zone(c, z);
    for (const s of team) { if (s.stars.length) this.as(w, s, () => this.stars(c, w)); if (s.blizzard > 0.05 && s.fusions.some((f) => f.id === 'f_tipi')) this.blizzard(c, ...at(s), s.blizzard); }
    if (w.net) for (const s of team) if (s.player.down) this.fallen(c, s, w.phase === 'fight');
    if (this.opts.quality < 2) { c.globalCompositeOperation = 'lighter'; glow(c, px, py * SQ, this.mini ? 150 : 235 + Math.sin(this.time * 9) * 6, w.player.suretGod ? GODS[w.player.suretGod].color : this.mini ? '#7fd8e8' : '#ff9a55', this.mini ? 0.26 : 0.3, 0.75); if (!this.mini) for (const t of this.torches) if (cam.sees(t.x, t.y, 160)) glow(c, t.x, t.y * SQ, 150 + Math.sin(this.time * 8 + t.x) * 8, TORCH[w.region]!, 0.32, 0.7); c.globalCompositeOperation = 'source-over'; }
    if (this.darkA < 0.05) for (const h of w.hazards) if (h.active) this.hazard(c, h);

    // y sıralı varlıklar
    const L = this.list, see = (x: number, y: number): boolean => this.mini || cam.sees(x, y, 130); L.length = 0;
    w.arena.pillars.forEach((q, i) => see(q.x, q.y) && L.push({ y: q.y, f: () => drawPillar(c, w.region, q.x, q.y, q.r, i) }));
    this.torches.forEach((q, i) => see(q.x, q.y) && L.push({ y: q.y, f: () => drawTorch(c, q.x, q.y, w.region, this.time, i) }));
    for (const o of w.drops) L.push({ y: o.y, f: () => drawDrop(c, o.x, o.y, this.time + o.x, o.v > TUNE.drop.heal, o.t > TUNE.drop.life - 2 && Math.sin(o.t * 16) < 0 ? 0.35 : 1) });
    w.doors.forEach((d, i) => L.push({ y: d.y, f: () => this.door(c, d, doorText(d, w.region), w.net ? team.filter((s) => s.vote === i) : []) }));
    if (w.springAt) { const s = w.springAt; L.push({ y: s.y - 40, f: () => this.spring(c, s) }); }
    for (const k of this.corpses) L.push({ y: k.y, f: () => { c.save(); c.globalAlpha = 1 - k.t / 0.22; const s = 1 + k.t * 1.6; c.translate(k.x, k.y * SQ); c.scale(s, 1 / s); drawFoe(c, k.e, 0, 0, this.time); c.restore(); } });
    for (const e of w.enemies) { if (!e.alive || (!e.boss && !see(e.x, e.y))) continue; const x = lerp(e.px, e.x, a), y = lerp(e.py, e.y, a); L.push({ y: e.flying ? y + 12 : y, f: () => this.enemy(c, w, e, x, y, px, py) }); }
    for (const q of w.projs) if (q.active && see(q.x, q.y)) L.push({ y: q.y, f: () => this.as(w, w.seats[q.who]!, () => this.proj(c, w, q, lerp(q.px, q.x, a), lerp(q.py, q.y, a))) });
    for (const s of team) this.as(w, s, () => { const p = s.player, [px, py] = at(s);
    if (w.charms.has('s_halka')) for (let k = 0; k < 3; k++) { const o = orbitAt(w, k), ox = o.x - p.x + px, oy = o.y - p.y + py, col = this.atkColor(w); L.push({ y: oy, f: () => { c.globalCompositeOperation = 'lighter'; glow(c, ox, oy * SQ - 18, 30, col, 0.8); star4(c, ox, oy * SQ - 18, 17, this.time * 6, col); c.globalCompositeOperation = 'source-over'; } }); }
    for (const b of w.birds) if (b.active) L.push({ y: b.y, f: () => this.bird(c, s.fusions.some((f) => f.id === 'f_kartal'), b.kind, lerp(b.px, b.x, a), lerp(b.py, b.y, a), b.state === 'orbit' ? Math.cos(b.ang + 1.57) : b.vx, b.state !== 'orbit', b.ang) });
    if (s.up && w.bargains.has('golge')) L.push({ y: lerp(s.twin.py, s.twin.y, a), f: () => this.as(w, s, () => this.twin(c, w, a)) });
    if (!(w.phase === 'dead' && this.deadT > 0.9)) L.push({ y: py, f: () => this.as(w, s, () => this.player(c, w, px, py)) }); });
    if (w.orb) { const o = w.orb; L.push({ y: o.y, f: () => this.orb(c, o.x, o.y, o.kind, o.god) }); }
    L.sort((m, n) => m.y - n.y); for (const o of L) o.f();

    this.ps.draw(c, false); c.globalCompositeOperation = 'lighter'; this.ps.draw(c, true); c.globalCompositeOperation = 'source-over';
    if (!this.mini) this.shade(c, w, a, team.map(at), W, H);
    for (const f of this.fx) drawFx(c, f, false);
    if (this.darkA >= 0.05) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(2,1,6,${0.93 * this.darkA})`; c.fillRect(0, 0, W, H); cam.apply(c); for (const h of w.hazards) if (h.active) this.hazard(c, h); c.globalCompositeOperation = 'lighter'; for (const s of team) { const [x, y] = at(s); glow(c, x, y * SQ - 20, 70, SEAT_COLOR[s.i]!, 0.55); } c.globalCompositeOperation = 'source-over'; }
    if (w.net) for (const s of team) if (s.i !== w.me || s.player.down) this.tag(c, s, ...at(s));
    for (const n of this.nums) drawNum(c, n);
    if (!this.mini) this.overlay(c, w, W, H);
  }

  /** Sis, karanlık, ışık delikleri ve karanlıkta kalan gözler. */
  private shade(c: Ctx, w: World, a: number, team: [number, number][], W: number, H: number): void {
    const D = (this.dark ??= new Darkness()), q = this.opts.quality, t = this.time, fl = (i: number): number => 1 + Math.sin(t * 9 + i * 2.1) * 0.035 + Math.sin(t * 23 + i) * 0.02;
    if (q < 1) D.fog(c, this.cam, w.region, t);
    D.begin(this.cam, w, this.bossAlt, 1 / 60);
    for (const [x, y] of team) D.light(x, y * SQ - 14, (w.player.suretT > 0 ? 420 : 340 + w.frenzy * 40) * fl(0), 1);
    for (const o of w.arena.pillars) D.light(o.x, o.y * SQ - o.r, o.r * 3.4, 0.5);
    this.torches.forEach((o, i) => D.light(o.x, o.y * SQ - 20, 235 * fl(i + 1), 0.9));
    for (const o of w.arena.vents) D.light(o.x, o.y * SQ, o.r * 1.5, 0.35);
    for (const o of w.doors) D.light(o.x, o.y * SQ - 50, 170, 0.95);
    if (w.orb) D.light(w.orb.x, w.orb.y * SQ - 30, 170, 0.95);
    if (w.springAt) D.light(w.springAt.x, w.springAt.y * SQ, 250, 1);
    if (w.boss?.alive) D.light(w.boss.x, w.boss.y * SQ - 50, w.boss.r * 3 + 150, 0.95);
    for (const e of w.enemies) if (e.alive && !e.hidden && !e.boss && (e.elite || e.state === 'windup' || e.burn > 0 || e.kind === 'kozcu')) D.light(e.x, e.y * SQ - 24, e.elite ? 110 : 72, 0.7);
    for (const h of w.hazards) if (h.active) { const R = h.shape === 'line' ? h.len * 0.5 : h.shape === 'ring' ? 0 : h.r, k = h.shape === 'circle' ? 0 : 0.5; if (R) D.light(h.x + Math.cos(h.ang) * R * (h.shape === 'line' ? 1 : k), (h.y + Math.sin(h.ang) * R * (h.shape === 'line' ? 1 : k)) * SQ, R * 1.35 + 20, 0.75); else D.light(h.x, h.y * SQ, Math.max(h.r, h.r2) * 1.3, 0.6); }
    for (const o of w.projs) if (o.active) D.light(o.x, o.y * SQ - 18, 62, 0.8);
    for (const s of w.seats) for (const o of s.stars) D.light(o.x, o.y * SQ - 10, 58, 0.65);
    for (const o of w.drops) D.light(o.x, o.y * SQ - 10, 46, 0.7);
    for (const z of w.zones) if (z.active) D.light(z.kind === 'wire' || z.kind === 'fireline' ? (z.x + z.x2) / 2 : z.x, (z.kind === 'wire' || z.kind === 'fireline' ? (z.y + z.y2) / 2 : z.y) * SQ, 60 + z.r * 1.5, 0.8);
    if (q < 3) for (const f of this.fx) { if (f.kind === 'ghost' || f.kind === 'scorch') continue; const k = 1 - f.t / f.life; D.light(f.x, f.y * SQ - 16, Math.min(330, 50 + f.r * 1.4), k * 0.9); if (f.kind === 'bolt') D.light(f.x2, f.y2 * SQ - 16, 90, k); }
    D.end(c, W, H); this.cam.apply(c);
    c.globalCompositeOperation = 'lighter'; for (const o of this.torches) { if (!this.cam.sees(o.x, o.y, 90)) continue; const f = fl(o.x); glow(c, o.x, o.y * SQ - 52, 30 * f, TORCH[w.region]!, 0.85); glow(c, o.x, o.y * SQ - 48, 11 * f, '#fff0c8', 0.9); } for (const e of w.enemies) if (e.alive && this.cam.sees(e.x, e.y, 60)) drawEyes(c, e, lerp(e.px, e.x, a), lerp(e.py, e.y, a)); c.globalCompositeOperation = 'source-over';
  }

  // ───────── parçalar
  private counts(w: World): Partial<Record<GodId, number>> { const o: Partial<Record<GodId, number>> = {}; for (const b of w.boons) { const g = BOON_BY_ID[b.id]!.god; o[g] = (o[g] ?? 0) + b.level; } if (w.player.suretGod) o[w.player.suretGod] = 7; return o; }
  private cape(id: string, x: number, y: number, sc: number, back: boolean): Cape { let k = this.capes.get(id); if (!k) { k = new Cape(); this.capes.set(id, k); } k.update(x, y * SQ - 42 * sc + (back ? 2 : 0), sc, 1 / 60, this.time); return k; }
  private ys = yulaState();
  private player(c: Ctx, w: World, x: number, y: number): void {
    const p = w.player, s = this.ys;
    s.x = x; s.y = y; s.look = LOOKS[w.cur.i] ?? LOOK_YULA; s.weapon = w.weapon; s.t = this.time; s.phase = this.phases[w.cur.i]!; s.run = p.dashT > 0 ? 0.3 : Math.min(1, Math.hypot(p.vx, p.vy) / 200); s.face = p.act === 'none' ? p.face : p.aim;
    s.dash = p.dashT > 0 ? 1 : 0; s.hurt = p.hurtT > 0 ? p.hurtT * 2 : 0; s.flash = p.hurtT > 0.25 ? 1 : 0; s.suret = p.suretT > 0 ? p.suretGod : null; s.sc = s.suret ? TUNE.suret.scale : 1; s.counts = this.counts(w); s.step = p.step; s.squash = 0; s.mode = 'none'; s.atk = -1; s.armed = true;
    if (p.act === 'attack') { const st = comboStep(w, p.step), tot = st.wind + st.act + st.rec; s.atk = p.actT / p.actDur; s.wind = st.wind / tot; s.arc = st.arc; s.mode = st.shape === 'arc' ? 'arc' : st.shape === 'shot' ? 'aim' : 'smash'; s.squash = s.atk < s.wind ? -0.35 : Math.max(0, 0.7 - (s.atk - s.wind) * 3); }
    else if (p.act === 'special') { s.atk = Math.min(1, p.actT / p.actDur); if (w.weapon === 'kilic') s.mode = 'spin'; else if (w.weapon === 'gurz') { s.mode = 'smash'; s.wind = 0; } else { s.mode = 'cast'; s.armed = w.daggersOut() < 2; } }
    else if (p.act === 'spin') { s.mode = 'spin'; s.atk = (p.actT * 2.6) % 1; } else if (p.act === 'charge') { s.mode = 'charge'; s.atk = p.chargeV; s.squash = 0.4 * p.chargeV; } else if (p.act === 'ult') { s.mode = 'cast'; s.atk = 0.5; s.squash = -0.5; }
    if (w.weapon === 'hancer' && w.daggersOut() >= 2 && p.act !== 'attack') s.armed = false;
    if (p.down && w.net) { s.flash = 0; s.run = 0; s.face = 1.2; c.save(); c.globalAlpha = 0.85; c.translate(x, y * SQ - 8); c.rotate(1.42); c.translate(-x, -y * SQ + 22); drawYula(c, s, null); c.restore(); return; }
    if (w.phase === 'dead') { s.squash = Math.min(1.6, this.deadT * 2.4); s.flash = 1; }
    shadow(c, x, y * SQ + 1, 17 * s.sc);
    if (p.act === 'charge') { c.globalCompositeOperation = 'lighter'; glow(c, x, y * SQ - 60, 20 + 50 * p.chargeV, this.atkColor(w, 'special'), 0.5 + p.chargeV * 0.5); c.strokeStyle = rgba(this.atkColor(w, 'special'), 0.8); c.lineWidth = 3; c.beginPath(); const R = 90 + 85 * p.chargeV; c.ellipse(x, y * SQ, R, R * SQ, 0, 0, 6.284); c.stroke(); c.globalCompositeOperation = 'source-over'; }
    if (p.iframes > 0 && p.hurtT <= 0 && p.act === 'none' && Math.sin(this.time * 40) > 0.5) c.globalAlpha = 0.55;
    drawYula(c, s, this.cape('p' + w.cur.i, x, y, s.sc, Math.sin(s.face) < -0.35)); c.globalAlpha = 1;
    if (p.shield > 0) { c.globalCompositeOperation = 'lighter'; glow(c, x, y * SQ - 28, 58, '#ffb3e6', 0.45); c.strokeStyle = 'rgba(255,200,240,.9)'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y * SQ - 30, 32, 44, 0, 0, 6.284); c.stroke(); c.globalCompositeOperation = 'source-over'; }
    if (p.perfectReady) { c.globalCompositeOperation = 'lighter'; glow(c, x, y * SQ - 30, 60, '#fff6d8', 0.6 + Math.sin(this.time * 20) * 0.2); c.globalCompositeOperation = 'source-over'; }
    if (p.slowWorldT > 0) { c.strokeStyle = 'rgba(125,255,184,.8)'; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y * SQ, 30, 30 * SQ, 0, -1.57, -1.57 + 6.284 * Math.min(1, p.slowWorldT / 4)); c.stroke(); }
  }
  private twin(c: Ctx, w: World, a: number): void {
    const t = w.twin, x = lerp(t.px, t.x, a), y = lerp(t.py, t.y, a), s = yulaState();
    s.x = x; s.y = y; s.look = LOOK_SHADE; s.weapon = w.weapon; s.t = this.time; s.phase = this.phases[w.cur.i]!; s.run = Math.min(1, Math.hypot(t.x - t.px, t.y - t.py) / 3); s.face = t.swing > 0 ? t.ang : w.player.face; s.sc = 0.92;
    if (t.swing > 0) { s.mode = s.weapon === 'asa' ? 'aim' : 'arc'; s.atk = 1 - t.swing / 0.22; s.wind = 0; s.arc = 2.6; }
    c.globalAlpha = 0.62; drawYula(c, s, this.cape('t' + w.cur.i, x, y, 0.92, Math.sin(s.face) < -0.35)); c.globalAlpha = 1;
  }
  private enemy(c: Ctx, w: World, e: Enemy, x: number, y: number, px: number, py: number): void {
    if (e.kind === 'golge' || e.kind === 'ikiz') {
      if (e.spawnT > 0) return;
      const s = yulaState(), k = Math.min(1, e.atkT / (e.dur || 1)), rec = e.kind === 'golge' ? w.cfg.shadow : null;
      s.x = x; s.y = y; s.look = LOOK_SHADE; s.weapon = rec?.weapon ?? w.weapon; s.t = this.time; s.phase = this.time * 13; s.run = e.moving ? 1 : 0; s.face = e.face; s.flash = e.flash > 0 ? 0.8 : 0; s.sc = 1.12; s.dash = e.state === 'dash' ? 1 : 0; s.squash = e.squash * 0.3;
      if (rec) for (const b of rec.boons) { const g = BOON_BY_ID[b.id]?.god; if (g) s.counts[g] = (s.counts[g] ?? 0) + b.level; }
      if (e.state === 'swing') { s.mode = s.weapon === 'asa' ? 'aim' : 'arc'; s.atk = k < 1 ? k * 0.55 : 0.8; s.wind = 0.55; s.step = e.n; } else if (e.state === 'spin') { s.mode = k < 0.95 ? 'charge' : 'spin'; s.atk = k; } else if (e.state === 'cast') { s.mode = 'cast'; s.atk = k; }
      shadow(c, x, y * SQ + 1, 19); c.globalCompositeOperation = 'lighter'; glow(c, x, y * SQ - 28, 60, '#b04aff', 0.45); c.globalCompositeOperation = 'source-over';
      drawYula(c, s, this.cape('e' + e.id, x, y, 1.12, Math.sin(s.face) < -0.35)); return;
    }
    if (e.boss) drawBoss(c, e, x, y, this.time, px, py); else drawFoe(c, e, x, y, this.time);
  }
  private hazard(c: Ctx, h: Hazard): void {
    const k = Math.min(1, h.t / h.windup), hot = h.struck, pulse = k > 0.72 ? 0.5 + 0.5 * Math.sin(h.t * 46) : 0;
    c.save(); c.translate(h.x, h.y * SQ); c.scale(1, SQ);
    const shape = (g: number): void => {
      c.beginPath();
      if (h.shape === 'circle') c.arc(0, 0, h.r * g, 0, 6.284);
      else if (h.shape === 'cone') { c.moveTo(0, 0); c.arc(0, 0, h.r * g, h.ang - h.arc / 2, h.ang + h.arc / 2); c.closePath(); }
      else if (h.style === 'leaf') leafHazard(c, h.len * g, h.w, h.ang, leafWidth);
      else { const cs = Math.cos(h.ang), sn = Math.sin(h.ang), l = h.len * g, w = h.w / 2; c.moveTo(-sn * w, cs * w); c.lineTo(cs * l - sn * w, sn * l + cs * w); c.lineTo(cs * l + sn * w, sn * l - cs * w); c.lineTo(sn * w, -cs * w); c.closePath(); }
    };
    if (h.shape === 'ring') {
      const R = ringRadius(h), a0 = h.gapW > 0 ? h.gap + h.gapW / 2 : 0, a1 = h.gapW > 0 ? h.gap - h.gapW / 2 + 6.284 : 6.284, al = hot ? 1 : 0.35 + k * 0.45;
      c.lineCap = 'butt'; for (const [w, col, m] of [[h.w * 1.5, DANGER, 0.28], [h.w * 0.8, DANGER, 0.85], [h.w * 0.26, HOT, 1]] as const) { c.strokeStyle = rgba(col, al * m); c.lineWidth = hot ? w : w * (0.3 + 0.5 * k); if (!hot) c.setLineDash([22, 12]); c.beginPath(); c.arc(0, 0, Math.max(1, R), a0, a1); c.stroke(); }
      c.setLineDash([]); if (!hot) { c.strokeStyle = rgba(HOT, 0.4 * k); c.lineWidth = 2; for (let i = 0; i < 10; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / 10, d = h.r2 > h.r ? 1 : -1; c.beginPath(); c.moveTo(Math.cos(a) * (R + d * 16), Math.sin(a) * (R + d * 16)); c.lineTo(Math.cos(a) * (R + d * 34), Math.sin(a) * (R + d * 34)); c.stroke(); } }
    } else if (hot && h.linger > 0) {
      shape(1); c.fillStyle = h.style === 'beer' ? 'rgba(236,150,40,.62)' : h.style === 'smoke' ? 'rgba(150,176,104,.42)' : rgba(DANGER, h.style === 'fire' ? 0.6 : 0.8); c.fill(); if (h.style === 'beer') this.foam(c, h); else if (h.spin && h.style === 'leaf') spinTrail(c, h.len, h.w, h.ang, Math.sign(h.spin), leafWidth, DANGER); c.strokeStyle = h.style === 'beer' || h.style === 'smoke' ? DANGER : HOT; c.lineWidth = 4; c.stroke();
    } else if (!hot) {
      shape(1); c.fillStyle = rgba(DANGER, h.visual ? 0.13 : 0.2); c.fill();
      shape(h.shape === 'line' ? 1 : Math.max(0.04, k)); c.fillStyle = rgba(DANGER, (h.shape === 'line' ? k * 0.4 : 0.34) + pulse * 0.25); c.fill();
      if (h.spin && h.style === 'leaf') spinArrows(c, h.len, h.ang, Math.sign(h.spin), k, HOT);
      shape(1); c.strokeStyle = rgba(INK, 0.7); c.lineWidth = 7; c.stroke(); c.strokeStyle = DANGER; c.lineWidth = 4.2; c.stroke(); c.strokeStyle = rgba(HOT, 0.65 + pulse * 0.35); c.lineWidth = 1.7; c.stroke();
    }
    c.restore();
    if (hot && h.linger > 0 && h.style === 'fire') { c.globalCompositeOperation = 'lighter'; const cx = h.x + (h.shape === 'cone' ? Math.cos(h.ang) * h.r * 0.55 : 0), cy = h.y + (h.shape === 'cone' ? Math.sin(h.ang) * h.r * 0.55 : 0); glow(c, cx, cy * SQ - 10, (h.shape === 'cone' ? 150 : h.r * 1.4), '#ff6a4a', 0.7); c.globalCompositeOperation = 'source-over'; }
  }
  /** Kırılan şişeden yayılan köpük. */
  private foam(c: Ctx, h: Hazard): void { for (let i = 0; i < 11; i++) { const a = i * 2.4, r = h.r * Math.sqrt((i + 0.5) / 11) * 0.9; dot(c, Math.cos(a) * r, Math.sin(a) * r, 5 + ((i * 7) % 6) + Math.sin(this.time * 9 + i) * 1.5, 'rgba(255,246,214,.75)'); } }
  /** Yerdeki yıldızlar ve aralarındaki soluk çizgi: özel saldırının izleyeceği yol. */
  private stars(c: Ctx, w: World): void {
    const l = w.stars, full = l.length >= TUNE.asa.max, col = this.atkColor(w, 'special'), t = this.time;
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    if (l.length > 1) { c.beginPath(); l.forEach((o, i) => (i ? c.lineTo(o.x, o.y * SQ - 14) : c.moveTo(o.x, o.y * SQ - 14))); if (l.length >= TUNE.asa.min) c.closePath(); c.setLineDash(full ? [] : [5, 9]); c.lineDashOffset = -t * 26; c.strokeStyle = rgba(col, full ? 0.6 + Math.sin(t * 10) * 0.2 : 0.42); c.lineWidth = full ? 3 : 2; c.stroke(); c.setLineDash([]); }
    l.forEach((o, i) => { const left = TUNE.asa.life - o.t, a = left < 1.5 ? 0.35 + 0.65 * Math.abs(Math.sin(left * 9)) : 1, k = Math.min(1, o.t * 6); glow(c, o.x, o.y * SQ - 14, (full ? 30 : 23) * k, col, 0.75 * a); star4(c, o.x, o.y * SQ - 14 + Math.sin(t * 3 + i) * 2, ((full ? 15 : 12) + Math.sin(t * 6 + i * 2) * 1.5) * (2 - k), t * 0.8 + i, col, a); });
    c.globalCompositeOperation = 'source-over';
  }
  private zone(c: Ctx, z: Zone): void {
    const q = Math.min(1, z.life / 0.4) * Math.min(1, (z.max - z.life) / 0.12), t = this.time, y = z.y * SQ;
    if (z.kind === 'fire' || z.kind === 'fireline') {
      const n = z.kind === 'fire' ? 12 : Math.max(4, Math.round(Math.hypot(z.x2 - z.x, z.y2 - z.y) / 15));
      c.globalAlpha = q * 0.5; c.fillStyle = '#2a1006'; c.strokeStyle = '#ff9a2e'; c.lineWidth = 2;
      if (z.kind === 'fire') { c.beginPath(); c.ellipse(z.x, y, z.r, z.r * SQ, 0, 0, 6.284); c.fill(); c.globalAlpha = q * 0.8; c.stroke(); } else { c.strokeStyle = '#2a1006'; c.lineWidth = z.r * 1.3; c.lineCap = 'round'; c.beginPath(); c.moveTo(z.x, y); c.lineTo(z.x2, z.y2 * SQ); c.stroke(); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const u = (t * 1.5 + i * 0.618) % 1; let fx: number, fy: number; if (z.kind === 'fire') { const a = i * 2.4, r = z.r * Math.sqrt((i + 0.5) / n) * 0.9; fx = z.x + Math.cos(a) * r; fy = y + Math.sin(a) * r * SQ; } else { const k = (i + 0.5) / n; fx = z.x + (z.x2 - z.x) * k; fy = (z.y + (z.y2 - z.y) * k) * SQ; } glow(c, fx + Math.sin(t * 8 + i) * 2, fy - u * 26, (17 - u * 11) * q, i % 3 ? '#ff9a2e' : '#ffd86a', 0.85 * (1 - u * 0.5)); }
      c.globalCompositeOperation = 'source-over';
    } else if (z.kind === 'wire') { c.globalCompositeOperation = 'lighter'; const sd = Math.floor(t * 22); for (const o of [0, 5]) { zigzag(c, z.x, y - 16, z.x2, z.y2 * SQ - 16, sd + o, 9); c.strokeStyle = `rgba(143,211,255,${0.4 * q})`; c.lineWidth = 9; c.stroke(); c.strokeStyle = `rgba(240,250,255,${0.95 * q})`; c.lineWidth = 2; c.stroke(); } for (const [a, b] of [[z.x, y], [z.x2, z.y2 * SQ]] as const) { glow(c, a, b - 16, 26, '#8fd3ff', q); } c.globalCompositeOperation = 'source-over'; }
    else if (z.kind === 'cut') { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.strokeStyle = rgba('#7dffb8', q * 0.75); c.lineWidth = 3.4; const a = z.ang + t * 9 + i * 2.09; c.beginPath(); c.ellipse(z.x, y, z.r * 0.7, z.r * 0.7 * SQ, 0, a, a + 1.1); c.stroke(); } c.globalCompositeOperation = 'source-over'; }
    else if (z.kind === 'tornado') { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 11; i++) { const u = i / 10, r = z.r * (0.22 + u * 0.72), hy = y - u * 122, ox = Math.sin(t * 5 + i * 0.6) * 9 * u; c.strokeStyle = rgba(i % 2 ? '#ffcf5a' : '#ff9a2e', q * (0.9 - u * 0.4)); c.lineWidth = 7 - u * 2.5; const a = t * 11 + i * 0.9; c.beginPath(); c.ellipse(z.x + ox, hy, r, r * 0.36, 0, a, a + 4); c.stroke(); if (i % 2) { c.strokeStyle = rgba('#7dffb8', q * 0.6); c.lineWidth = 2; c.beginPath(); c.ellipse(z.x + ox, hy - 4, r * 1.1, r * 0.4, 0, a + 2, a + 4.4); c.stroke(); } } glow(c, z.x, y, z.r * 1.5, '#ff9a2e', 0.6 * q, 0.5); c.globalCompositeOperation = 'source-over'; }
    else if (z.kind === 'hole') { const col = '#b9a4ff', r = 46 * q; c.fillStyle = '#030107'; c.beginPath(); c.ellipse(z.x, y - 12, r, r * 0.86, 0, 0, 6.284); c.fill(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const u = (t * 1.3 + i / 9) % 1, R = z.r * (1 - u) + r * u, a = t * 6 + i * 0.7 + u * 3; c.strokeStyle = rgba(col, q * u * 0.9); c.lineWidth = 2 + u * 4; c.beginPath(); c.ellipse(z.x, y - 12, R, R * SQ, 0, a, a + 0.8); c.stroke(); } c.strokeStyle = rgba('#ffe9c0', q); c.lineWidth = 4 + Math.sin(t * 20); c.beginPath(); c.ellipse(z.x, y - 12, r, r * 0.86, 0, 0, 6.284); c.stroke(); glow(c, z.x, y - 12, r * 2.4, col, 0.5 * q); c.globalCompositeOperation = 'source-over'; }
    else if (z.kind === 'egg') { shadow(c, z.x, y, 9); const p = part('egg', 26, 32, 13, 28, (g) => { ink(g, 'M0-24C8-24 11-10 9-4C7 3-7 3-9-4C-11-10-8-24 0-24Z', '#ffffff', '#8fc8e6', '#ffffff', -24, 3, 2); }); put(c, p, z.x, y, Math.sin(t * 30) * 0.12 * (1 - z.life / z.max)); }
  }
  private blizzard(c: Ctx, x: number, y: number, k: number): void {
    const R = 60 + 125 * k; c.save(); c.translate(x, y * SQ); c.scale(1, SQ); c.globalCompositeOperation = 'lighter';
    c.fillStyle = `rgba(200,238,255,${0.1 + k * 0.08})`; c.beginPath(); c.arc(0, 0, R, 0, 6.284); c.fill(); c.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const a = this.time * (2.4 + (i % 3) * 0.6) + i * 1.7, r = R * (0.35 + ((i * 37) % 60) / 92); c.strokeStyle = `rgba(230,248,255,${0.25 + k * 0.5})`; c.lineWidth = 2 + (i % 3); c.beginPath(); c.arc(0, -((i * 13) % 40), r, a, a + 0.45); c.stroke(); } c.restore();
  }
  private proj(c: Ctx, w: World, q: Proj, x: number, y: number): void {
    const Y = y * SQ - 18, r = Math.atan2(Math.sin(q.ang) * SQ, Math.cos(q.ang));
    if (q.hostile) { c.fillStyle = 'rgba(3,2,8,.4)'; c.beginPath(); c.ellipse(x, y * SQ, q.r * 1.1, q.r * 0.5, 0, 0, 6.284); c.fill(); c.globalCompositeOperation = 'lighter'; glow(c, x, Y, q.r * 2.7, DANGER, 0.9); c.globalCompositeOperation = 'source-over'; if (q.kind === 'leaf') { put(c, part('kvp', 52, 34, 20, 17, (g) => { g.save(); g.rotate(Math.PI / 2); g.translate(0, 14); ink(g, fingerPath(40, 11, 4), '#ff8a5a', '#c41a1c', '#fff1e8', -40, 0, 2.6, 1.8); line(g, 'M0-4V-34', '#7a0a10', 1.8); g.restore(); }), x, Y, r + Math.sin(q.age * 14) * 0.12); return; } dot(c, x, Y, q.r * 0.95, DANGER); dot(c, x, Y, q.r * 0.55, HOT); return; }
    c.save(); c.translate(x, Y); c.rotate(r); c.globalCompositeOperation = 'lighter';
    if (q.kind === 'wind' || q.kind === 'crescent') { const col = q.kind === 'wind' ? '#7dffb8' : '#9ff5ea', R = q.r; for (const [k, a, cc] of [[1.25, 0.35, col], [1, 0.85, col], [0.55, 0.95, '#ffffff']] as const) { c.fillStyle = rgba(cc, a); c.beginPath(); c.moveTo(-R * 0.35, -R); c.quadraticCurveTo(R * 0.75 * k, 0, -R * 0.35, R); c.quadraticCurveTo(R * (0.75 * k - 0.55 * k), 0, -R * 0.35, -R); c.fill(); } glow(c, 0, 0, R * 1.2, col, 0.5); }
    else if (q.kind === 'ice' || q.kind === 'shard') { c.globalCompositeOperation = 'source-over'; const p = part('spear', 48, 18, 24, 9, (g) => { ink(g, 'M-18 0L-8-5L20 0L-8 5Z', '#ffffff', '#7cc4e6', '#ffffff', -5, 5, 1.8); }); put(c, p, 0, 0, 0, 1.1, 1.1); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 20, q.kind === 'shard' ? '#8fd3ff' : '#d6f4ff', 0.6); }
    else if (q.kind === 'feather') { c.globalCompositeOperation = 'source-over'; const p = part('feath', 40, 18, 20, 9, (g) => { ink(g, 'M-16 0C-6-7 8-7 17 0C8 6-6 6-16 0Z', '#fff4fb', '#ff9edb', '#ffffff', -6, 6, 1.6); }); put(c, p, 0, 0); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 20, '#ffb3e6', 0.6); }
    else if (q.kind === 'dagger') { c.globalCompositeOperation = 'source-over'; if (q.state === 1) { c.restore(); shadow(c, x, y * SQ, 9); c.save(); c.translate(x, y * SQ - 12); c.rotate(1.75); } else if (q.state === 3 || q.state === 2) c.rotate(this.time * 26); put(c, weaponPart('hancer', LOOK_YULA), -10, 0, 0, 1.15, 1.15); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 24, this.atkColor(w, 'special'), 0.6); }
    else if (q.kind === 'star' || q.kind === 'comet') { const col = q.depth ? '#c79aff' : this.atkColor(w), R = q.r * (q.kind === 'comet' ? 1.5 : 1.35), L = (q.kind === 'comet' ? 92 : 50) * Math.min(1, q.age * 9); for (const [k, a] of [[1, 0.35], [0.5, 0.8]] as const) { c.fillStyle = rgba(col, a); c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(-L * 0.3, -R * 0.75 * k, R * 0.3, 0); c.quadraticCurveTo(-L * 0.3, R * 0.75 * k, -L, 0); c.fill(); } glow(c, 0, 0, R * 2.1, col, 0.85); star4(c, 0, 0, R * 1.25, this.time * 9, col); }
    else { c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 24, '#ffe9a8', 1); }
    c.restore(); c.globalCompositeOperation = 'source-over';
  }
  private bird(c: Ctx, eagle: boolean, kind: string, x: number, y: number, vx: number, dive: boolean, ang: number): void {
    const col = kind === 'buz' ? '#d6f4ff' : eagle ? '#8fd3ff' : '#ffb3e6', f = Math.sin(this.time * (dive ? 5 : 16) + ang * 3), s = (eagle ? 1.45 : 1) * (vx < 0 ? -1 : 1), z = 34;
    const b = part('bd' + col, 34, 22, 17, 11, (g) => { ink(g, 'M-14 3C-6-6 5-7 10-3L16 0L10 2C4 7-6 6-14 3Z', '#ffffff', col, '#ffffff', -7, 6, 1.5); dot(g, 9, -1, 1.3, INK); });
    const wg = part('bw' + col, 28, 22, 3, 17, (g) => { ink(g, 'M-1 0C4-12 12-16 23-14L17-8L19-4L11-3L7 2Z', '#ffffff', col, '#ffffff', -16, 2, 1.4); });
    c.fillStyle = 'rgba(3,2,8,.3)'; c.beginPath(); c.ellipse(x, y * SQ, 7, 3, 0, 0, 6.284); c.fill();
    c.globalCompositeOperation = 'lighter'; glow(c, x, y * SQ - z, eagle ? 28 : 19, col, 0.7); c.globalCompositeOperation = 'source-over';
    put(c, wg, x, y * SQ - z, (-0.6 - f * 0.7) * Math.sign(s), -s * 0.9, Math.abs(s) * 0.9); put(c, b, x, y * SQ - z, 0, s, Math.abs(s)); put(c, wg, x, y * SQ - z, (-0.2 + f * 0.7) * Math.sign(s), s, Math.abs(s));
  }
  private orb(c: Ctx, x: number, y: number, kind: string, god: GodId | null): void {
    const col = god ? GODS[god].color : REWARD_COLOR[kind] ?? '#fff6d8', Y = y * SQ - 34 + Math.sin(this.time * 5) * 4; shadow(c, x, y * SQ, 14);
    c.globalCompositeOperation = 'lighter'; glow(c, x, Y, 76, col, 0.8); c.globalCompositeOperation = 'source-over'; dot(c, x, Y, 21, INK); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); drawIcon(c, god ?? (kind === 'boon' ? 'star' : kind), x, Y, 26, col);
  }
  /** Yerdeki oyuncunun çevresi: arkadaşı halkanın içinde durdukça dolar. */
  private fallen(c: Ctx, s: Seat, fight: boolean): void {
    const p = s.player, y = p.y * SQ, R = TUNE.coop.reviveR, col = SEAT_COLOR[s.i]!; if (!fight && p.reviveT <= 0) return;
    c.save(); c.translate(p.x, y); c.scale(1, SQ); c.fillStyle = rgba(col, 0.1); c.beginPath(); c.arc(0, 0, R, 0, 6.284); c.fill();
    c.lineCap = 'round'; c.setLineDash([12, 12]); c.lineDashOffset = -this.time * 22; c.strokeStyle = rgba(col, 0.75); c.lineWidth = 3; c.stroke(); c.setLineDash([]);
    if (p.reviveT > 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, R, -1.571, -1.571 + 6.283 * Math.min(1, p.reviveT)); c.stroke(); } c.restore();
  }
  /** Arkadaşların adı ve canı. Yazı her ekranda aynı boydadır. */
  private tag(c: Ctx, s: Seat, x: number, y: number): void {
    const p = s.player, col = SEAT_COLOR[s.i]!, u = this.cam.dpr / this.cam.S; c.save(); c.translate(x, y * SQ - (p.down ? 44 : 96)); c.scale(u, u); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    c.font = '700 14px system-ui, "Segoe UI", Roboto, sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(7,5,11,.9)'; const t = p.down ? s.cfg.name + ' yerde' : s.cfg.name; c.strokeText(t, 0, 0); c.fillStyle = col; c.fillText(t, 0, 0);
    if (!p.down) { const k = Math.max(0, p.hp / p.maxHp); c.fillStyle = 'rgba(7,5,11,.9)'; c.fillRect(-25, 4, 50, 7); c.fillStyle = k < 0.3 ? '#ff4a38' : col; c.fillRect(-23, 6, 46 * k, 3); }
    c.restore();
  }
  private door(c: Ctx, d: { x: number; y: number; reward: string; god: GodId | null; to: string }, text: string, votes: Seat[]): void {
    const col = d.god ? GODS[d.god].color : d.to === 'spring' ? REWARD_COLOR.spring! : d.to === 'boss' ? '#ff9a6a' : REWARD_COLOR[d.reward] ?? '#fff', k = this.doorA, y = d.y * SQ;
    c.save(); c.translate(0, (1 - k) * 30); c.globalAlpha = k; drawGate(c, d.x, d.y, k, col); c.restore();
    const Y = y - 124 + Math.sin(this.time * 3 + d.x) * 3; c.globalAlpha = k; dot(c, d.x, Y, 23, INK); c.strokeStyle = col; c.lineWidth = 3.4; c.stroke(); if (d.reward === 'elite') { c.strokeStyle = '#ffe28a'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(d.x, Y, 29, 0, 6.284); c.stroke(); c.setLineDash([]); }
    drawIcon(c, d.to === 'spring' ? 'spring' : d.to === 'boss' ? 'boss' : d.god ?? d.reward, d.x, Y, 30, col); if (d.reward === 'elite') drawIcon(c, 'elite', d.x + 21, Y + 18, 18, '#ffe28a'); c.globalAlpha = 1;
    const u = this.cam.dpr / this.cam.S; c.save(); c.globalAlpha = k; c.translate(d.x, y + 20 * u); c.scale(u, u); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.font = '700 14px system-ui, "Segoe UI", Roboto, sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(7,5,11,.9)'; c.strokeText(text, 0, 0); c.fillStyle = col; c.fillText(text, 0, 0); c.restore();
    votes.forEach((s, i) => { const x = d.x + (i - (votes.length - 1) / 2) * 19; dot(c, x, Y + 37, 8, INK); dot(c, x, Y + 37, 5.6, SEAT_COLOR[s.i]!); });
  }
  private spring(c: Ctx, s: { x: number; y: number; used: boolean }): void {
    const y = s.y * SQ, a = s.used ? 0.35 : 1; c.fillStyle = INK; c.beginPath(); c.ellipse(s.x, y, 66, 46, 0, 0, 6.284); c.fill();
    const g = c.createRadialGradient(s.x, y, 4, s.x, y, 60); g.addColorStop(0, s.used ? '#24505c' : '#c9fbff'); g.addColorStop(0.5, s.used ? '#16323c' : '#46c8dc'); g.addColorStop(1, '#0c3a4c'); c.fillStyle = g; c.beginPath(); c.ellipse(s.x, y, 58, 39, 0, 0, 6.284); c.fill();
    c.strokeStyle = `rgba(220,252,255,${0.6 * a})`; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const q = (this.time * 0.5 + i / 3) % 1; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(s.x, y, 54 * q, 36 * q, 0, 0, 6.284); c.stroke(); } c.globalAlpha = 1;
    for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.284; ink(c, `M${s.x + Math.cos(t) * 63 - 10} ${y + Math.sin(t) * 43 + 6}l3 -11l9 -3l8 6l1 8z`, '#8a92a8', '#2a2e44', '#e8f4ff', y - 50, y + 50, 1.8); }
    if (!s.used) { c.globalCompositeOperation = 'lighter'; glow(c, s.x, y - 10, 120, '#7fe6ff', 0.55, 0.8); c.globalCompositeOperation = 'source-over'; drawIcon(c, 'heal', s.x, y - 66 + Math.sin(this.time * 3) * 4, 30, '#c9fbff'); }
  }
  private edge(c: Ctx, w: World): void {
    const p = new Path2D(); w.arena.poly.forEach(([x, y], i) => (i ? p.lineTo(x, y * SQ) : p.moveTo(x, y * SQ))); p.closePath();
    c.save(); c.clip(p); const k = 0.75 + Math.sin(this.time * 4) * 0.12; c.lineJoin = 'round'; c.strokeStyle = `rgba(255,74,56,${0.42 * k})`; c.lineWidth = w.edge * 1.8; c.stroke(p); c.strokeStyle = `rgba(255,190,150,${0.35 * k})`; c.lineWidth = w.edge * 0.9; c.stroke(p); c.restore();
  }
  private overlay(c: Ctx, w: World, W: number, H: number): void {
    const cam = this.cam; c.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.vignette) { const [cv, g] = makeCanvas(128, 128); const r = g.createRadialGradient(64, 60, 34, 64, 64, 92); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(2,0,2,.52)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); this.vignette = cv; }
    c.drawImage(this.vignette, 0, 0, W, H);
    const p = w.player, low = p.hp / p.maxHp < 0.3 && p.hp > 0 ? (this.opts.calm ? 0.35 : 0.35 + 0.25 * Math.sin(this.time * 6)) : 0, red = Math.max(low, this.hurtA * 0.6);
    if (red > 0.02) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.62); g.addColorStop(0, 'rgba(200,20,30,0)'); g.addColorStop(1, `rgba(210,24,36,${red})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (p.slowWorldT > 0) { c.fillStyle = 'rgba(60,200,150,.09)'; c.fillRect(0, 0, W, H); }
    if (this.flash > 0.01) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(this.flashCol, Math.min(0.7, this.flash)); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    // ekran dışı tehdit okları
    const d = cam.dpr, m = 26 * d, top = 74 * d; let n = 0;
    const mark = (x: number, y: number, col: string, big = 1): void => {
      const [sx0, sy0] = cam.toScreen(x, y), sx = sx0 * d, sy = sy0 * d - 20 * d; if (sx > -6 * d && sx < W + 6 * d && sy > 30 * d && sy < H + 6 * d) return; if (n++ > 5) return;
      const X = Math.max(m, Math.min(W - m, sx)), Y = Math.max(top, Math.min(H - m, sy)), a = Math.atan2(sy - Y, sx - X); c.save(); c.translate(X, Y); c.rotate(a); c.scale(d * big, d * big); c.fillStyle = INK; c.beginPath(); c.moveTo(17, 0); c.lineTo(-9, -13); c.lineTo(-4, 0); c.lineTo(-9, 13); c.closePath(); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(12, 0); c.lineTo(-5, -8); c.lineTo(-1, 0); c.lineTo(-5, 8); c.closePath(); c.fill(); c.restore();
    };
    if (w.net) for (const s of w.seats) if (!s.gone && s.i !== w.me) mark(s.player.x, s.player.y, SEAT_COLOR[s.i]!, s.player.down ? 1.5 + Math.sin(this.time * 9) * 0.2 : 1.25);
    n = 0;
    if (w.phase === 'fight') for (const e of w.enemies) if (e.alive && !e.hidden && e.spawnT <= 0) mark(e.x, e.y, e.state === 'windup' ? '#ff4a38' : e.elite || e.boss ? '#ffe28a' : '#f0e6ff');
    if (w.phase === 'doors') for (const q of w.doors) mark(q.x, q.y, q.god ? GODS[q.god].color : REWARD_COLOR[q.reward] ?? '#fff');
  }
}
/** Kapının altında yazan ödül. */
const DOOR_TEXT: Record<string, string> = { charm: 'Tılsım', ember: 'Köz', bargain: 'Pazarlık' };
function doorText(d: { reward: string; god: GodId | null; to: string }, region: number): string {
  if (d.to === 'boss') return 'Patron'; if (d.to === 'spring') return 'Pınar';
  if (d.reward === 'hp') return `+${TUNE.vigor.add[region]} azami can`; if (d.reward === 'heal') return `${TUNE.reward.heal} can yenile`;
  return d.god ? (d.reward === 'elite' ? `Usta · ${GODS[d.god].name}` : GODS[d.god].name) : DOOR_TEXT[d.reward] ?? '';
}
const y2 = (e: GameEvent): boolean => e.y2 > 0;
