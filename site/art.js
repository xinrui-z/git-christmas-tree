// All the pixel art: a few flat colours and one-pixel ink outlines.
import { half, base, edge, cord, rng } from './tree.js';

const INK = '#1b1b1f', PAPER = '#ffffff', RED = '#d8352c', DEEP = '#a92420', SNOW = '#cfe0e6', GOLD = '#f6bf3b';
const GREEN = ['#3fa468', '#23804f', '#17643f', '#0f4a31'];
const HAT = `
.......KKKK.....
.....KKCCCCK....
....KCLCCCCCK...
...KCLCCCCCCCK..
...KCLCCCCCDCK..
..KCLCCCCCCDDCK.
..KCCCCCCCCDKCK.
..KCCCCCCCDDKWWK
.KKKKKKKKKKKKWWK
KWWWWWWWWWWWWKK.
KWWWWWWWWWWWWK..
.KKKKKKKKKKKK...`.trim().split('\n'); // K ink  W white  C red  L light  D dark
const FONT = {
  X: '10001100010101000100010101000110001', I: '01110001000010000100001000010001110', N: '10001110011100110101100111001110001',
  R: '11110100011000111110101001001010001', U: '10001100011000110001100011000101110',
};

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function sheet(x0, y0, w, h) {
  const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  return { c, g, px: (x, y, color, pw = 1, ph = 1) => { g.fillStyle = color; g.fillRect(x - x0, y - y0, pw, ph); }, done: () => ({ url: c.toDataURL(), x: x0, y: y0, w, h }) };
}
/** Adds a one-pixel edge around whatever has been drawn. */
function outline({ c, g }, color) {
  const { width: w, height: h } = c, a = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3];
  g.fillStyle = color;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
}
export function paintTree({ layers, ground }) {
  const wide = half(layers - 1) + 6, s = sheet(-wide, -16, wide * 2 + 1, ground + 24), { px } = s;
  const trunk = 5 + Math.floor(layers / 4);
  px(-trunk, ground - 30, '#8a5638', trunk * 2 + 1, 30); px(1, ground - 30, '#6b3f2a', trunk, 30);
  for (let i = layers - 1; i >= 0; i--) {
    const W = half(i), r = rng(i * 77 + 3), top = i ? base(i) - 50 : -11, neck = i ? 0.3 : 0;
    const upper = (x) => { const a = Math.abs(x) / W; return Math.round(a <= neck ? top : top + (base(i) - 7 - top) * ((a - neck) / (1 - neck))); };
    const lower = (x) => Math.round(edge(i, x)) - Math.abs(((Math.abs(x) + i * 5) % 10) - 5) + 1;
    // The layer above throws a shadow on this one.
    if (i < layers - 1) for (let x = -W + 6; x <= W - 6; x++) px(x, lower(x), GREEN[3], 1, 4);
    let snow = 0;
    for (let x = -W; x <= W; x++) {
      const a = upper(x), b = lower(x);
      if (b < a) continue;
      px(x, a, x > W * 0.42 - (i % 2) * 3 ? GREEN[2] : GREEN[1], 1, b - a + 1); px(x, b, GREEN[3]);
      if (snow-- <= 0) snow = 3 + Math.floor(r() * 5);
      if (Math.abs(x) / W > (i ? 0.45 : 0)) { const d = Math.min(3 + (snow % 3 ? 2 : 0), b - a); px(x, a, PAPER, 1, d); px(x, a + d - 1, SNOW); }
    }
    // A few needles, lit from the left.
    for (let k = 0; k < W / 4; k++) {
      const x = Math.round((r() * 2 - 1) * W * 0.72), a = upper(x) + 8, b = lower(x) - 5;
      if (b <= a) continue;
      const y = Math.round(a + r() * (b - a)), c = x < W * 0.3 ? GREEN[0] : GREEN[3], d = x < 0 ? -1 : 1;
      px(x, y, c, 2); px(x + 2 * d, y + 1, c, 2);
    }
  }
  // The cord of the fairy lights. Gifts hang from it.
  for (let i = 0; i < layers; i++) for (let x = -half(i); x <= half(i); x++) if (onCord(i, x)) px(x, cord(i, x), GREEN[3]);
  const ink = { K: INK, W: PAPER, C: RED, L: '#ee8078', D: DEEP };
  HAT.forEach((row, y) => [...row].forEach((p, x) => { if (p !== '.') px(x - 7, y - 15, ink[p]); }));
  outline(s, INK);
  return s.done();
}

