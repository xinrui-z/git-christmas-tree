// The tree's shape and its hanging spots, in art pixels.
const GAP = 35, STEP = 29; // a gift is 28 × 32, so neighbours never touch
export const half = (i) => 24 + i * 16;
export const base = (i) => i * GAP + 36;
export const edge = (i, x) => base(i) - 5 * (x / half(i)) ** 2;
export const cord = (i, x) => Math.round(edge(i, x)) - 25; // the string of lights that gifts hang from
export function rng(seed) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }

/** Spots in the order they fill up. New layers are added at the bottom, so earlier spots never move. */
export function treeFor(count) {
  const spots = [];
  let layers = 0;
  const grow = (n) => {
    const fresh = [], rand = rng(layers + 11);
    for (; n > 0; n--, layers++) {
      const row = Math.max(1, Math.floor((half(layers) * 1.72) / STEP));
      for (let k = 0; k < row; k++) { const x = Math.round((k - (row - 1) / 2) * STEP); fresh.push({ x, y: cord(layers, x) }); }
    }
    for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
    spots.push(...fresh);
  };
  grow(6);
  while (spots.length < count + 1) grow(1);
  return { spots, layers, ground: base(layers - 1) + 30 };
}
