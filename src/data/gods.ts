import type { GodId } from '../sim/types';

export interface GodDef { name: string; color: string; deep: string; hot: string; title: string; instrument: string; lines: string[]; suret: string }
export const GODS: Record<GodId, GodDef> = {
  ulgen: { name: 'Ülgen', color: '#8fd3ff', deep: '#123a66', hot: '#e8f7ff', title: 'Göğün sahibi', instrument: 'Kopuz', suret: 'Gök Sureti', lines: ['Kıvılcım istedin. Ben ölçü bilmem.', 'Göğü sana ödünç veriyorum. Çizmeden getir.', 'Şimşek seçici değildir. Sen de olma.'] },
  od: { name: 'Od Ana', color: '#ff9a2e', deep: '#5c2408', hot: '#ffe2a0', title: 'Ocağın anası', instrument: 'Boğuk bas', suret: 'Od Sureti', lines: ['Ocak sönmesin yavrum. Dünya biraz yansın.', 'Üşüdüysen söyle. Üşümediysen de al.', 'Ateşle oynanmaz, ateşle dans edilir.'] },
  ayaz: { name: 'Ayaz Ata', color: '#d6f4ff', deep: '#28506b', hot: '#ffffff', title: 'Kışın dedesi', instrument: 'Çanlar', suret: 'Ayaz Sureti', lines: ['Acele etme evlat. Onlar da edemeyecek.', 'Atkını tak. Bu onlar için değil, senin için.', 'Kırılan her şey önce donar.'] },
  yel: { name: 'Yel Ana', color: '#7dffb8', deep: '#0f5138', hot: '#eafff3', title: 'Bozkırın soluğu', instrument: 'Kaval', suret: 'Yel Sureti', lines: ['Dur diyenlere el salla, geç.', 'Rüzgâr hesap vermez, yetişen olursa sorsun.', 'Hafifle. Gerisini ben iterim.'] },
  umay: { name: 'Umay', color: '#ffb3e6', deep: '#5e2350', hot: '#fff0fa', title: 'Kuşların anası', instrument: 'Koro', suret: 'Umay Sureti', lines: ['Kuşlarım seni sevdi. Kötü huyları gagalamak.', 'Yalnız değilsin. Biraz kalabalıksın hatta.', 'Kanadımın altı geniş, sığarsın.'] },
};
export const GOD_IDS: GodId[] = ['ulgen', 'od', 'ayaz', 'yel', 'umay'];
export const RARITY_NAMES = ['Sıradan', 'Nadir', 'Destansı', 'Efsane'] as const;
export const SLOT_NAMES: Record<string, string> = { attack: 'Saldırı', special: 'Özel', dash: 'Atılma', ult: 'Tecelli', passive: 'Pasif' };
