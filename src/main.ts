import './ui/styles.css';
import { AudioEngine } from './audio/engine';
import { Music } from './audio/music';
import { Sfx } from './audio/sfx';
import { BARGAINS } from './data/bargains';
import { BOSS_LINES, ERLIK_OPEN, INTRO, pickLine } from './data/dialogue';
import { FUSION_BY_ID } from './data/fusions';
import { GODS, GOD_IDS } from './data/gods';
import { MAX_NODES, NODES, metaMods, spentLevels } from './data/meta';
import { REGIONS } from './data/regions';
import { TUNE } from './data/tuning';
import { Keyboard } from './input/keyboard';
import { Touch } from './input/touch';
import { CampScene } from './render/camp';
import { Scene } from './render/scene';
import { Saves } from './save/store';
import { Bot } from './sim/bot';
import type { GameEvent } from './sim/events';
import { emptyInput, type EnemyKind, type GodId } from './sim/types';
import { World } from './sim/world';
import { Cards } from './ui/cards';
import { Debug } from './ui/debug';
import { el } from './ui/dom';
import { Hud, TIP } from './ui/hud';
import { Menus, killerName, type MenuHost } from './ui/menus';

type Mode = 'title' | 'camp' | 'run' | 'end';
const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1';
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

class Game {
  private saves = new Saves(); private meta = this.saves.loadMeta(calm);
  private app = document.getElementById('app')!; private canvas = el('canvas', 'game'); private c = this.canvas.getContext('2d', { alpha: false })!;
  private audio = new AudioEngine(); private sfx = new Sfx(this.audio); private music = new Music(this.audio);
  private scene = new Scene(); private campScene = new CampScene(); private world: World | null = null; private mode: Mode = 'title'; private paused = false;
  private hud = new Hud(() => this.pause(), () => this.world?.skipTaste()); private cards = new Cards(); private menus: Menus; private touch: Touch; private keys: Keyboard; private debug: Debug | null = null; private fade = el('div', 'fade'); private rot = el('div', 'saving');
  private inp = emptyInput(); private acc = 0; private last = 0; private quality = 0; private slowFor = 0; private fastFor = 0; private avg = 16; private endT = 0; private frameN = 0; private offerShown: unknown = null; private lineShown = ''; private bot: Bot | null = null;

  constructor() {
    const g = this; const host: MenuHost = {
      get meta() { return g.meta; }, hasRun: () => !!this.saves.loadRun(), start: () => this.startRun(), resume: () => this.resumeRun(), camp: () => this.toCamp(), title: () => this.toTitle(), unpause: () => this.unpause(), quit: () => this.finish(false, true),
      buy: (id) => this.buy(id), setWeapon: (w) => { this.meta.weapon = w; this.campScene.weapon = w; this.persist(); }, setCile: (n) => { this.meta.cile = n; this.persist(); }, settings: () => this.menus.settings(this.meta.settings, () => this.applySettings()), tap: () => { this.audio.unlock(); this.sfx.ui('tap'); }, talk: () => this.talk(),
    };
    this.menus = new Menus(host); this.app.append(this.canvas, this.hud.ctl, this.hud.root, this.cards.root, this.menus.root, this.fade, this.rot);
    this.touch = new Touch(this.hud.ctl); this.keys = new Keyboard(() => { if (this.mode !== 'run') return; if (this.paused) this.unpause(); else this.pause(); });
    this.cards.onFlip = () => this.sfx.ui('flip'); this.cards.onDone = () => { this.touch.clear(); this.syncMusic(); }; this.cards.target = () => { const w = this.world; return w ? this.scene.cam.toScreen(w.player.x, w.player.y - 30) : [0, 0]; };
    if (DEBUG) { this.debug = new Debug(() => this.world); this.app.append(this.debug.root); if (params.get('bot') === '1') this.bot = new Bot(0.8); }
    this.audio.onReady = () => { this.music.start(); this.syncMusic(); }; this.guard(); this.applySettings(); this.resize(); this.toTitle();
    this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
  }

