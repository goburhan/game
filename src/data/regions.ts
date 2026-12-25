import type { EnemyKind } from '../sim/types';

export interface LayoutDef { poly: [number, number][]; pillars: [number, number, number][]; pits: [number, number, number][]; vents: [number, number, number][] }
export interface RegionDef {
  id: string; name: string; sub: string; boss: EnemyKind; pal: [string, string, string]; tempo: number;
  /** oda sırasına göre düşman havuzu; ilk yazılan o odada tanıtılır */
  rooms: EnemyKind[][]; layouts: LayoutDef[]; bossLayout: LayoutDef;
}
// Köşe koordinatları arena merkezine göredir.
const rect = (w: number, h: number, c: number): [number, number][] => [
  [-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c],
];
const hex = (w: number, h: number): [number, number][] => [[-w * 0.3, -h / 2], [w * 0.3, -h / 2], [w / 2, -h * 0.12], [w / 2, h * 0.16], [w * 0.28, h / 2], [-w * 0.28, h / 2], [-w / 2, h * 0.16], [-w / 2, -h * 0.12]];

export const REGIONS: RegionDef[] = [
  {
    id: 'tamag', name: 'Tamag', sub: 'Yanan kökler', boss: 'tepegoz', pal: ['#0a0506', '#2c0d0f', '#ff5a2c'], tempo: 116,
    rooms: [['kormos', 'cor'], ['kozcu', 'kormos', 'cor'], ['hortlak', 'kuzgun', 'kormos', 'cor'], ['boynuzlu', 'kormos', 'kuzgun', 'cor', 'hortlak'], ['kormos', 'kozcu', 'boynuzlu', 'kuzgun', 'cor', 'hortlak']],
    layouts: [
      { poly: rect(820, 960, 130), pillars: [], pits: [], vents: [] },
      { poly: rect(900, 1080, 170), pillars: [[-210, -190, 36], [210, 170, 36]], pits: [[190, -200, 58]], vents: [] },
      { poly: hex(940, 1080), pillars: [[0, -40, 44]], pits: [[-250, 70, 54], [250, 70, 54]], vents: [[0, 240, 62]] },
      { poly: rect(880, 1120, 220), pillars: [[-190, -230, 34], [190, -230, 34], [-190, 210, 34], [190, 210, 34]], pits: [], vents: [[0, -40, 74]] },
      { poly: hex(900, 1140), pillars: [[-230, 0, 38], [230, -60, 38]], pits: [[0, 140, 62]], vents: [[-150, -270, 56], [160, 300, 56]] },
    ],
    bossLayout: { poly: rect(900, 980, 240), pillars: [], pits: [], vents: [] },
  },
  {
    id: 'bozkir', name: 'Bozkır', sub: 'Gövdedeki gece otlağı', boss: 'yelbegen', pal: ['#040a0c', '#10282b', '#c8ac62'], tempo: 126,
    rooms: [['balbal', 'kormos', 'kuzgun', 'cor'], ['davulcu', 'kormos', 'balbal', 'hortlak', 'cor'], ['albasti', 'kozcu', 'kuzgun', 'kormos', 'cor'], ['balbal', 'albasti', 'davulcu', 'boynuzlu', 'hortlak', 'cor'], ['albasti', 'balbal', 'davulcu', 'kuzgun', 'boynuzlu', 'hortlak', 'cor']],
    layouts: [
      { poly: rect(960, 1040, 280), pillars: [[0, -170, 34]], pits: [], vents: [] },
      { poly: rect(900, 1120, 150), pillars: [[-240, -120, 32], [-80, -240, 32], [80, 240, 32], [240, 120, 32]], pits: [], vents: [] },
      { poly: hex(960, 1100), pillars: [[-170, 170, 34], [170, 170, 34]], pits: [[0, -110, 74]], vents: [] },
      { poly: rect(920, 1060, 210), pillars: [[-270, 0, 34], [270, 0, 34]], pits: [[0, 220, 52], [0, -230, 52]], vents: [[0, 0, 66]] },
      { poly: hex(980, 1060), pillars: [[0, 40, 48]], pits: [], vents: [[-230, -60, 58], [230, -60, 58], [0, 310, 58]] },
    ],
    bossLayout: { poly: rect(980, 1000, 260), pillars: [], pits: [], vents: [] },
  },
  {
    id: 'gok', name: 'Gök', sub: 'Altın dallar', boss: 'erlik', pal: ['#090714', '#241d49', '#e8c88a'], tempo: 136,
    rooms: [['yarik', 'kuzgun', 'kormos', 'albasti', 'cor'], ['yarik', 'balbal', 'kozcu', 'kuzgun', 'hortlak'], ['boynuzlu', 'davulcu', 'kormos', 'kozcu', 'kuzgun', 'cor'], ['albasti', 'yarik', 'balbal', 'davulcu', 'kuzgun', 'hortlak', 'cor'], ['boynuzlu', 'yarik', 'albasti', 'davulcu', 'kuzgun', 'balbal', 'hortlak', 'cor']],
    layouts: [
      { poly: hex(980, 1120), pillars: [], pits: [[-190, -120, 52], [190, 120, 52]], vents: [] },
      { poly: rect(940, 1080, 300), pillars: [[0, -200, 38], [-200, 130, 38], [200, 130, 38]], pits: [], vents: [] },
      { poly: rect(900, 1140, 160), pillars: [[-230, -230, 34], [230, 230, 34]], pits: [[230, -200, 56], [-230, 200, 56]], vents: [[0, 0, 72]] },
      { poly: hex(960, 1080), pillars: [[-160, -160, 34], [160, -160, 34]], pits: [[0, 120, 78]], vents: [] },
      { poly: rect(960, 1100, 240), pillars: [[-280, 0, 36], [280, 0, 36]], pits: [], vents: [[0, -230, 60], [0, 230, 60]] },
    ],
    bossLayout: { poly: rect(960, 1000, 290), pillars: [], pits: [], vents: [] },
  },
  {
    id: 'duman', name: 'Dumanlı Bağ', sub: 'Göğün üstündeki sisli bahçe', boss: 'kenevir', pal: ['#050a05', '#1b2f14', '#b4e04a'], tempo: 140,
    rooms: [['yarik', 'albasti', 'kormos', 'hortlak', 'cor'], ['boynuzlu', 'albasti', 'balbal', 'kuzgun', 'cor'], ['davulcu', 'kozcu', 'yarik', 'hortlak', 'kormos', 'cor'], ['albasti', 'davulcu', 'boynuzlu', 'balbal', 'kuzgun', 'hortlak', 'cor'], ['kozcu', 'yarik', 'davulcu', 'albasti', 'boynuzlu', 'balbal', 'kuzgun', 'cor']],
    layouts: [
      { poly: hex(960, 1060), pillars: [[0, -150, 40]], pits: [], vents: [] },
      { poly: rect(920, 1080, 230), pillars: [[-200, 60, 36], [200, -100, 36]], pits: [], vents: [[0, 180, 62]] },
      { poly: rect(900, 1120, 180), pillars: [[-220, -220, 34], [220, 200, 34]], pits: [[210, -190, 56]], vents: [[-210, 180, 58]] },
      { poly: hex(940, 1100), pillars: [[-180, -40, 36], [180, -40, 36], [0, 210, 36]], pits: [], vents: [[0, -220, 66]] },
      { poly: rect(960, 1060, 270), pillars: [[0, 0, 46]], pits: [[-240, 150, 54], [240, 150, 54]], vents: [] },
    ],
    bossLayout: { poly: hex(1000, 1020), pillars: [], pits: [], vents: [] },
  },
];
export const SPRING_LAYOUT: LayoutDef = { poly: rect(560, 640, 170), pillars: [], pits: [], vents: [] };
export const PREVIEW_LAYOUT: LayoutDef = { poly: rect(520, 480, 60), pillars: [], pits: [], vents: [] };
/** Son bölgenin sırası ve koşudaki oda sayısı; her bölge beş oda ve bir patrondur. */
export const LAST_REGION = REGIONS.length - 1, ROOMS = REGIONS.length * 6;
/** Erlik’in odası: pazarlıkların bedeli orada ödenir, sonrasında pazarlık yoktur. */
export const ERLIK_ROOM = (REGIONS.findIndex((r) => r.boss === 'erlik') + 1) * 6;
export const VENT_NAMES = ['kök közü', 'hortlak ateşi', 'düşen yıldız', 'tüten bacalık'];
