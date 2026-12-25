import { applyBurn, applyChill, burst, iceShards, strike, zone } from '../sim/effects';
import type { FusionDef } from '../sim/types';
import { TUNE } from './tuning';
import { sin, cos } from '../sim/dmath';

/** Destanlar: iki tanrının birleşimi. */
export const FUSIONS: FusionDef[] = [
  {
    id: 'f_yangin', gods: ['ulgen', 'od'], name: 'Yıldırım Yangını', motto: 'Gök ocağa eğildi.', prep: 'burn',
    desc: 'Şimşeğin değdiği düşmanın kalan bütün yanığı bir anda patlar.', nums: [{ k: 'Patlama', v: () => 'kalan yanık ×1,5' }],
    hooks: {
      onHit(w, _i, c) {
        if (c.src !== 'lightning' || c.e.burn <= 0) return;
        const e = c.e, left = e.burn * TUNE.burn.dps * e.burnPow * Math.max(0.5, e.burnT) * 1.5;
        e.burn = 0; e.burnT = 0; e.burnPow = 1;
        w.fx(c.depth + 1, () => { w.emit('explode', e.x, e.y, { v: 58, s: 'fusion' }); w.hit(e, left, { depth: c.depth + 1, src: 'fire', heavy: true, knock: 120 }); });
      },
    },
  },
  {
    id: 'f_kirik', gods: ['ulgen', 'ayaz'], name: 'Kırık Gök', motto: 'Donan gök, çatladı.', prep: 'freeze',
    desc: 'Şimşek yiyen donmuş düşman, şimşek taşıyan 8 buz parçasına ayrılır.', nums: [{ k: 'Parça', v: () => '8 × 22' }],
    hooks: { onHit(w, _i, c) { if (c.src === 'lightning' && c.e.frozen > 0) { const e = c.e; e.frozen = 0.01; w.fx(c.depth + 1, () => iceShards(w, e, 22, c.depth + 1)); } } },
  },
  {
    id: 'f_adim', gods: ['ulgen', 'yel'], name: 'Fırtına Adımı', motto: 'Yel yolu çizdi, gök yaktı.',
    desc: 'Son atılmalarının noktaları 2 saniye elektrik telleriyle bağlanır.', nums: [{ k: 'Tel hasarı', v: () => '14 / 0,25 sn' }],
    hooks: { onDashEnd(w, _i, c) { zone(w, 'wire', c.x0, c.y0, 20, 2, 14, 0.25, 1, 1, c.x, c.y); } },
  },
  {
    id: 'f_kartal', gods: ['ulgen', 'umay'], name: 'Gök Kartalı', motto: 'Kuşlar göğün dilini öğrendi.', prep: 'birds',
    desc: 'Kuşların kartala dönüşür; her dalış bir yıldırım indirir.', nums: [{ k: 'Dalış yıldırımı', v: () => '22' }],
    hooks: {
      onBirdHit(w, _i, e, depth) { const { x, y } = e; w.fx(depth + 1, () => strike(w, x, y, 56, 22, depth + 1)); },
      onRoom(w) { w.addBird('kus'); w.addBird('kus'); },
    },
  },
  {
    id: 'f_buhar', gods: ['od', 'ayaz'], name: 'Buhar Patlaması', motto: 'Ateş buza sarıldı. Buz dayanamadı.', prep: 'freezeburn',
    desc: 'Donmuş düşmana yanık değince geniş alana sersemleten buhar patlar.', nums: [{ k: 'Buhar', v: () => '45' }, { k: 'Sersemletme', v: () => '1 sn' }],
    hooks: {
      onBurn(w, _i, e, depth) {
        if (e.frozen <= 0 || e.steamed) return;
        e.steamed = true;
        const { x, y } = e;
        w.fx(depth + 1, () => burst(w, x, y, 165, 45, depth + 1, 'steam', 'steam', { depth: depth + 1, src: 'steam', heavy: true }, (o) => { if (!o.boss) { o.stun = Math.max(o.stun, 1); w.cancelAttack(o); } }));
      },
    },
  },
  {
    id: 'f_hortum', gods: ['od', 'yel'], name: 'Ateş Hortumu', motto: 'Yel ateşi elinden tuttu.',
    desc: 'Özel saldırın, düşmanları çekip yakan gezgin bir hortum doğurur.', nums: [{ k: 'Hortum', v: () => '9 / 0,25 sn' }, { k: 'Süre', v: () => '4 sn' }],
    hooks: { onSpecial(w, _i, c) { zone(w, 'tornado', c.x + cos(c.ang) * 60, c.y + sin(c.ang) * 60, 72, 4, 9, 0.25, 1, 1.3); } },
  },
  {
    id: 'f_anka', gods: ['od', 'umay'], name: 'Anka', motto: 'Küllerin de kanadı var.',
    desc: 'Bölge başına bir kez ölümden 40 canla ve dev bir alev dalgasıyla dönersin.', nums: [{ k: 'Dönüş', v: () => '40 can' }, { k: 'Alev dalgası', v: () => '140' }],
    hooks: {
      onFatal(w) {
        if (w.ankaRegion >= w.region) return false;
        w.ankaRegion = w.region;
        w.reviveWith(40, 'anka');
        return true;
      },
    },
  },
  {
    id: 'f_tipi', gods: ['ayaz', 'yel'], name: 'Tipi', motto: 'Yel kışı sırtladı, getirdi.',
    desc: 'Hareket ettikçe çevrende büyüyen, üşüten bir kar fırtınası oluşur.', nums: [{ k: 'Tipi', v: () => '7 + 1 üşüme / 0,5 sn' }],
    hooks: {
      onTick(w, i, dt) {
        const p = w.player;
        i.a = Math.max(0, Math.min(1, i.a + (p.moving || p.dashT > 0 ? dt * 0.7 : -dt * 0.35)));
        w.blizzard = i.a;
        i.t += dt;
        if (i.t < 0.5 || i.a < 0.12) return;
        i.t = 0;
        w.query(p.x, p.y, 60 + 125 * i.a, (e) => { applyChill(w, e, 1, 1); w.hit(e, 7, { depth: 1, src: 'ice', quiet: true }); });
      },
    },
  },
  {
    id: 'f_yumurta', gods: ['ayaz', 'umay'], name: 'Buz Yumurtası', motto: 'Kışın da baharı var.', prep: 'freeze',
    desc: 'Donmuşken ölen düşman yumurta bırakır; yumurtadan buz kuşu çıkar.', nums: [{ k: 'Buz kuşu', v: () => '14 + 2 üşüme' }, { k: 'Ömür', v: () => '14 sn' }],
    hooks: { onKill(w, _i, c) { if (c.e.frozen > 0) { zone(w, 'egg', c.e.x, c.e.y, 12, 0.8, 0, 9, 1); w.emit('egg', c.e.x, c.e.y); } } },
  },
  {
    id: 'f_goc', gods: ['yel', 'umay'], name: 'Göç', motto: 'Sürü yola çıktı.', prep: 'birds',
    desc: 'Her atılmanda bütün kuşlar seninle aynı hatta uçup düşmanları deler.', nums: [{ k: 'Delme', v: () => 'kuş başına 22' }],
    hooks: {
      onDashStart(w, _i, c) { if (!w.birds.some((b) => b.active)) { w.addBird('kus'); w.addBird('kus'); } w.flock(c.ang); },
    },
  },
];
export const FUSION_BY_ID: Record<string, FusionDef> = Object.fromEntries(FUSIONS.map((f) => [f.id, f]));

/** Anka dönüşünün alev dalgası; güç tadımında da gösterilir. */
export function ankaWave(w: import('../sim/world').World): void {
  const p = w.player;
  w.emit('nova', p.x, p.y, { v: 460, s: 'od', heavy: true });
  w.query(p.x, p.y, 460, (e) => { w.hit(e, 140, { depth: 1, src: 'fire', heavy: true, knock: 420 }); applyBurn(w, e, 4, 1, 1.4); });
}