  /** Tarayıcının oyunu bölen alışkanlıklarını kapatır. */
  private guard(): void {
    const stop = (e: Event) => { if (e.cancelable) e.preventDefault(); };
    for (const t of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, stop, { passive: false });
    document.addEventListener('touchmove', (e) => { if (!(e.target as Element | null)?.closest?.('.sheet, .offer, .campbot, input')) stop(e); }, { passive: false });
    for (const t of ['pointerdown', 'pointerup', 'keydown', 'touchend']) document.addEventListener(t, () => this.audio.unlock(), { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.persist(); this.audio.suspend(); } else { this.audio.resume(); this.last = performance.now(); } });
    addEventListener('pagehide', () => this.persist()); addEventListener('pageshow', () => this.audio.resume());
    addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200)); window.visualViewport?.addEventListener('resize', () => this.resize());
  }
  private persist(): void { this.saves.saveMeta(this.meta); }
  private applySettings(): void {
    const s = this.meta.settings; this.audio.volumes(s.music, s.sfx); this.scene.cam.shakeMul = s.calm ? Math.min(0.25, s.shake) : s.shake; this.scene.opts.numbers = s.numbers; this.scene.opts.calm = s.calm;
    this.app.style.setProperty('--btn', String(s.btn)); this.app.classList.toggle('lefty', s.lefty); this.app.classList.toggle('calm', s.calm); this.persist();
  }
  private resize(): void {
    const W = this.app.clientWidth || innerWidth, H = this.app.clientHeight || innerHeight, d = Math.min(2, devicePixelRatio || 1) * (this.quality > 2 ? 0.7 : 1);
    this.canvas.width = Math.round(W * d); this.canvas.height = Math.round(H * d); this.scene.cam.resize(W, H, d); this.app.classList.toggle('land', W > H);
  }

  // ───────── ekranlar
  private leave(): void { this.cards.root.classList.remove('on'); this.menus.clear(); this.paused = false; this.touch.clear(); this.keys.clear(); this.app.dataset.mode = this.mode; }
  private toTitle(): void { this.mode = 'title'; this.leave(); this.campSync(); this.menus.title(); this.syncMusic(); }
  private toCamp(): void { this.mode = 'camp'; this.world = null; this.leave(); this.campSync(); this.menus.camp(this.talk()); this.sfx.ui('talk'); this.syncMusic(); }
  private campSync(): void { this.campScene.growth = spentLevels(this.meta.nodes) / MAX_NODES; this.campScene.weapon = this.meta.weapon; }
  private talk(): string {
    const l = pickLine(this.meta); this.campScene.talk = 1.8; if (l.id !== this.lineShown) { this.lineShown = l.id; this.meta.heard = [...this.meta.heard.filter((x) => x !== l.id), l.id]; this.persist(); } return l.text;
  }
  private buy(id: string): boolean {
    const n = NODES.find((x) => x.id === id)!, l = this.meta.nodes[id] ?? 0, cost = n.costs[l]; if (cost === undefined || this.meta.ember < cost) { this.sfx.ui('no'); return false; }
    this.meta.ember -= cost; this.meta.nodes[id] = l + 1; if (id === 'hancer' || id === 'gurz') this.meta.weapon = id; this.persist(); this.campSync(); this.sfx.ui('buy'); return true;
  }
  private startRun(): void {
    const m = this.meta;
    if (!m.intro) { m.intro = true; this.persist(); this.menus.intro(INTRO, () => this.startRun()); return; }
    this.saves.clearRun(); m.runs++;
    const seed = Number(params.get('seed')) || (Math.random() * 0xffffffff) >>> 0;
    this.enter(new World({ seed, weapon: m.weapon, meta: metaMods(m.nodes), cile: m.cile, shadow: m.shadow, known: [...m.known], firstRun: m.runs === 1 })); this.persist();
  }
  private resumeRun(): void { const s = this.saves.loadRun(); if (!s) { this.toTitle(); return; } this.enter(World.load(s)); }
  private enter(w: World): void {
    this.world = w; this.mode = 'run'; this.leave(); this.endT = 0; this.acc = 0; this.offerShown = null; this.scene.reset(); this.hud.reset(); w.begin(); this.drain(); this.scene.cam.snap(w); this.blink(); this.syncMusic();
  }
  private blink(): void { this.fade.classList.remove('go'); void this.fade.offsetWidth; this.fade.classList.add('go'); }
  private pause(): void { const w = this.world; if (this.mode !== 'run' || this.paused || !w || w.phase === 'dead' || w.phase === 'won') return; this.paused = true; this.touch.clear(); this.keys.clear(); this.menus.pause(w); this.app.classList.add('paused'); this.syncMusic(); }
  private unpause(): void { this.paused = false; this.menus.clear(); this.app.classList.remove('paused'); this.last = performance.now(); this.touch.clear(); this.keys.clear(); this.syncMusic(); }

  private finish(won: boolean, quit = false): void {
    const w = this.world!, m = this.meta, r = w.run; this.app.classList.remove('paused');
    const gain = Math.round(w.ember + TUNE.meta.base + (Math.min(18, w.room) - 1) * TUNE.meta.perRoom + (won ? TUNE.meta.win : 0)); m.ember += gain;
    if (r.shadowBeaten || won) m.shadow = null;
    if (!won && !quit) { m.deaths++; const s = w.save(); m.shadow = { weapon: w.cfg.weapon, boons: s.boons, god: w.mainGod(), region: w.region, killer: r.killer }; }
    if (won) { m.wins++; m.cileMax = Math.min(5, Math.max(m.cileMax, w.cfg.cile + 1)); m.bestTime = m.bestTime ? Math.min(m.bestTime, r.time) : r.time; }
    m.last = { killer: quit ? '' : r.killer, god: w.mainGod() ?? '', bargains: [...w.bargains], room: w.room, won, shadowBeaten: r.shadowBeaten, weapon: w.cfg.weapon, fusions: w.fusions.map((f) => f.id) };
    this.saves.clearRun(); this.persist(); this.mode = 'end'; this.leave(); this.menus.end(w, won, gain, quit); this.syncMusic();
  }

  // ───────── ses ve olaylar
  private syncMusic(): void {
    const w = this.world;
    if (this.mode === 'title' || this.mode === 'camp' || !w) { this.music.set({ mode: 'camp', fight: false, boss: false, warped: false }); return; }
    const counts: Partial<Record<GodId, number>> = {}; for (const g of GOD_IDS) { const n = w.godCount(g); if (n) counts[g] = n; }
    const boss = w.stage === 'boss' && this.mode === 'run';
    this.music.set({ mode: this.mode === 'end' ? 'end' : 'run', region: w.region, boss, fight: !this.paused && (w.phase === 'fight' || w.phase === 'taste' || w.phase === 'bossIntro'), warped: boss && w.boss?.kind === 'erlik' && w.boss.phase === 2 && w.phase === 'fight', counts, fusions: w.fusions.map((f) => f.id), suret: w.player.suretT > 0 ? w.player.suretGod : null });
  }
  private buzz(p: number | number[]): void { if (this.meta.settings.vibrate && typeof navigator.vibrate === 'function' && this.touch.used) { try { navigator.vibrate(p); } catch { /* desteklenmiyor */ } } }
  private know(list: string[], id: string): void { if (id && !list.includes(id)) list.push(id); }
  private drain(): void { const w = this.world!; const ev = w.events; for (let i = 0; i < ev.length; i++) this.on(w, ev[i]!); ev.length = 0; }
  private on(w: World, e: GameEvent): void {
    this.scene.onEvent(w, e); this.sfx.event(w, e); const m = this.meta;
    switch (e.type) {
      case 'hit': if (e.x2 === 0 && e.heavy) this.buzz(14); break;
      case 'hurt': this.buzz(45); break;
      case 'perfectDodge': this.buzz([10, 20, 30]); if (!m.taught.includes('perfect')) { m.taught.push('perfect'); this.hud.hint('<b>Kusursuz kaçış!</b> Sıradaki vuruşun iki kat.', 2.6); } break;
      case 'roomStart': {
        this.scene.cam.snap(w); this.blink(); if (w.snapshot) { if (this.saves.saveRun(w.snapshot)) { this.rot.classList.remove('on'); void this.rot.offsetWidth; this.rot.classList.add('on'); } }
        const r = REGIONS[w.region]!; if (w.stage === 'spring') this.hud.banner('Pınar', 'Dinlen. Sırada kapının arkasındaki var.', 2); else if (w.stage === 'room' && w.idx === 0) this.hud.banner(r.name, r.sub, 2.4, 'region'); this.syncMusic(); break;
      }
      case 'bossIntro': case 'shadowMeet': {
        const k = w.boss!.kind, [n, s] = BOSS_LINES[k]!; this.know(m.foes, k); this.hud.bossName(n); this.hud.banner(n, e.type === 'shadowMeet' ? `Seni düşüren: ${killerName(e.s)}` : s, 2.3, 'bossin'); this.syncMusic(); break;
      }
      case 'bossStart': this.syncMusic(); if (e.s === 'erlik') { const said = BARGAINS.filter((b) => w.bargains.has(b.id)).map((b) => b.erlik); const list = said.length ? said : [ERLIK_OPEN[w.cfg.seed % ERLIK_OPEN.length]!]; list.forEach((t, i) => setTimeout(() => { if (this.world === w && w.phase === 'fight') this.hud.speak('Erlik Han', t, 2.9); }, i * 3000)); } break;
      case 'bossSay': if (e.s !== 'eye' && e.s) this.hud.speak('Erlik Han', e.s); else if (!m.taught.includes('eye')) { m.taught.push('eye'); this.hud.hint('Gözü açıldı! <b>Önden vur</b>, iki kat hasar.', 3); } break;
      case 'bossPhase': this.buzz([30, 40, 60]); this.syncMusic(); break;
      case 'bossDown': this.buzz([40, 30, 90]); this.syncMusic(); break;
      case 'enemySpawn': if (e.s !== 'kukla') { if (e.flag && !m.taught.includes('usta')) { m.taught.push('usta'); this.hud.hint('Halkalı düşman bir <b>Usta</b>. Üç kat dayanır.', 3.4); } this.know(m.foes, e.s as EnemyKind); } break;
      case 'offer': this.syncMusic(); break;
      case 'boonPicked': this.buzz(25); this.know(m.known, e.s); this.persist(); if (e.flag) { const f = FUSION_BY_ID[e.s]!; this.hud.banner(f.name, f.motto, 2.2, 'fusion'); } this.syncMusic(); break;
      case 'ultReady': if (!m.taught.includes('ult')) { m.taught.push('ult'); this.hud.hint(this.key() ? 'Tecelli doldu: <b>L</b>' : 'Tecelli doldu: <b>davula</b> dokun', 4); } break;
      case 'suret': this.buzz([30, 20, 30, 20, 80]); this.hud.banner(GODS[e.s as GodId].suret, '', 1.5, 'fusion'); this.syncMusic(); break;
      case 'suretEnd': case 'roomClear': case 'tasteStart': case 'tasteEnd': case 'wave': case 'doorsOpen': this.syncMusic(); break;
      case 'streak': this.buzz(20); this.hud.streak(e.v); break;
      case 'revive': this.hud.banner(e.s === 'anka' ? 'Anka' : 'Son Nefes', 'Kalk. Bitmedi.', 1.6, 'fusion'); break;
      case 'death': this.buzz([80, 40, 160]); this.saves.clearRun(); this.syncMusic(); break;
      default: break;
    }
  }
  private key(): boolean { return this.keys.used && !this.touch.used; }
  private teach(w: World): void {
    const t = this.meta.taught, p = w.player; if (t.includes('dash')) return;
    if (!t.includes('move')) { if (p.walked > 90) { t.push('move'); this.hud.clearHint(); } else if (w.phaseT > 0.2 || w.phase === 'fight') this.hud.hint(TIP.move(this.key()), 0.4); return; }
    if (!t.includes('attack')) { if (p.hitCount > 2) { t.push('attack'); this.hud.clearHint(); } else if (w.nearest(p.x, p.y, 260)) this.hud.hint(TIP.attack(this.key()), 0.4); return; }
    if (p.dashT > 0) { t.push('dash'); this.hud.clearHint(); this.persist(); } else if (w.phase === 'fight' && w.hazards.some((h) => h.active && !h.visual && Math.hypot(h.x - p.x, h.y - p.y) < 150)) this.hud.hint(TIP.dash(this.key()), 1.4);
  }

  // ───────── kare
  private frame(now: number): void {
    requestAnimationFrame((t) => this.frame(t));
    const raw = Math.max(0, (now - this.last) / 1000), dt = Math.min(0.1, raw); this.last = now; this.frameN++;
    const w = this.world;
    if (this.mode === 'title' || this.mode === 'camp' || !w) { this.campScene.update(dt); this.campScene.floor = this.menus.floor(); this.campScene.draw(this.c, this.canvas.width, this.canvas.height, this.scene.cam.dpr); this.debug?.frame(raw, this.quality); return; }
    const live = this.mode === 'run' && !this.paused, off = w.phase === 'offer';
    if (live) {
      if (off) { this.acc = 0; if (this.offerShown !== w.offer && !this.cards.open) { this.offerShown = w.offer; this.touch.clear(); this.keys.clear(); this.cards.show(w); } }
      else {
        this.acc += dt * w.timeScale; let n = 0; const inp = this.inp;
        while (this.acc >= TUNE.dt && n++ < TUNE.maxStepsPerFrame) {
          this.acc -= TUNE.dt; inp.mx = inp.my = 0; inp.attack = inp.special = inp.attackDown = inp.specialDown = inp.dashDown = inp.ultDown = false; this.keys.read(inp); this.touch.read(inp); w.step(this.bot ? this.bot.drive(w) : inp); this.drain(); if (w.phase === 'offer') break;
        }
        if (n >= TUNE.maxStepsPerFrame) this.acc = Math.min(this.acc, TUNE.dt);
        if (w.cfg.firstRun) this.teach(w);
        if (w.phase === 'dead' || w.phase === 'won') { this.endT += dt; if (this.endT > (w.phase === 'won' ? 1.8 : 2)) this.finish(w.phase === 'won'); }
      }
      this.hud.update(w, dt);
    }
    if (!this.paused || this.frameN % 6 === 0) { if (!off || this.frameN % 3 === 0) { this.scene.update(w, off ? dt * 3 : dt, off || this.mode === 'end'); this.scene.draw(this.c, w, live && !off ? Math.min(1, this.acc / TUNE.dt) : 1); } }
    this.cards.frame(dt); this.debug?.frame(raw, this.quality); if (live && !off && !document.hidden) this.tune(raw * 1000);
  }
  /** Kare süresi 20 ms'yi sürekli aşarsa: parçacık → ışık → çözünürlük. */
  private tune(ms: number): void {
    if (ms > 250) return; this.avg += (ms - this.avg) * 0.05;
    if (this.avg > 20) { this.slowFor += ms; this.fastFor = 0; } else { this.slowFor = Math.max(0, this.slowFor - ms); this.fastFor += ms; }
    if (this.slowFor > 1500 && this.quality < 3) { this.quality++; this.slowFor = 0; this.scene.opts.quality = this.quality; if (this.quality > 2) this.resize(); }
    else if (this.fastFor > 25000 && this.quality > 0 && this.quality < 3) { this.quality--; this.fastFor = 0; this.scene.opts.quality = this.quality; }
  }
  get debugWorld(): World | null { return this.world; }
}
const game = new Game();
if (DEBUG) (window as unknown as { kut: Game }).kut = game;