// The cord shows only where a layer is in the open: under the one above, and short of its own snow.
const onCord = (i, x) => { const a = Math.abs(x) / half(i); return i ? a < 0.62 && cord(i, x) > edge(i - 1, x) + 3 : a < 0.42; };
/** Two frames of the fairy lights, so they can take turns. */
export function paintLights({ layers, ground }) {
  const wide = half(layers - 1), colors = [[GOLD, '#fff3c4'], ['#e8483f', '#ffb3ab'], ['#7cc7ee', '#e4f6ff'], ['#f39ab2', '#ffe3ea']];
  return [0, 1].map((frame) => {
    const s = sheet(-wide, 0, wide * 2 + 1, ground);
    for (let i = 0; i < layers; i++) for (let x = -wide, n = i; x <= wide; x++) {
      if ((x + 1000) % 10 !== (i % 2) * 5 || !onCord(i, x)) continue;
      const [main, lit] = colors[++n % 4], on = n % 2 === frame, y = cord(i, x) + 1;
      s.px(x, y, INK); s.px(x - 1, y + 1, on ? main : '#0f4a31', 3, 2); s.px(x, y + 3, on ? main : '#0f4a31'); if (on) s.px(x - 1, y + 1, lit);
    }
    return s.done();
  });
}

/** Snow on the ground, `w` pixels either side. */
export function paintGround(w) {
  const s = sheet(-w, -4, w * 2 + 1, 12), r = rng(5);
  for (let x = -w; x <= w; x++) {
    const a = Math.abs(x) / w, top = Math.round(-2 + a * a * 3 + ((x >> 3) & 1)), deep = Math.round(5 - a * a * 5);
    if (deep <= 0) continue;
    s.px(x, top, '#e6f0f4', 1, deep + 1); s.px(x, top, '#bcd0d9'); if (r() < 0.3) s.px(x, top + 1 + Math.floor(r() * deep), '#c9dae2');
  }
  return s.done();
}

/** The present, with a name on it and its feet at (0, 0): the box, and the lid that comes off it. */
export function paintGift(name) {
  const w = Math.max(24, name.length * 6 + 9), l = -Math.floor(w / 2), box = sheet(l - 2, -36, w + 4, 38), lid = sheet(l - 2, -36, w + 4, 38);
  let { px } = box;
  px(l, -21, INK, w, 22); px(l + 1, -21, RED, w - 2, 21); px(l + 1, -20, '#ee6a60', 1, 18); px(l + w - 4, -21, DEEP, 3, 21); px(l + 1, -2, DEEP, w - 2, 2);
  px(l, -24, INK, w, 6); px(l + 1, -23, '#6e1614', w - 2, 4); px(l + 1, -20, '#8f201c', w - 2);
  [...name].forEach((ch, n) => [...FONT[ch]].forEach((b, i) => { if (b === '1') px(l + 5 + n * 6 + (i % 5), -12 + Math.floor(i / 5), PAPER); }));
  ({ px } = lid);
  px(l - 2, -26, INK, w + 4, 8); px(l - 1, -25, RED, w + 2, 6); px(l - 1, -25, '#ee6a60', w + 2); px(l - 1, -20, DEEP, w + 2); px(-3, -25, GOLD, 6, 6); px(2, -25, '#c98a1e', 1, 6);
  ['..KKK....KKK..', '.KGGGK..KGGGK.', 'KGGKGGKKGGKGGK', 'KGKKKGGGGKKKGK', 'KGGGGGGGGGGGGK', '.KKKKGGGGKKKK.'].forEach((row, y) => [...row].forEach((p, x) => p !== '.' && px(x - 7, y - 32, p === 'K' ? INK : GOLD)));
  return { box: box.done(), lid: lid.done(), half: Math.ceil(w / 2) };
}

