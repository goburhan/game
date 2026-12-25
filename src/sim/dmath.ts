/*
 * Her tarayıcıda son bitine kadar aynı sonucu veren matematik.
 * Math.sin, Math.exp gibi işlevlerin son basamağı motordan motora değişebilir; birlikte oynarken
 * bütün cihazlar aynı koşuyu hesapladığı için bu fark oyunları ayırırdı. Burada yalnızca
 * + − × ÷ ve karekök kullanılır; bunların sonucu IEEE 754 ile kesindir.
 */
const PIO2_1 = 1.57079632673412561417, PIO2_1T = 6.07710050650619224932e-11, INV = 0.636619772367581343076;
const kSin = (x: number): number => {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
};
const kCos = (x: number): number => {
  const z = x * x;
  return 1 - 0.5 * z + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
};
export function sin(x: number): number {
  const n = Math.floor(x * INV + 0.5), r = x - n * PIO2_1 - n * PIO2_1T;
  switch (n & 3) { case 0: return kSin(r); case 1: return kCos(r); case 2: return -kSin(r); default: return -kCos(r); }
}
export function cos(x: number): number {
  const n = Math.floor(x * INV + 0.5), r = x - n * PIO2_1 - n * PIO2_1T;
  switch (n & 3) { case 0: return kCos(r); case 1: return -kSin(r); case 2: return -kCos(r); default: return kSin(r); }
}
const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
const poly = (x: number): number => { const z = x * x; let s = 0; for (let i = 10; i >= 0; i--) s = AT[i]! + z * s; return x - x * z * s; };
/** t ≥ 0 için arktanjant */
function atan(t: number): number {
  if (t < 0.4375) return poly(t);
  if (t < 0.6875) return 4.63647609000806093515e-1 + poly((2 * t - 1) / (2 + t));
  if (t < 1.1875) return 7.85398163397448278999e-1 + poly((t - 1) / (t + 1));
  if (t < 2.4375) return 9.82793723247329054082e-1 + poly((t - 1.5) / (1 + 1.5 * t));
  return 1.57079632679489655800 + poly(-1 / t);
}
export function atan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x), ay = Math.abs(y), a = ax === 0 ? Math.PI / 2 : atan(ay / ax), q = x < 0 ? Math.PI - a : a;
  return y < 0 ? -q : q;
}
const POW: number[] = []; { let v = 1; for (let i = 0; i < 64; i++) { POW.push(v); v *= 2; } }
export function exp(x: number): number {
  if (x < -40) return 0; if (x > 40) x = 40;
  const k = Math.floor(x * 1.44269504088896338700 + 0.5), hi = x - k * 6.93147180369123816490e-1, lo = k * 1.90821492927058770002e-10, r = hi - lo, z = r * r;
  const c = r - z * (1.66666666666666019037e-1 + z * (-2.77777777770155933842e-3 + z * (6.61375632143793436117e-5 + z * (-1.65339022054652515390e-6 + z * 4.13813679705723846039e-8))));
  const y = 1 - (lo - (r * c) / (2 - c) - hi);
  return k >= 0 ? y * POW[k]! : y / POW[-k]!;
}
export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);
