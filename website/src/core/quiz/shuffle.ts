/** Fisher-Yates driven by mulberry32: the same seed gives the same order. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  // seeds are timestamps: fold the high bits in, not only the low 32
  let a = (seed ^ Math.floor(seed / 2 ** 32)) >>> 0;
  const random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