/** Two frames, so he can wave. Feet at (0, 0). */
export function paintSanta() {
  return [0, 1].map((up) => {
    const s = sheet(-18, -50, 44, 52), { px } = s, skin = '#f5c9a4';
    // Boots, legs, coat
    px(-9, -3, INK, 8, 3); px(2, -3, INK, 8, 3); px(-7, -8, DEEP, 6, 5); px(2, -8, DEEP, 6, 5); px(-7, -5, INK, 6, 2); px(2, -5, INK, 6, 2);
    [7, 9, 10, 10, 11, 11, 11, 12, 12, 12, 12, 12, 11, 11].forEach((w, k) => { px(-w, -24 + k, RED, w * 2 + 1); px(w - 2, -24 + k, DEEP, 3); });
    px(-11, -10, PAPER, 23, 3); px(-11, -8, SNOW, 23, 1);
    px(-12, -15, INK, 25, 3); px(-3, -16, GOLD, 7, 5); px(-1, -15, INK, 3, 3);
    // Arms
    px(-15, -21, RED, 4, 8); px(-11, -21, DEEP, 1, 8); px(-16, -13, PAPER, 6, 2); px(-15, -11, INK, 4, 3);
    if (up) { px(11, -23, RED, 6, 4); px(14, -29, RED, 4, 7); px(13, -32, PAPER, 6, 2); px(14, -36, INK, 4, 4); }
    else { px(11, -23, RED, 7, 4); px(17, -27, RED, 4, 6); px(17, -30, PAPER, 6, 2); px(19, -34, INK, 4, 4); }
    // Face and beard
    px(-7, -35, skin, 15, 8);
    [9, 9, 9, 8, 8, 7, 6, 4, 2].forEach((w, k) => { px(-w, -30 + k, PAPER, w * 2 + 1); px(w - 1, -30 + k, SNOW, 2); });
    px(-5, -31, skin, 11, 2); px(-4, -33, INK, 1, 2); px(4, -33, INK, 1, 2); px(-1, -31, '#e58e74', 3, 2);
    px(-6, -31, '#f0a68c', 2); px(5, -31, '#f0a68c', 2); px(-2, -27, INK); px(2, -27, INK); px(-1, -26, INK, 3);
    // Hat
    [[-7, 15], [-7, 15], [-6, 14], [-5, 13], [-4, 12], [-2, 11], [1, 8]].forEach(([x, w], k) => { px(x, -39 - k, RED, w); px(x + w - 3, -39 - k, DEEP, 3); });
    px(8, -42, DEEP, 4, 6); px(9, -37, PAPER, 4, 4); px(-9, -38, PAPER, 19, 3); px(-9, -36, SNOW, 19, 1);
    outline(s, INK);
    return s.done();
  });
}

// Title lettering. The first number is the row where the letter starts, counted from the top of the capitals.
const LETTERS = {
  M: [0, '##......##', '###....###', '####..####', '##.####.##', '##..##..##', '##......##', '##......##', '##......##', '##......##', '##......##'],
  C: [0, '.######.', '##....##', '##......', '##......', '##......', '##......', '##......', '##......', '##....##', '.######.'],
  h: [0, '##.....', '##.....', '##.....', '######.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##'],
  i: [0, '##', '##', '..', '##', '##', '##', '##', '##', '##', '##'],
  t: [1, '##...', '##...', '#####', '##...', '##...', '##...', '##...', '##...', '.####'],
  e: [3, '.#####.', '##...##', '##...##', '#######', '##.....', '##.....', '.######'],
  r: [3, '##.###', '#####.', '##....', '##....', '##....', '##....', '##....'],
  y: [3, '##...##', '##...##', '##...##', '##...##', '##...##', '.######', '.....##', '######.'],
  s: [3, '.######', '##.....', '##.....', '.#####.', '.....##', '.....##', '######.'],
  m: [3, '#########.', '##..##..##', '##..##..##', '##..##..##', '##..##..##', '##..##..##', '##..##..##'],
  a: [3, '.######', '##...##', '##...##', '##...##', '##...##', '##...##', '.######'],
  ' ': [0, '...'],
};
export function lettering(text) {
  const w = [...text].reduce((n, ch) => n + LETTERS[ch][1].length + 1, -1), c = canvas(w, 11), g = c.getContext('2d');
  let x = 0;
  for (const ch of text) {
    const [at, ...rows] = LETTERS[ch];
    rows.forEach((row, k) => [...row].forEach((b, dx) => {
      if (b !== '#') return;
      g.fillStyle = k && rows[k + 1]?.[dx] !== '#' ? DEEP : RED; g.fillRect(x + dx, at + k, 1, 1); // the underside is in shadow
    }));
    x += rows[0].length + 1;
  }
  return c;
}
