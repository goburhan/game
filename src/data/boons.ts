import { applyBurn, applyChill, burst, chain, feathers, freeze, iceSpears, meteor, pull, shockHit, strike, windSlash, zone } from '../sim/effects';
import type { BoonDef, Enemy, HitCtx } from '../sim/types';
import type { World } from '../sim/world';
import { sin, cos, atan2 } from '../sim/dmath';

/*
 * i.m = nadirlik × seviye çarpanı. Seviye 3 (i.level > 2) davranışı ikiye katlar.
 * Yeni bir lütuf eklemek için bu listeye bir satır yazmak yeterlidir.
 */
const r0 = (n: number) => String(Math.round(n)).replace('.', ',');
const r1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
const pct = (n: number) => '%' + Math.round(n * 100);
const L3 = (level: number) => level > 2;
const isAtk = (c: HitCtx) => c.src === 'attack' && c.depth === 0;
const isSpec = (c: HitCtx) => c.src === 'special' && c.depth === 0;
const direct = (c: HitCtx) => c.depth === 0;

const inView = (w: World): Enemy[] => w.enemies.filter((e) => e.alive && !e.hidden && e.spawnT <= 0 && w.onScreen(e.x, e.y, 40));

export const BOONS: BoonDef[] = [
  // ───────── Ülgen
  {
    id: 'u_attack', god: 'ulgen', slot: 'attack', name: 'Göğün Çatalı', desc: 'Saldırın isabet edince şimşek 2 düşmana sıçrar.',
    lvl3: 'Şimşek iki ayrı dala bölünür.', nums: [{ k: 'Sıçrama hasarı', v: (m) => pct(0.4 * m) }, { k: 'Dal', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onHit(w, i, c) {
        if (!isAtk(c)) return;
        const jumps = 2 + w.stats.chain;
        w.fx(1, () => {
          const seen = [c.e.id];
          chain(w, c.e, c.dmg * 0.4 * i.m, jumps, 1, seen);
          if (L3(i.level)) chain(w, c.e, c.dmg * 0.4 * i.m, jumps, 1, seen);
        });
      },
    },
  },
  {
    id: 'u_special', god: 'ulgen', slot: 'special', name: 'Gökten İnen', desc: 'Özel saldırının vurduğu her hedefe gökten yıldırım iner.',
    lvl3: 'Her hedefe iki yıldırım iner.', nums: [{ k: 'Yıldırım', v: (m) => r0(20 * m) }, { k: 'Hedef başına', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onHit(w, i, c) {
        if (!isSpec(c)) return;
        const { x, y } = c.e;
        w.later(0.12, 1, () => strike(w, x, y, 44, 20 * i.m, 1));
        if (L3(i.level)) w.later(0.32, 1, () => strike(w, x, y, 44, 20 * i.m, 1));
      },
    },
  },
  {
    id: 'u_dash', god: 'ulgen', slot: 'dash', name: 'Kalan Yıldırım', desc: 'Atıldığın yere 0,4 sn sonra yıldırım düşer.',
    lvl3: 'Vardığın yere de bir yıldırım düşer.', nums: [{ k: 'Yıldırım', v: (m) => r0(35 * m) }, { k: 'Düşen', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onDashStart(w, i, c) { const { x0, y0 } = c; w.later(0.4, 1, () => strike(w, x0, y0, 78, 35 * i.m, 1)); },
      onDashEnd(w, i, c) { if (L3(i.level)) { const { x, y } = c; w.later(0.3, 1, () => strike(w, x, y, 78, 35 * i.m, 1)); } },
    },
  },
  {
    id: 'u_ult', god: 'ulgen', slot: 'ult', name: 'Kopan Fırtına', desc: '4 saniyelik fırtına, düşmanlara 14 yıldırım indirir.', prep: 'gauge',
    lvl3: 'Her çakışta iki yıldırım birden iner.', nums: [{ k: 'Yıldırım', v: (m) => r0(30 * m) }, { k: 'Sayı', v: (_, l) => (L3(l) ? '28' : '14') }],
    hooks: {
      onUlt(w, i) {
        for (let k = 0; k < 14; k++) {
          w.later(0.15 + (k * 3.85) / 14, 1, () => {
            const list = inView(w);
            for (let j = 0; j < (L3(i.level) ? 2 : 1); j++) {
              const e = list.length ? w.crng.pick(list) : null;
              const p = w.player;
              strike(w, e ? e.x : p.x + w.crng.range(-160, 160), e ? e.y : p.y + w.crng.range(-160, 160), 60, 30 * i.m, 1);
            }
          });
        }
      },
    },
  },
  {
    id: 'u_p1', god: 'ulgen', slot: 'passive', name: 'Uzun Kol', desc: 'Şimşeklerin 2 kez daha sıçrar.', needs: 'lightning',
    lvl3: 'Şimşekler 4 kez daha sıçrar.', nums: [{ k: 'Ek sıçrama', v: (_, l) => (L3(l) ? '+4' : '+2') }, { k: 'Şimşek hasarı', v: (m) => '+' + pct(0.1 * m) }],
    mods: (i) => ({ chain: L3(i.level) ? 4 : 2, lightDmg: 0.1 * i.m }),
  },
  {
    id: 'u_p2', god: 'ulgen', slot: 'passive', name: 'Onuncu Gök', desc: 'Her 10. isabetin dev bir yıldırım çağırır.',
    lvl3: 'Dev yıldırım arka arkaya iki kez düşer.', nums: [{ k: 'Dev yıldırım', v: (m) => r0(60 * m) }, { k: 'Düşen', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onHit(w, i, c) {
        if (!direct(c)) return;
        if (++i.n < 10) return;
        i.n = 0;
        const { x, y } = c.e;
        w.fx(1, () => strike(w, x, y, 100, 60 * i.m, 1));
        if (L3(i.level)) w.later(0.25, 1, () => strike(w, x, y, 100, 60 * i.m, 1));
      },
    },
  },
  {
    id: 'u_p3', god: 'ulgen', slot: 'passive', name: 'Çakan Göz', desc: 'Şimşek çarpmış düşmana çok daha sık kritik vurursun.', needs: 'lightning', prep: 'shock',
    lvl3: 'Kritikler yeni bir şimşek sıçratır.', nums: [{ k: 'Kritik şansı', v: (m) => '+' + pct(0.2 * m) }],
    hooks: {
      critBonus: (_w, i, e) => (e.shock > 0 ? 0.2 * i.m : 0),
      onHit(w, i, c) { if (L3(i.level) && c.crit && direct(c)) w.fx(1, () => chain(w, c.e, c.dmg * 0.4, 1, 1)); },
    },
  },
  // ───────── Od Ana
  {
    id: 'o_attack', god: 'od', slot: 'attack', name: 'Kor Dokunuş', desc: 'Saldırının her isabeti düşmana 1 yanık yükler.',
    lvl3: 'Her isabet 2 yanık yükler.', nums: [{ k: 'Yük başına', v: (m) => r1(4 * m) + '/sn' }, { k: 'Yük', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: { onHit(w, i, c) { if (isAtk(c)) applyBurn(w, c.e, L3(i.level) ? 2 : 1, 1, i.m); } },
  },
  {
    id: 'o_special', god: 'od', slot: 'special', name: 'Harman Yeri', desc: 'Özel saldırın 3 saniye yanan bir zemin bırakır.',
    lvl3: 'Önünde ikinci bir yangın daha çıkar.', nums: [{ k: 'Zemin hasarı', v: (m) => r0(20 * m) + '/sn' }, { k: 'Yangın', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onSpecial(w, i, c) {
        const r = 84 * Math.min(1.5, Math.sqrt(i.m));
        zone(w, 'fire', c.x, c.y, r, 3, 10 * i.m, 0.5, 1, i.m);
        if (L3(i.level)) zone(w, 'fire', c.x + cos(c.ang) * r * 1.8, c.y + sin(c.ang) * r * 1.8, r, 3, 10 * i.m, 0.5, 1, i.m);
      },
    },
  },
  {
    id: 'o_dash', god: 'od', slot: 'dash', name: 'Ateş İzi', desc: 'Atıldığın yolda yanan bir iz kalır.',
    lvl3: 'Yan yana iki ateş izi bırakırsın.', nums: [{ k: 'İz hasarı', v: (m) => r0(24 * m) + '/sn' }, { k: 'İz', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onDashEnd(w, i, c) {
        const n = L3(i.level) ? [-24, 24] : [0];
        for (const o of n) {
          const ox = -sin(c.ang) * o, oy = cos(c.ang) * o;
          zone(w, 'fireline', c.x0 + ox, c.y0 + oy, 27, 2.2, 9.6 * i.m, 0.4, 1, i.m, c.x + ox, c.y + oy);
        }
      },
    },
  },
  {
    id: 'o_ult', god: 'od', slot: 'ult', name: 'Göğün Külleri', desc: 'Düşmanların üstüne 5 göktaşı yağar, hepsi 3 yanık yükler.', prep: 'gauge',
    lvl3: 'İkinci bir dalga daha yağar.', nums: [{ k: 'Göktaşı', v: (m) => r0(60 * m) }, { k: 'Sayı', v: (_, l) => (L3(l) ? '10' : '5') }],
    hooks: {
      onUlt(w, i) {
        const n = L3(i.level) ? 10 : 5;
        for (let k = 0; k < n; k++) {
          w.later(k * 0.17, 1, () => {
            const list = inView(w);
            const e = list.length ? list[(k * 7) % list.length]! : null;
            const a = w.crng.range(0, 6.28), d = w.crng.range(60, 170);
            const x = e ? e.x + w.crng.range(-14, 14) : w.player.x + cos(a) * d;
            const y = e ? e.y + w.crng.range(-14, 14) : w.player.y + sin(a) * d;
            meteor(w, x, y, 60 * i.m, 3, i.m, 1, 0.5);
          });
        }
      },
    },
  },
  {
    id: 'o_p1', god: 'od', slot: 'passive', name: 'Bulaşan Kor', desc: 'Yanarak ölen düşman patlar, yanığını çevresine bulaştırır.', needs: 'burn', prep: 'burn',
    lvl3: 'Patlama bir kez daha tekrarlanır.', nums: [{ k: 'Patlama', v: (m) => r0(28 * m) }, { k: 'Patlama sayısı', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onKill(w, i, c) {
        if (c.e.burn <= 0) return;
        const { x, y, burn } = c.e, d = c.depth + 1;
        const boom = () => burst(w, x, y, 104, 28 * i.m, d, 'fire', 'fire', null, (e) => applyBurn(w, e, Math.max(1, burn), d, i.m));
        w.fx(d, boom);
        if (L3(i.level)) w.later(0.25, d, boom);
      },
    },
  },
  {
    id: 'o_p2', god: 'od', slot: 'passive', name: 'Ocak Öfkesi', desc: 'Yanan düşmanlar bütün vuruşlarından fazla hasar alır.', needs: 'burn', prep: 'burn',
    lvl3: '5 ve üstü yanıkta bu bonus ikiye katlanır.', nums: [{ k: 'Yanana hasar', v: (m) => '+' + pct(0.25 * m) }],
    hooks: { dmgBonus: (_w, i, e) => (e.burn > 0 ? 0.25 * i.m * (L3(i.level) && e.burn >= 5 ? 2 : 1) : 0) },
  },
  {
    id: 'o_p3', god: 'od', slot: 'passive', name: 'Harlı Ocak', desc: 'Yanık sınırı 8’den 16’ya çıkar, yanık daha uzun sürer.', needs: 'burn', prep: 'burn',
    lvl3: 'Yanıklar iki kat hızlı işler.', nums: [{ k: 'Yanık sınırı', v: () => '16' }, { k: 'Süre', v: (m) => '+' + pct(0.2 * m) }],
    mods: (i) => ({ burnCap: 8, burnDur: 0.2 * i.m, burnRate: L3(i.level) ? 1 : 0 }),
  },
  // ───────── Ayaz Ata
  {
    id: 'a_attack', god: 'ayaz', slot: 'attack', name: 'Kırağı', desc: 'Saldırının her isabeti 1 üşüme yükler; yeterince üşüyen donar.',
    lvl3: 'Her isabet 2 üşüme yükler.', nums: [{ k: 'Soğuk hasarı', v: (m) => r0(4 * m) }, { k: 'Üşüme', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onHit(w, i, c) {
        if (!isAtk(c)) return;
        applyChill(w, c.e, L3(i.level) ? 2 : 1, 1);
        w.fx(1, () => w.hit(c.e, 4 * i.m, { depth: 1, src: 'ice', quiet: true }));
      },
    },
  },
  {
    id: 'a_special', god: 'ayaz', slot: 'special', name: 'Buz Mızrakları', desc: 'Özel saldırın çevreye 8 buz mızrağı saçar.',
    lvl3: 'Ardından 8 mızrak daha saçılır.', nums: [{ k: 'Mızrak', v: (m) => r0(15 * m) }, { k: 'Sayı', v: (_, l) => (L3(l) ? '16' : '8') }],
    hooks: {
      onSpecial(w, i, c) {
        iceSpears(w, c.x, c.y, 8, 15 * i.m, 1);
        if (L3(i.level)) w.later(0.22, 1, () => { const o = c.far ? c : w.player; iceSpears(w, o.x, o.y, 8, 15 * i.m, 1, Math.PI / 8); });
      },
    },
  },
  {
    id: 'a_dash', god: 'ayaz', slot: 'dash', name: 'Ayaz Basması', desc: 'Atıldığın yere vardığında 3 üşümelik bir soğuk patlar.',
    lvl3: 'Kalktığın yerde de bir soğuk patlar.', nums: [{ k: 'Patlama', v: (m) => r0(16 * m) }, { k: 'Üşüme', v: () => '3' }],
    hooks: {
      onDashStart(w, i, c) { if (L3(i.level)) burst(w, c.x0, c.y0, 96, 16 * i.m, 1, 'ice', 'ice', null, (e) => applyChill(w, e, 3, 1)); },
      onDashEnd(w, i, c) { burst(w, c.x, c.y, 96, 16 * i.m, 1, 'ice', 'ice', null, (e) => applyChill(w, e, 3, 1)); },
    },
  },
  {
    id: 'a_ult', god: 'ayaz', slot: 'ult', name: 'Uzun Kış', desc: 'Görünen herkes donar, 2 saniye sonra buz büyük hasarla kırılır.', prep: 'gauge',
    lvl3: 'Buz iki kez kırılır.', nums: [{ k: 'Kırılma', v: (m) => r0(90 * m) }, { k: 'Kırılma sayısı', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onUlt(w, i) {
        const p = w.player;
        w.emit('nova', p.x, p.y, { v: 420, s: 'ayaz' });
        const list = inView(w).map((e) => ({ e, id: e.id }));
        for (const o of list) freeze(w, o.e, 2.4);
        const crack = () => { for (const o of list) if (o.e.alive && o.e.id === o.id) { w.emit('shatter', o.e.x, o.e.y, { v: o.e.r }); w.hit(o.e, 90 * i.m, { depth: 1, src: 'ult', heavy: true, knock: 120 }); } };
        w.later(2, 1, crack);
        if (L3(i.level)) w.later(2.3, 1, crack);
      },
    },
  },
  {
    id: 'a_p1', god: 'ayaz', slot: 'passive', name: 'Kırılgan', desc: 'Donmuşken ölen düşman parçalanıp çevresine hasar saçar.', needs: 'chill', prep: 'freeze',
    lvl3: 'Parçalar iki kez saçılır.', nums: [{ k: 'Parçalanma', v: (m) => r0(25 * m) }, { k: 'Saçılma', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onKill(w, i, c) {
        if (c.e.frozen <= 0) return;
        const { x, y } = c.e, d = c.depth + 1;
        const boom = () => { w.emit('shatter', x, y, { v: 30 }); burst(w, x, y, 112, 25 * i.m, d, 'ice', 'ice', null, (e) => applyChill(w, e, 1, d)); };
        w.fx(d, boom);
        if (L3(i.level)) w.later(0.22, d, boom);
      },
    },
  },
  {
    id: 'a_p2', god: 'ayaz', slot: 'passive', name: 'Uyuşan Eller', desc: 'Üşüyen düşmanlar daha yavaş saldırır.', needs: 'chill', prep: 'chill',
    lvl3: 'Üşüyenler yarı hızda yürür.', nums: [{ k: 'Saldırı yavaşlığı', v: (m) => pct(Math.min(0.6, 0.3 * m)) }],
    mods: (i) => ({ chillAtk: Math.min(0.6, 0.3 * i.m), chillMove: L3(i.level) ? 0.5 : 0 }),
  },
  {
    id: 'a_p3', god: 'ayaz', slot: 'passive', name: 'İnce Buz', desc: 'Donma eşiği 5’ten 3 üşümeye iner, donma uzar.', needs: 'chill', prep: 'chill',
    lvl3: 'Aynı düşman iki kat çabuk yeniden donabilir.', nums: [{ k: 'Donma eşiği', v: () => '3' }, { k: 'Donma süresi', v: (m) => '+' + pct(0.15 * m) }],
    mods: (i) => ({ freezeNeed: -2, freezeDur: 0.15 * i.m, freezeImm: L3(i.level) ? -1.5 : 0 }),
  },
  // ───────── Yel Ana
  {
    id: 'y_attack', god: 'yel', slot: 'attack', name: 'Kesen Yel', desc: 'Kombonun son vuruşu ileri uçan bir rüzgâr kesiği atar.',
    lvl3: 'Çapraz iki rüzgâr kesiği atar.', nums: [{ k: 'Kesik hasarı', v: (m) => r0(24 * m) }, { k: 'Kesik', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onSwing(w, i, c) {
        if (!c.finisher) return;
        if (L3(i.level)) { windSlash(w, c.x, c.y, c.ang - 0.16, 24 * i.m, 1, 40); windSlash(w, c.x, c.y, c.ang + 0.16, 24 * i.m, 1, 40); }
        else windSlash(w, c.x, c.y, c.ang, 24 * i.m, 1, 40);
      },
    },
  },
  {
    id: 'y_special', god: 'yel', slot: 'special', name: 'Girdap', desc: 'Özel saldırın vurmadan önce düşmanları içine çeker.',
    lvl3: 'Vuruştan sonra bir kez daha çeker.', nums: [{ k: 'Çekiş hasarı', v: (m) => r0(12 * m) }, { k: 'Çekiş', v: (_, l) => (L3(l) ? '2' : '1') }],
    hooks: {
      onSpecialPre(w, i, c) { pull(w, c.x, c.y, 230, 12 * i.m, 1); },
      onSpecial(w, i, c) { if (L3(i.level)) w.later(0.3, 1, () => { const o = c.far ? c : w.player; pull(w, o.x, o.y, 230, 12 * i.m, 1); }); },
    },
  },
  {
    id: 'y_dash', god: 'yel', slot: 'dash', name: 'Rüzgâr Kanadı', desc: 'Bir atılma hakkı daha; içinden geçtiğin düşmanı kesersin.',
    lvl3: 'Her geçiş iki kez keser.', nums: [{ k: 'Geçiş hasarı', v: (m) => r0(18 * m) }, { k: 'Atılma hakkı', v: () => '+1' }],
    mods: () => ({ dashCharges: 1 }),
    hooks: {
      onDashPass(w, i, e) {
        const cut = () => { w.emit('bolt', e.x - 22, e.y - 16, { x2: e.x + 22, y2: e.y + 16, s: 'yel' }); w.hit(e, 18 * i.m, { depth: 1, src: 'dash', dir: w.player.dashAng, knock: 60 }); };
        w.fx(1, cut);
        if (L3(i.level)) w.later(0.12, 1, cut);
      },
    },
  },
  {
    id: 'y_ult', god: 'yel', slot: 'ult', name: 'Duran Dünya', desc: 'Dünya %70 yavaşlar, sen yavaşlamazsın.', prep: 'gauge',
    lvl3: 'Bu sırada her savuruşun rüzgâr kesiği de atar.', nums: [{ k: 'Süre', v: (m) => r1(4 * Math.min(1.75, Math.sqrt(m))) + ' sn' }],
    hooks: {
      onUlt(w, i) { w.player.slowWorldT = 4 * Math.min(1.75, Math.sqrt(i.m)); w.emit('nova', w.player.x, w.player.y, { v: 420, s: 'yel' }); },
      onSwing(w, i, c) { if (L3(i.level) && w.player.slowWorldT > 0) windSlash(w, c.x, c.y, c.ang, 16 * i.m, 1); },
    },
  },
  {
    id: 'y_p1', god: 'yel', slot: 'passive', name: 'Kuyruk Rüzgârı', desc: 'Atıldıktan sonra kısa süre çok daha hızlı vurursun.',
    lvl3: 'Etki iki kat uzun sürer.', nums: [{ k: 'Saldırı hızı', v: (m) => '+' + pct(0.35 * m) }, { k: 'Süre', v: (_, l) => (L3(l) ? '3 sn' : '1,5 sn') }],
    hooks: { onDashEnd(w, i) { w.player.atkBuffT = L3(i.level) ? 3 : 1.5; w.player.atkBuff = 0.35 * i.m; } },
  },
  {
    id: 'y_p2', god: 'yel', slot: 'passive', name: 'Kıl Payı', desc: 'Kusursuz kaçış atılma haklarını doldurur ve çevreni savurur.',
    lvl3: 'Savuran rüzgâr iki kez patlar.', nums: [{ k: 'Savurma', v: (m) => r0(22 * m) }],
    hooks: {
      onPerfect(w, i) {
        w.player.dashCharges = w.stats.dashCharges;
        const boom = () => burst(w, w.player.x, w.player.y, 130, 22 * i.m, 1, 'wind', 'wind', { depth: 1, src: 'wind', knock: 380 });
        w.fx(1, boom);
        if (L3(i.level)) w.later(0.25, 1, boom);
      },
    },
  },
  {
    id: 'y_p3', god: 'yel', slot: 'passive', name: 'Esinti', desc: 'Saldırı hızın artar, hareket izin ardında keskin rüzgâr bırakır.',
    lvl3: 'Ardında çift kesik kalır.', nums: [{ k: 'Saldırı hızı', v: (m) => '+' + pct(0.2 * m) }, { k: 'İz kesiği', v: (m) => r0(9 * m) }],
    mods: (i) => ({ atkSpeed: 0.2 * i.m }),
    hooks: {
      onTick(w, i) {
        const p = w.player;
        if (p.walked - i.t < 0) i.t = p.walked;
        if (p.walked - i.t < 70) return;
        i.t = p.walked;
        zone(w, 'cut', p.x, p.y, 34, 1.3, 9 * i.m, 0.4, 1);
        if (L3(i.level)) zone(w, 'cut', p.x - sin(p.face) * 36, p.y + cos(p.face) * 36, 34, 1.3, 9 * i.m, 0.4, 1);
      },
    },
  },
  // ───────── Umay
  {
    id: 'm_attack', god: 'umay', slot: 'attack', name: 'Kuş Çağıran', desc: 'Her 8. isabette yanına bir ruh kuşu doğar.',
    lvl3: 'Her seferinde iki kuş doğar.', nums: [{ k: 'Kuş dalışı', v: (m) => r0(10 * m) }, { k: 'Doğan', v: (_, l) => (L3(l) ? '2' : '1') }],
    mods: (i) => ({ birdDmg: i.m - 1 }),
    hooks: { onHit(w, i, c) { if (!isAtk(c) || ++i.n < 8) return; i.n = 0; w.addBird('kus'); if (L3(i.level)) w.addBird('kus'); } },
  },
  {
    id: 'm_special', god: 'umay', slot: 'special', name: 'Kanat Altı', desc: 'Özel saldırın sana birkaç saniyelik kalkan verir.',
    lvl3: 'Kalkan biterken ışıkla patlar.', nums: [{ k: 'Kalkan', v: (m) => r0(15 * m) + ' can' }, { k: 'Işık patlaması', v: (m, l) => (L3(l) ? r0(35 * m) : '—') }],
    hooks: {
      onSpecial(w, i) { const p = w.player; p.shield = Math.max(p.shield, 15 * i.m); p.shieldT = 5; w.emit('shieldGain', p.x, p.y, { v: p.shield }); },
      onShieldEnd(w, i) { if (L3(i.level)) w.fx(1, () => burst(w, w.player.x, w.player.y, 140, 35 * i.m, 1, 'bird', 'light')); },
    },
  },
  {
    id: 'm_dash', god: 'umay', slot: 'dash', name: 'Tüy Dökümü', desc: 'Atılınca ardında hedef arayan 3 tüy bırakırsın.',
    lvl3: 'Tüyler altıya çıkar.', nums: [{ k: 'Tüy', v: (m) => r0(13 * m) }, { k: 'Sayı', v: (_, l) => (L3(l) ? '6' : '3') }],
    hooks: { onDashEnd(w, i, c) { feathers(w, c.x, c.y, L3(i.level) ? 6 : 3, 13 * i.m, 1, c.ang); } },
  },
  {
    id: 'm_ult', god: 'umay', slot: 'ult', name: 'Büyük Sürü', desc: 'Canın yenilenir, 12 kuşluk bir sürü salarsın.', prep: 'gauge',
    lvl3: 'Sürü iki katına çıkar.', nums: [{ k: 'İyileşme', v: () => '25 can' }, { k: 'Kuş', v: (_, l) => (L3(l) ? '24' : '12') }, { k: 'Sürü gücü', v: (m) => '×' + r1(m) }],
    hooks: {
      onUlt(w, i) {
        w.heal(25);
        w.emit('nova', w.player.x, w.player.y, { v: 260, s: 'umay' });
        const n = L3(i.level) ? 24 : 12;
        for (let k = 0; k < n; k++) w.addBird('kus', 9, i.m, k / n);
      },
    },
  },
  {
    id: 'm_p1', god: 'umay', slot: 'passive', name: 'Geniş Yuva', desc: 'Kuş sınırın 8’e çıkar, her odaya iki kuşla girersin.', prep: 'birds',
    lvl3: 'Odaya dört kuşla girersin, sınır 12 olur.', nums: [{ k: 'Kuş sınırı', v: (_, l) => (L3(l) ? '12' : '8') }, { k: 'Kuş gücü', v: (m) => '+' + pct(0.1 * m) }],
    mods: (i) => ({ birdCap: L3(i.level) ? 8 : 4, birdDmg: 0.1 * i.m }),
    hooks: { onRoom(w, i) { for (let k = 0; k < (L3(i.level) ? 4 : 2); k++) w.addBird('kus'); } },
  },
  {
    id: 'm_p2', god: 'umay', slot: 'passive', name: 'Can Suyu', desc: 'Her 12. öldürüşün canını yeniler ve çevrene ışık saçar.', prep: 'count',
    lvl3: 'Her 6 öldürüşte bir çalışır.', nums: [{ k: 'İyileşme', v: (m) => r0(4 * m) + ' can' }, { k: 'Öldürme', v: (_, l) => (L3(l) ? '6' : '12') }],
    hooks: {
      onAnyKill(w, i, c) {
        if (++i.n < (L3(i.level) ? 6 : 12)) return;
        i.n = 0; w.heal(4 * i.m);
        w.fx(c.depth + 1, () => burst(w, w.player.x, w.player.y, 120, 18 * i.m, c.depth + 1, 'bird', 'light'));
      },
    },
  },
  {
    id: 'm_p3', god: 'umay', slot: 'passive', name: 'Tam Kanat', desc: 'Canın tamken kuşların iki kat hasar verir.', needs: 'bird', prep: 'birds',
    lvl3: 'Can şartı %60’a iner.', nums: [{ k: 'Kuş hasarı', v: (m) => '×' + r1(1 + m) }, { k: 'Can şartı', v: (_, l) => (L3(l) ? '%60' : '%100') }],
    hooks: { dmgBonus: (w, i, _e, src) => (src === 'bird' && w.player.hp >= w.player.maxHp * (L3(i.level) ? 0.6 : 0.995) ? i.m : 0) },
  },
];
export const BOON_BY_ID: Record<string, BoonDef> = Object.fromEntries(BOONS.map((b) => [b.id, b]));

/** Suret: tanrının öz etkisi, doğrudan her isabette iki kez uygulanır. */
export function godCore(w: World, god: BoonDef['god'], c: HitCtx): void {
  const p = w.player;
  switch (god) {
    case 'ulgen': w.fx(1, () => { const s = [c.e.id]; chain(w, c.e, c.dmg * 0.4, 2 + w.stats.chain, 1, s); shockHit(w, c.e, 8, 1); }); break;
    case 'od': applyBurn(w, c.e, 1, 1, 1.4); break;
    case 'ayaz': applyChill(w, c.e, 1, 1); w.fx(1, () => w.hit(c.e, 6, { depth: 1, src: 'ice', quiet: true })); break;
    case 'yel': w.fx(1, () => windSlash(w, p.x, p.y, atan2(c.e.y - p.y, c.e.x - p.x) + w.crng.range(-0.2, 0.2), 12, 1, 28)); break;
    case 'umay': w.fx(1, () => feathers(w, p.x, p.y, 1, 12, 1, p.face + w.crng.range(-1, 1))); break;
  }
}
