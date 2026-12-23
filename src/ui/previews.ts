import { BOON_BY_ID } from '../data/boons';
import { FUSION_BY_ID } from '../data/fusions';
import { Scene } from '../render/scene';
import { applyBurn, applyChill, freeze } from '../sim/effects';
import { emptyInput, type BoonSlot, type Card, type GodId, type WeaponId } from '../sim/types';
import { World } from '../sim/world';

const SRC: Record<GodId, string> = { ulgen: 'u_attack', od: 'o_attack', ayaz: 'a_attack', yel: 'y_attack', umay: 'm_attack' };
/** Kart önizlemesi: seçilecek gücü gerçekten çalıştıran küçük bir dünya. */
export class Preview {
  private w: World; private sc = new Scene(true); private inp = emptyInput(); private t = 0; private acc = 0; private mode: BoonSlot | 'all'; private c: CanvasRenderingContext2D;
  constructor(private cv: HTMLCanvasElement, card: Card, weapon: WeaponId, region: number, private prep = '') {
    this.c = cv.getContext('2d')!;
    this.w = new World({ seed: 7 + card.id.length * 13, weapon, meta: { hp: 0, rerolls: 0, rarity: 0, regionHeal: 0, revive: 0, startBoon: 0 }, cile: 0, shadow: null, known: [], firstRun: false });
    this.w.room = region * 6 + 1; this.w.setupPreview();
    const b = BOON_BY_ID[card.id], f = FUSION_BY_ID[card.id];
    this.mode = 'attack'; this.prep = (b ?? f)?.prep ?? '';
    if (b) { if (b.slot === 'passive') { this.w.addBoon(SRC[b.god], 1); this.mode = b.god === 'yel' ? 'dash' : 'attack'; } else this.mode = b.slot; this.w.addBoon(b.id, card.rarity, card.level); }
    else if (f) { for (const g of f.gods) this.w.addBoon(SRC[g], 1); if (f.gods[0] === 'ulgen' && f.gods[1] === 'od') { this.w.addBoon('o_attack', 1); this.w.addBoon('u_special', 1); } if (card.id === 'f_buhar' || card.id === 'f_yumurta' || card.id === 'f_kirik') this.w.addBoon('a_attack', 1, 3); this.w.addFusion(f.id); this.mode = 'all'; }
    else { this.w.debugBoon(card.id); this.mode = card.type === 'charm' ? 'all' : card.id === 'adim' ? 'dash' : 'attack'; }
    this.resize();
  }
  private resize(): void {
    const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = Math.max(60, this.cv.clientWidth || r.width || 110), H = Math.max(60, this.cv.clientHeight || r.height || 110);
    this.cv.width = W * d; this.cv.height = H * d; this.sc.cam.resize(W, H, d); this.sc.cam.scale = (Math.min(W, H) / 250) * d; this.sc.cam.anchorY = 0.62; this.sc.cam.still = true; this.sc.opts.quality = 1;
  }
  frame(dt: number): void {
    this.acc += Math.min(dt, 0.05); let n = 0;
    while (this.acc > 1 / 60 && n++ < 3) { this.acc -= 1 / 60; this.tick(); }
    const p = this.w.player; this.sc.update(this.w, dt, false); this.sc.cam.x = p.x * 0.6; this.sc.cam.y = p.y * 0.6; this.sc.draw(this.c, this.w, 1);
  }
  private tick(): void {
    const w = this.w, i = this.inp, p = w.player; this.t += 1 / 60;
    let n = 0; for (const e of w.enemies) if (e.alive) n++;
    if (n < 4) { const a = w.crng.range(0, 6.28), e = w.spawnEnemy('kukla', Math.cos(a) * 82, Math.sin(a) * 74, 0.3); e.dummy = true; e.hp = e.maxHp = 64; const pr = this.prep; w.later(0.36, 0, () => { if (!e.alive) return; if (pr === 'burn') applyBurn(w, e, 3, 1); if (pr === 'chill') applyChill(w, e, 2, 1); if (pr === 'freeze' || pr === 'freezeburn') freeze(w, e, 2.5); if (pr === 'shock') e.shock = 4; }); }
    i.attack = i.special = i.attackDown = i.specialDown = i.dashDown = i.ultDown = false; i.mx = -p.x * 0.012; i.my = -p.y * 0.012;
    const k = this.t % 1.7, on = (a: number) => k >= a && k < a + 0.02, m = this.mode;
    if (m === 'attack' || m === 'all') i.attack = m === 'attack' || k < 1;
    if ((m === 'special' && on(0.35)) || (m === 'all' && on(1.05))) { i.specialDown = true; p.specialCd = 0; } i.special = m === 'special' ? k > 0.35 && k < 1 : m === 'all' && k > 1.05 && k < 1.5;
    if ((m === 'dash' && (on(0.3) || on(1.1))) || (m === 'all' && on(1.5))) { i.dashDown = true; p.dashCharges = 2; const a = Math.floor(this.t / 0.85) * 2.2; i.mx = Math.cos(a) - p.x * 0.012; i.my = Math.sin(a) - p.y * 0.012; if (w.phase !== 'fight') p.perfectReady = false; if (this.prep === '' && w.hooks.onPerfect.length && on(0.3)) for (const h of w.hooks.onPerfect) h.fn(w, h.inst); }
    if (m === 'dash') i.attack = k > 1.3; if (m === 'ult' && this.t % 4.4 < 0.03 + 0.4 && this.t % 4.4 > 0.4) { p.gauge = 1; i.ultDown = p.act === 'none' && p.slowWorldT <= 0; } if (m === 'ult' && this.t % 4.4 > 1) { p.gauge = 0; i.attack = p.slowWorldT > 0; }
    if (this.prep === 'birds' && !w.birds.some((b) => b.active)) for (let q = 0; q < 3; q++) w.addBird('kus', 9, 1, (q + 1) / 3);
    w.step(i); for (const e of w.events) this.sc.onEvent(w, e); w.events.length = 0;
  }
}
