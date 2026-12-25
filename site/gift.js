// Draws a gift from a seed. The same seed always gives the same gift, so this file is
// deterministic: whole-number drawing, no Math.random, no clock. The merge bot calls it once
// per person and stores the result. If you change how gifts look, raise VERSION: gifts that
// were already given keep the PNG they were stored with.
export const VERSION = 1;
export const WIDTH = 28, HEIGHT = 32; // every PNG is this size, hanging from the middle of its top edge

// ---------- Colours: [light, base, dark] ----------
const INK = '#1b1b1f';
const COLORS = {
  red: ['#f08a80', '#d8352c', '#a92420'], orange: ['#ffb871', '#ee7d2b', '#b9551b'], gold: ['#ffe08a', '#f6bf3b', '#c98a1e'],
  lemon: ['#fff3a8', '#fbdc55', '#d9a92c'], green: ['#6cc48c', '#23804f', '#17643f'], lime: ['#cdec8f', '#8cc152', '#5d8f35'],
  mint: ['#d6f5e6', '#8fdcbb', '#58ad8c'], teal: ['#7fd6d3', '#2b9c9c', '#1c6f73'], sky: ['#d3effb', '#86c9ea', '#5399c4'],
  blue: ['#86aef0', '#3f74cf', '#2a509b'], navy: ['#5d6fae', '#2f3d78', '#1f2954'], purple: ['#bf9ae6', '#8354bd', '#5c3790'],
  lilac: ['#ede0fa', '#c5a8e8', '#957abf'], pink: ['#ffd9e2', '#f39ab2', '#cc6a88'], brown: ['#b98058', '#8a5638', '#633a26'],
  tan: ['#f3d2a4', '#d9a066', '#ad7544'], cream: ['#fffaf0', '#f4e6cb', '#d3bd98'], white: ['#ffffff', '#ffffff', '#cfe0e6'],
  grey: ['#dbe1e6', '#a9b4bd', '#7b8791'], coal: ['#6d7280', '#454954', '#2f323b'], coffee: ['#8d5a3c', '#5a3322', '#432417'],
};
/** name: [main, second, accent, word used in the gift's name] */
const PALETTES = {
  berry: ['red', 'cream', 'green', 'Berry'], pine: ['green', 'cream', 'red', 'Piney'], honey: ['gold', 'cream', 'red', 'Honey'],
  sky: ['sky', 'white', 'red', 'Breezy'], mint: ['mint', 'white', 'red', 'Minty'], rose: ['pink', 'cream', 'purple', 'Rosy'],
  plum: ['purple', 'lilac', 'gold', 'Plum'], cocoa: ['brown', 'cream', 'red', 'Cocoa'], snow: ['white', 'sky', 'red', 'Snowy'],
  ember: ['orange', 'cream', 'green', 'Toasty'], ocean: ['blue', 'sky', 'gold', 'Ocean'], ash: ['grey', 'white', 'red', 'Quiet'],
  lagoon: ['teal', 'mint', 'orange', 'Lagoon'], lilac: ['lilac', 'white', 'purple', 'Dreamy'], biscuit: ['tan', 'cream', 'blue', 'Biscuit'],
  soot: ['coal', 'grey', 'red', 'Sooty'], sprout: ['lime', 'cream', 'orange', 'Fresh'],
};
const RARE = {
  midnight: ['navy', 'gold', 'lilac', 'Midnight'], frost: ['sky', 'white', 'blue', 'Frosted'], candy: ['red', 'white', 'green', 'Peppermint'],
  sherbet: ['pink', 'lemon', 'teal', 'Sherbet'], aurora: ['teal', 'lilac', 'pink', 'Aurora'], velvet: ['purple', 'gold', 'red', 'Velvet'],
};
/** Half the time a common gift comes in a colour you'd expect. */
const NATURAL = {
  duck: ['honey', 'honey', 'snow'], cat: ['ember', 'ash', 'soot', 'snow', 'biscuit'], rabbit: ['snow', 'biscuit', 'rose', 'ash'], penguin: ['soot', 'ocean', 'lagoon'], fox: ['ember'], bear: ['cocoa', 'biscuit', 'snow'],
  owl: ['cocoa', 'biscuit', 'plum'], reindeer: ['cocoa', 'biscuit'], frog: ['sprout', 'pine'], hedgehog: ['cocoa', 'biscuit'], octopus: ['rose', 'plum', 'ember', 'berry'], whale: ['ocean', 'sky'], computer: ['biscuit', 'ash', 'snow'],
  bug: ['berry', 'berry', 'pine', 'ocean'], coffee: ['snow', 'berry', 'pine'], bell: ['honey'], star: ['honey', 'honey', 'snow'], candy: ['berry', 'pine', 'mint'], snowflake: ['sky', 'ocean', 'lagoon'], gingerbread: ['berry', 'pine'],
  bauble: ['berry', 'pine', 'honey', 'ocean'], stocking: ['berry', 'pine'], candle: ['berry', 'snow', 'pine'], mushroom: ['berry', 'cocoa', 'ember'], key: ['honey', 'ash'], rocket: ['snow', 'berry', 'ash'], cactus: ['ember', 'cocoa', 'ocean'],
};
/** Whole-image colour ramps, dark to light. */
const SPECIAL = {
  golden: [['#9a5f12', '#d6962a', '#f6bf3b', '#ffe08a', '#fff8dc'], 'Golden'],
  handheld: [['#23482f', '#3f7340', '#7aa33a', '#a9c94a', '#d4e58a'], 'Retro'],
  hologram: [['#3a46a8', '#4d8fe0', '#68d3ee', '#b7f3f0', '#fdf1ff'], 'Hologram'],
  galaxy: [['#2a1b57', '#4b2f91', '#7b4fc9', '#c18bef', '#ffe9fb'], 'Galaxy'],
};

// ---------- Random numbers from a seed ----------
function random(seed) {
  const s = [0x9e3779b9, 0x243f6a88, 0xb7e15162, 0xdeadbeef];
  for (let i = 0; i < seed.length; i++) for (let k = 0; k < 4; k++) s[k] = Math.imul(s[k] ^ (seed.charCodeAt(i) + k * 131), 0x01000193 + k * 2) ^ (s[(k + 1) % 4] >>> 13);
  const next = () => {
    const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
    s[3] = (s[3] + 1) | 0; s[0] = s[1] ^ (s[1] >>> 9); s[1] = (s[2] + (s[2] << 3)) | 0; s[2] = ((s[2] << 21) | (s[2] >>> 11)) + t | 0;
    return (t >>> 0) / 2 ** 32;
  };
  for (let i = 0; i < 16; i++) next();
  const pick = (list) => list[Math.floor(next() * list.length)];
  return { next, pick, chance: (p) => next() < p };
}

// ---------- A pixel canvas where every part gets its own shading and outline ----------
const SIZE = 64, MID = 32;
class Layer {
  constructor() { this.p = new Array(SIZE * SIZE).fill(null); }
  at(x, y) { return this.p[(y + MID) * SIZE + x + MID]; }
  dot(x, y, c, tone) { if (Math.abs(x) < MID && Math.abs(y) < MID) this.p[(y + MID) * SIZE + x + MID] = c && [c, tone]; return this; }
  box(x, y, w, h, c, cut = 0) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (Math.min(i, w - 1 - i) + Math.min(j, h - 1 - j) >= cut) this.dot(x + i, y + j, c);
    return this;
  }
  oval(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + rx * 0.7) + (y * y) / (ry * ry + ry * 0.7) <= 1) this.dot(cx + x, cy + y, c);
    return this;
  }
  /** Centred rows, each given as the number of pixels either side of the middle. */
  stack(cx, y, rows, c) { rows.forEach((n, j) => { for (let i = -n; i <= n; i++) this.dot(cx + i, y + j, c); }); return this; }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) this.dot(x0 + Math.round(((x1 - x0) * i) / n), y0 + Math.round(((y1 - y0) * i) / n), c);
    return this;
  }
  art(x, y, rows, key) { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (key[ch]) this.dot(x + i, y + j, key[ch]); })); return this; }
}
class Pen {
  constructor(t) { this.t = t; this.out = new Layer(); }
  /** Draws a part, lights it from the top left and puts one pixel of ink around it. */
  part(draw, { paint } = {}) {
    const l = new Layer(); draw(l);
    const cells = []; l.p.forEach((c, i) => c && cells.push([(i % SIZE) - MID, Math.floor(i / SIZE) - MID, c]));
    for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!l.at(x + dx, y + dy)) this.out.dot(x + dx, y + dy, 'ink');
    for (const [x, y, [c, tone]] of cells) {
      const edge = !l.at(x + 1, y) || !l.at(x, y + 1), lit = !l.at(x - 1, y) || !l.at(x, y - 1);
      this.out.dot(x, y, (paint && c === 'A' && paint(x, y)) || c, tone ?? (edge ? 2 : lit ? 0 : 1));
    }
    return this;
  }
  /** Small marks on top, without an outline. */
  mark(draw) { const l = new Layer(); draw(l); l.p.forEach((c, i) => { if (c) this.out.p[i] = [c[0], c[1] ?? 1]; }); return this; }
}

// ---------- Coat patterns, drawn over the main colour ----------
const PATTERN = {
  plain: null, stripes: (x, y) => (y + 40) % 4 === 0 && 'B', bands: (x) => (x + 40) % 4 < 1 && 'B', spots: (x, y) => (x * 3 + y * 5 + 200) % 11 < 1 && 'B',
  split: (x) => x > 1 && 'B', patch: (x, y) => x > 1 && x < 7 && y < 1 && y > -7 && 'B', dip: (x, y) => y > 5 && 'B', twist: (x, y) => (x + y + 80) % 6 < 2 && 'B',
};

// ---------- Things you can get ----------
// Each one draws itself and says where a hat (top), a scarf (neck) and a face can go.
/** Shared body for most animals: head and body, or one round ball. */
function critter(p, { shape: [a, b], pattern }, { back, front, wide = 0 }) {
  const paint = PATTERN[pattern], ball = b === 2, rx = [7, 8, 6][a] + wide + (ball ? 1 : 0), ry = [5, 5, 6][a] + (ball ? 1 : 0);
  back?.(rx, ry, ball);
  if (ball) p.part((l) => l.box(-5, ry + 1, 4, 2, 'A').box(2, ry + 1, 4, 2, 'A'));
  else if (b === 0) {
    p.part((l) => l.oval(0, ry + 5, 6, 3, 'A').box(-6, ry + 5, 13, 3, 'A'), { paint }).mark((l) => l.oval(0, ry + 6, 3, 2, 'B'));
    p.part((l) => l.box(-6, ry + 7, 4, 2, 'A').box(3, ry + 7, 4, 2, 'A'));
  } else {
    p.part((l) => l.box(-4, ry + 7, 3, 3, 'A').box(2, ry + 7, 3, 3, 'A'));
    p.part((l) => l.box(-4, ry, 9, 8, 'A'), { paint }).mark((l) => l.box(-2, ry + 3, 5, 4, 'B'));
    p.part((l) => l.box(-7, ry + 2, 2, 4, 'A').box(6, ry + (a ? 2 : 0), 2, 4, 'A'));
  }
  p.part((l) => l.oval(0, 0, rx, ry, 'A'), { paint });
  front?.(rx, ry);
  return { top: [0, -ry - 1, rx], neck: ball ? null : [0, ry + 1, 5], face: [0, 0, 3] };
}
const KINDS = {
  // Animals
  duck(p, { shape: [a, b, c], pattern }) {
    const paint = PATTERN[pattern];
    p.part((l) => l.stack(-9, 3 - a, [0, 1, 2, 3], 'A'));
    p.part((l) => l.oval(-1, 8, 9, [4, 5, 4][b], 'A'), { paint });
    if (c === 1) p.part((l) => l.box(-5, 13, 3, 1, 'orange').box(0, 13, 3, 1, 'orange'));
    p.part((l) => l.box(7, 0, [4, 5, 3][c], 2, 'orange').box(7, 2, 3, 1, 'orange', 0));
    p.part((l) => l.oval(3, -1, 5, 5, 'A')).mark((l) => l.box(1, 3, 5, 2, 'A'));
    p.part((l) => l.oval(-4, 8, [4, 3, 4][a], 2, 'B'));
    return { noun: 'Duck', top: [3, -7, 5], neck: [3, 4, 4], face: [4, -1, 2], mouth: false };
  },
  cat(p, t) {
    const [, , c] = t.shape;
    const at = critter(p, t, {
      back: (rx, ry, ball) => {
        if (!ball) p.part((l) => (c === 0 ? l.box(8, ry + 1, 2, 7, 'A').box(9, ry, 3, 2, 'A') : c === 1 ? l.box(7, ry + 6, 5, 2, 'A').box(10, ry + 3, 2, 4, 'A') : l.box(-11, ry - 1, 2, 7, 'A').box(-10, ry + 5, 4, 2, 'A')));
        for (const s of [-1, 1]) p.part((l) => l.stack(s * (rx - 2), -ry - 4, [0, 1, 1, 2, 2, 3], 'A')).mark((l) => l.box(s * (rx - 2), -ry - 2, 1, 3, 'pink'));
      },
    });
    p.mark((l) => l.dot(0, 1, 'pink', 2));
    p.mark((l) => { for (const s of [-1, 1]) l.dot(s * 7, 1, 'ink').dot(s * 8, 1, 'ink').dot(s * 7, 3, 'ink'); });
    return { ...at, noun: ['Cat', 'Kitten', 'Tomcat'][c], mouths: ['cat', 'cat', 'tongue'] };
  },
  rabbit(p, t) {
    const c = t.shape[2];
    const at = critter(p, t, {
      back: (rx, ry) => {
        p.part((l) => l.box(-6, -ry - 7, 4, 9, 'A', 1)).mark((l) => l.box(-5, -ry - 5, 2, 5, 'pink'));
        if (c === 0) p.part((l) => l.box(3, -ry - 7, 4, 9, 'A', 1)).mark((l) => l.box(4, -ry - 5, 2, 5, 'pink'));
        if (c === 1) p.part((l) => l.box(3, -ry - 3, 4, 5, 'A').box(4, -ry - 4, 8, 4, 'A', 1)).mark((l) => l.box(7, -ry - 3, 4, 2, 'pink'));
      },
      front: (rx) => { if (c === 2) p.part((l) => l.box(rx - 1, -4, 4, 10, 'A', 1)).mark((l) => l.box(rx, -2, 2, 6, 'pink')); },
    });
    p.mark((l) => l.dot(0, 1, 'pink', 2));
    return { ...at, top: c === 2 ? [2, at.top[1], 5] : null, noun: ['Rabbit', 'Bunny', 'Hare'][c], mouths: ['cat', 'smile', 'teeth'] };
  },
  penguin(p, { shape: [a, b, c] }) {
    const w = [7, 8, 6][a], h = [9, 8, 10][a];
    p.part((l) => l.box(-5, h - 1, 4, 3, 'orange').box(2, h - 1, 4, 3, 'orange'));
    p.part((l) => (b === 1 ? l.box(-w - 3, -4, 4, 3, 'A').box(-w - 4, -6, 2, 3, 'A') : l.box(-w - 2, 0, 3, 7, 'A', 1)));
    p.part((l) => (b === 2 ? l.box(w, -4, 4, 3, 'A').box(w + 3, -6, 2, 3, 'A') : l.box(w, 0, 3, 7, 'A', 1)));
    p.part((l) => l.oval(0, 0, w, h, 'A'));
    p.mark((l) => l.oval(0, 4, w - 2, h - 5, 'white').oval(-3, -2, 2, 3, 'white').oval(3, -2, 2, 3, 'white'));
    p.part((l) => l.box(-1, 0, 3, c === 1 ? 2 : 1, 'orange'));
    return { noun: ['Penguin', 'Penguin Chick', 'Tall Penguin'][a], top: [0, -h - 1, w - 1], neck: [0, 4, w - 1], face: [0, -2, 3], mouth: false };
  },
  fox(p, t) {
    const c = t.shape[2];
    const at = critter(p, t, {
      back: (rx, ry, ball) => {
        if (!ball) p.part((l) => l.oval(c === 1 ? -9 : 9, ry + 3, 3, 4, 'A')).mark((l) => l.oval(c === 1 ? -9 : 9, ry, 2, 1, 'cream'));
        for (const s of [-1, 1]) p.part((l) => l.stack(s * (rx - 2), -ry - 6, [0, 0, 1, 1, 2, 2, 3, 3], 'A')).mark((l) => l.box(s * (rx - 2), -ry - 4, 1, 4, 'ink'));
      },
      front: (rx, ry) => p.mark((l) => { for (const s of [-1, 1]) for (let j = 0; j < 4; j++) for (let i = j; i < rx - 1; i++) if (p.out.at(s * i, j + 1)?.[0] !== 'ink') l.dot(s * i, j + 1, 'cream'); }),
    });
    p.mark((l) => l.box(-1, 1, 3, 2, 'ink'));
    return { ...at, noun: ['Fox', 'Fox Cub', 'Fox'][c], face: [0, -1, 3], mouth: false };
  },
  bear(p, t) {
    const c = t.shape[2];
    const at = critter(p, t, { back: (rx, ry) => { for (const s of [-1, 1]) p.part((l) => l.oval(s * (rx - 1), -ry, c === 2 ? 3 : 2, c === 2 ? 3 : 2, 'A')).mark((l) => l.oval(s * (rx - 1), -ry, 1, 1, 'B')); }, wide: c === 1 ? 1 : 0 });
    p.mark((l) => l.oval(0, 2, 3, 2, 'B').box(-1, 1, 3, 1, 'ink'));
    return { ...at, noun: ['Bear', 'Bear Cub', 'Panda'][c], face: [0, -1, c === 1 ? 4 : 3], mouthAt: 3 };
  },
  owl(p, { shape: [a, b, c], pattern }) {
    const w = [7, 8, 7][a], h = [8, 7, 9][a];
    p.part((l) => l.box(-4, h, 3, 2, 'orange').box(2, h, 3, 2, 'orange'));
    if (b !== 2) for (const s of [-1, 1]) p.part((l) => l.stack(s * (w - 2), -h - (b ? 4 : 2), b ? [0, 0, 1, 1, 2, 2] : [0, 1, 2, 2], 'A'));
    p.part((l) => l.oval(0, 0, w, h, 'A'), { paint: PATTERN[pattern] });
    p.mark((l) => { for (let y = 3; y < h; y += 2) for (let x = -3 + (y % 4 === 3 ? 0 : 1); x <= 3; x += 2) l.dot(x, y, 'B'); });
    for (const s of [-1, 1]) { p.part((l) => l.oval(s * w, c === 1 ? 0 : 3, 1, 4, 'A')); p.part((l) => l.oval(s * 3, -2, 2, 2, 'white', 0)); }
    p.mark((l) => l.box(0, -1, 1, 2, 'orange'));
    return { noun: ['Owl', 'Owlet', 'Barn Owl'][a], top: b === 2 ? [0, -h - 1, w - 1] : null, neck: null, face: [0, -2, 3], mouth: false, eyes: ['dot', 'tall', 'sleepy', 'wink'] };
  },
  reindeer(p, t) {
    const c = t.shape[2];
    const at = critter(p, { ...t, shape: [t.shape[0] === 1 ? 0 : t.shape[0], t.shape[1], c] }, {
      back: (rx, ry) => {
        for (const s of [-1, 1]) {
          p.part((l) => { const x = s * 4; l.box(x, -ry - 5, 1, 6, 'tan'); if (c === 0) l.line(x, -ry - 3, x + s * 3, -ry - 6, 'tan'); if (c === 1) l.line(x, -ry - 2, x + s * 4, -ry - 2, 'tan').box(x + s * 4, -ry - 5, 1, 3, 'tan'); if (c === 2) l.line(x, -ry - 2, x + s * 3, -ry - 4, 'tan').line(x, -ry - 5, x - s * 2, -ry - 6, 'tan'); });
          p.part((l) => l.box(s > 0 ? rx - 1 : -rx - 2, -ry + 1, 4, 2, 'A'));
        }
      },
    });
    p.mark((l) => l.oval(0, 3, 4, 2, 'cream')).part((l) => l.box(-1, 1, 3, 2, 'red'));
    return { ...at, top: null, noun: ['Reindeer', 'Moose', 'Fawn'][c], face: [0, -1, 3], mouthAt: 4 };
  },
  frog(p, t) {
    const c = t.shape[2];
    const at = critter(p, { ...t, shape: [1, t.shape[1], c] }, { back: (rx, ry) => { for (const s of [-1, 1]) p.part((l) => l.oval(s * (c === 1 ? 5 : 4), -ry - (c === 2 ? 2 : 0), 3, 3, 'A')); }, wide: t.shape[0] === 2 ? 1 : 0 });
    for (const s of [-1, 1]) p.mark((l) => l.oval(s * (c === 1 ? 5 : 4), -5 - (c === 2 ? 2 : 0) - (t.shape[1] === 2 ? 1 : 0), 2, 2, 'white', 0));
    p.mark((l) => l.line(-5, 1, -3, 3, 'ink').line(-3, 3, 3, 3, 'ink').line(3, 3, 5, 1, 'ink'));
    return { ...at, top: null, noun: ['Frog', 'Toad', 'Tree Frog'][c], face: [0, -5 - (c === 2 ? 2 : 0) - (t.shape[1] === 2 ? 1 : 0), c === 1 ? 5 : 4], mouth: false, blushAt: [6, 6] };
  },
  hedgehog(p, { shape: [a, b, c] }) {
    const w = [9, 8, 10][a], h = [6, 7, 6][a], every = [2, 3, 4][b];
    p.part((l) => { l.oval(0, 0, w, h, 'A'); for (let x = -w; x <= w; x += every) l.box(x, -h - ((x + 40) % (every * 2) ? 1 : 2) + Math.round((x * x) / 14), 1, 4, 'A'); for (const s of [-1, 1]) for (let y = -2; y < 4; y += every) l.box(s * (w + 1), y, 1, 1, 'A'); });
    p.mark((l) => { for (let y = -h + 2; y < 2; y += 3) for (let x = -w + 3; x < w - 2; x += 4) l.line(x + (y & 1), y, x + (y & 1) + 1, y + 1, 'ink'); });
    p.part((l) => l.box(-6, h, 3, 2, 'cream').box(4, h, 3, 2, 'cream'));
    p.part((l) => l.oval(0, 2, w - 3, h - 3, 'cream')).mark((l) => l.box(-1, 2, 3, 2, 'ink'));
    return { noun: ['Hedgehog', 'Hoglet', 'Porcupine'][b], top: c === 1 ? [0, -h - 1, 5] : null, face: [0, 1, 4], mouthAt: 4 };
  },
  octopus(p, { shape: [a, b, c], pattern }) {
    const w = [7, 8, 6][a];
    p.part((l) => { for (const [i, x] of [-w, -Math.round(w / 3) - 1, Math.round(w / 3), w - 1].entries()) { const n = 4 + ((i + b) % 3); l.box(x, 3, 2, n, 'A').box(x + (i < 2 ? -2 : 2), 1 + n, 2, 2, 'A'); } });
    p.part((l) => l.oval(0, -2, w, [7, 6, 8][c], 'A').box(-w, -1, w * 2 + 1, 5, 'A'), { paint: PATTERN[pattern] });
    return { noun: ['Octopus', 'Squidling', 'Kraken'][c], top: [0, -[7, 6, 8][c] - 3, w - 1], face: [0, -1, 3] };
  },
  whale(p, { shape: [a, b, c] }) {
    const h = [5, 6, 5][a];
    p.part((l) => (b === 1 ? l.box(9, -3, 2, 6, 'A').stack(10, -5, [2, 3, 1], 'A') : l.box(8, -2, 4, 3, 'A').box(10, -6, 2, 5, 'A').box(12, -5, 2, 2, 'A')));
    p.part((l) => l.oval(-1, 2, 9, h, 'A').box(-9, 2, 6, h - 1, 'A', 1)).mark((l) => { for (let x = -8; x < 6; x++) for (let y = 4; y < 2 + h; y++) if (p.out.at(x, y)?.[0] === 'A') l.dot(x, y, (x + 40) % 3 ? 'white' : 'B', 1); });
    p.part((l) => l.stack(2, 5, [1, 2, 1], 'A'));
    p.part((l) => (c === 2 ? l.box(-3, -h - 4, 1, 5, 'sky') : l.box(-3, -h - 1, 1, 3, 'sky').line(-3, -h - 1, -5 - c, -h - 3, 'sky').line(-3, -h - 1, -1 + c, -h - 3, 'sky')));
    return { noun: ['Whale', 'Orca', 'Narwhal'][b === 1 ? 0 : a], face: [-5, 1, 2], neck: null, mouth: false };
  },
  // Things on a developer's desk
  computer(p, { shape: [a, b, c] }) {
    const w = [8, 9, 7][a], h = [12, 11, 14][a];
    if (b === 0) p.part((l) => l.box(-3, h - 6, 7, 4, 'A')).part((l) => l.box(-6, h - 3, 13, 2, 'A', 0));
    if (b === 1) p.part((l) => l.box(-w - 1, h - 6, w * 2 + 3, 5, 'A')).mark((l) => { for (let x = -w + 1; x < w; x += 2) l.dot(x, h - 4, 'B', 2); });
    if (b === 2) p.part((l) => l.box(-6, h - 6, 3, 3, 'A').box(4, h - 6, 3, 3, 'A')).part((l) => l.line(-1, -8, -4, -11, 'A').line(1, -8, 4, -11, 'A'));
    p.part((l) => l.box(-w, -7, w * 2 + 1, h, 'A', 1));
    p.part((l) => l.box(-w + 2, -5, w * 2 - 3, h - 5, 'coal'));
    if (c === 1) p.mark((l) => { [6, 4, 7, 3, 5].slice(0, h - 8).forEach((n, i) => l.box(-w + 3 + (i % 2) * 2, -4 + i * 2, n, 1, ['mint', 'pink', 'lemon', 'sky', 'mint'][i], 1)); });
    if (c === 2) p.mark((l) => l.line(-4, -4, -2, -2, 'mint').line(-2, -2, -4, 0, 'mint').box(0, 0, 4, 1, 'mint'));
    p.mark((l) => l.box(w - 2, h - 9, 1, 1, 'C'));
    return { noun: ['Monitor', 'Computer', 'Television'][b], top: b === 2 ? null : [0, -8, 6], face: c === 0 ? [0, -2, 3] : null, screen: true };
  },
  keyboard(p, { shape: [a, b, c] }) {
    if (b === 2) { // one big keycap
      p.part((l) => l.stack(0, -4, [6, 7, 7, 8, 8, 9, 9, 10, 10, 10, 10, 10, 9], 'A')); p.part((l) => l.box(-6, -5, 13, 10, 'B', 1));
      if (c) p.mark((l) => l.art(-3, -3, c === 1 ? ['..#....', '.##....', '#######', '.##...#', '..#...#'] : ['...#...', '..###..', '.#.#.#.', '...#...', '...#...'], { '#': 'ink' }));
      return { noun: ['Keycap', 'Enter Key', 'Arrow Key'][c], top: [0, -6, 6], face: c ? null : [0, -1, 3] };
    }
    const w = [11, 10, 11][a], h = b ? 13 : 10;
    p.part((l) => l.line(0, -8, c === 1 ? 4 : -4, -6, 'coal'));
    p.part((l) => l.box(-w, -5, w * 2 + 1, h, 'A', 1));
    p.mark((l) => { for (let y = 0; y < (b ? 4 : 3); y++) for (let x = -w + 2 + (y % 2); x < w - 1; x += 3) { l.box(x, -3 + y * 3, 2, 2, (x * 7 + y * 5 + c * 3) % 13 === 0 ? 'C' : 'B', 0); l.box(x, -2 + y * 3, 2, 1, (x * 7 + y * 5 + c * 3) % 13 === 0 ? 'C' : 'B', 2); } if (!b) l.box(-4, 3, 9, 2, 'B', 0); });
    return { noun: ['Keyboard', 'Numpad'][b], neck: null };
  },
  bug(p, { shape: [a, b, c], pattern }) {
    const w = [6, 7, 5][a], h = [7, 6, 8][a];
    p.part((l) => { for (const s of [-1, 1]) for (const [i, y] of [-1, 3, 6].entries()) l.line(s * w, y, s * (w + 3), y + (b === 0 ? i - 1 : b === 1 ? 2 : -2), 'coal'); });
    p.part((l) => { for (const s of [-1, 1]) c === 2 ? l.box(s * 3, -h - 4, 1, 4, 'coal').dot(s * 4, -h - 5, 'coal') : l.line(s * 2, -h - 1, s * (4 + c), -h - 4, 'coal'); });
    p.part((l) => l.oval(0, -h + 2, 5, 3, 'coal'));
    p.part((l) => l.oval(0, 3, w, h - 1, 'A'), { paint: pattern === 'split' ? null : PATTERN[pattern] });
    p.mark((l) => { l.box(0, 4 - h, 1, h * 2 - 2, 'ink'); if (pattern === 'plain') for (const s of [-1, 1]) l.box(s * 3 - (s < 0 ? 1 : 0), 0, 2, 2, 'ink').box(s * 3 - (s < 0 ? 0 : 1), 5, 2, 2, 'ink'); });
    p.mark((l) => { for (const s of [-1, 1]) l.box(s * 3 - (s < 0 ? 1 : 0), -h + 1, 2, 2, 'white', 0).dot(s * 3, -h + 2, 'ink'); });
    return { noun: ['Bug', 'Ladybug', 'Beetle'][a] };
  },
  book(p, { shape: [a, b, c] }) {
    if (b === 1) { // open
      p.part((l) => l.box(-11, -4, 23, 12, 'A')); for (const s of [-1, 1]) p.part((l) => l.box(s < 0 ? -10 : 1, -6, 10, 12, 'cream', 1));
      p.mark((l) => { for (let y = 0; y < 4; y++) l.box(-8, -3 + y * 2, 6 - (y % 2) * 2, 1, 'grey', 2).box(3, -3 + y * 2, 6 - ((y + a) % 3), 1, 'grey', 2); });
      if (c) p.part((l) => l.box(4, 4, 2, 6, 'C'));
      return { noun: ['Storybook', 'Notebook', 'Songbook'][a], top: c === 2 ? [0, -7, 6] : null };
    }
    if (b === 2) { // stack
      const rows = ['A', 'C', 'B'].slice(0, 2 + (c > 0));
      rows.reverse().forEach((color, i) => { const x = [-1, 1, 0][(i + a) % 3]; p.part((l) => l.box(-9 + x, 6 - i * 6, 19, 5, color)).mark((l) => l.box(-6 + x, 7 - i * 6, 16, 3, 'cream', 1).box(-6 + x, 8 - i * 6, 16, 1, 'cream', 2)); });
      return { noun: 'Book Stack', top: [0, 5 - (rows.length - 1) * 6, 6] };
    }
    p.part((l) => l.box(-7, -8, 16, 19, 'A')).mark((l) => l.box(-6, 8, 15, 2, 'cream').box(-4, -8, 1, 16, 'ink'));
    if (c) p.part((l) => l.box(4, 8, 3, 5, 'C'));
    if (a === 1) p.mark((l) => l.oval(3, -1, 3, 3, 'B')); if (a === 2) p.mark((l) => l.box(-1, -5, 8, 1, 'B').box(-1, -3, 8, 1, 'B').box(-1, 4, 5, 1, 'B'));
    return { noun: ['Book', 'Spellbook', 'Manual'][a], top: [1, -9, 6], face: a === 0 ? [3, -1, 2] : null };
  },
  coffee(p, { shape: [a, b, c], pattern }) {
    const steam = (y) => p.part((l) => { for (const [i, x] of (c === 2 ? [-4, 0, 4] : [-3, 2]).entries()) l.dot(x, y).line(x, y, x + (i % 2 ? 1 : -1), y - 1, 'white').line(x, y - 2, x, y - 3, 'white'); });
    if (b === 1) { // to go
      p.part((l) => l.stack(0, -5, [7, 7, 6, 6, 6, 6, 6, 5, 5, 5, 5, 5, 5, 4], 'A'), { paint: PATTERN[pattern] }); p.part((l) => l.stack(0, -1, [6, 6, 6, 5, 5], 'C')); p.part((l) => l.box(-8, -7, 17, 2, 'B')).part((l) => l.box(-6, -10, 13, 2, 'B'));
      if (a === 2) p.part((l) => l.box(2, -15, 2, 5, 'C'));
      return { noun: ['Coffee', 'Latte', 'Iced Coffee'][a], top: a === 2 ? null : [0, -11, 6], face: [0, 1, 2] };
    }
    const w = [7, 8, 6][a], h = [11, 9, 13][a];
    p.part((l) => l.box(w, 0, 5, b === 2 ? 5 : 7, 'A', 1)).mark((l) => l.box(w + 1, 2, 2, b === 2 ? 1 : 3, null)); 
    p.part((l) => l.box(-w, -2, w * 2 + 1, h, 'A', 1), { paint: PATTERN[pattern] }); p.part((l) => l.box(-w + 1, -3, w * 2 - 1, 2, 'coffee'));
    if (b === 2) p.part((l) => l.box(-4, -5, 3, 3, 'white').box(1, -5, 3, 3, c === 1 ? 'pink' : 'white')); else if (c) steam(-6);
    return { noun: b === 2 ? 'Cocoa' : ['Coffee', 'Cappuccino', 'Espresso'][a], face: [0, 2, 3], hole: [w + 1, 2, 2, b === 2 ? 1 : 3] };
  },
  floppy(p, { shape: [a, b, c] }) {
    p.part((l) => { l.box(-9, -9, 19, 19, 'A'); if (b !== 1) l.dot(9, -9).dot(8, -9).dot(9, -8); });
    p.part((l) => l.box(-4, -9, 9, 6, 'grey')).mark((l) => l.box([1, -2, 1][a], -8, 2, 4, 'coal'));
    p.part((l) => l.box(-6, 0, 13, 9, 'B'));
    if (c === 1) p.mark((l) => l.box(-4, 2, 9, 1, 'A').box(-4, 4, 7, 1, 'A').box(-4, 6, 8, 1, 'A')); if (c === 2) p.mark((l) => l.art(-2, 2, ['##.##', '#####', '.###.', '..#..'], { '#': 'C' }));
    return { noun: ['Floppy', 'Save Icon', 'Backup'][c], top: b === 1 ? [0, -10, 6] : null, face: c === 0 ? [0, 3, 3] : null };
  },
  robot(p, { shape: [a, b, c] }) {
    const w = [7, 8, 6][a];
    p.part((l) => (c === 0 ? l.box(0, -11, 1, 5, 'grey').box(-1, -12, 3, 3, 'C') : c === 1 ? l.box(-4, -10, 1, 4, 'grey').box(4, -10, 1, 4, 'grey').box(-5, -11, 3, 2, 'C').box(3, -11, 3, 2, 'C') : l.box(-3, -8, 7, 2, 'grey')));
    p.part((l) => l.box(-w - 2, -3, 3, 4, 'grey').box(w, -3, 3, 4, 'grey'));
    if (b === 0) p.part((l) => l.box(-5, 11, 3, 3, 'grey').box(3, 11, 3, 3, 'grey')); if (b === 1) p.part((l) => l.box(-6, 11, 13, 3, 'coal', 1)); if (b === 2) p.part((l) => l.stack(0, 11, [3, 2, 1], 'orange'));
    p.part((l) => l.box(-w - 1, 5, 2, 5, 'grey').box(w, 5, 2, 5, 'grey')); p.part((l) => l.box(-5, 4, 11, 7, 'A')).mark((l) => l.box(-3, 6, 3, 3, 'B').box(2, 6, 2, 1, 'C').box(2, 8, 2, 1, 'gold'));
    p.part((l) => l.box(-w, -7, w * 2 + 1, 11, 'A', a === 1 ? 2 : 1)); p.part((l) => l.box(-w + 2, -4, w * 2 - 3, 6, 'coal'));
    return { noun: ['Robot', 'Bot', 'Droid'][b], top: c === 2 ? [0, -9, 4] : null, face: [0, -2, 3], screen: true };
  },
  gamepad(p, { shape: [a, b, c] }) {
    if (b === 2) { // handheld
      p.part((l) => l.box(-7, -11, 15, 23, 'A', 1)).part((l) => l.box(-5, -9, 11, 9, 'lime')).mark((l) => l.box(-4, 5, 5, 1, 'ink').box(-2, 3, 1, 5, 'ink').box(4, 3, 2, 2, 'C').box(2, 6, 2, 2, 'C'));
      if (a) p.mark((l) => l.box(1, 10, 1, 1, 'ink').box(3, 10, 1, 1, 'ink').box(5, 10, 1, 1, 'ink'));
      return { noun: 'Handheld', top: [0, -12, 6], face: [0, -6, 2], faceInk: true };
    }
    p.part((l) => l.line(0, -6, c === 1 ? 5 : -5, -10, 'coal'));
    p.part((l) => { l.box(-10, -5, 21, 9, 'A', b ? 3 : 1); if (b) l.box(-11, 0, 6, 9, 'A', 1).box(6, 0, 6, 9, 'A', 1); });
    p.mark((l) => l.box(-8, -1, 5, 1, 'ink').box(-6, -3, 1, 5, 'ink').box(4, 0, 2, 2, 'C').box(7, -2, 2, 2, 'B').box(-1, a ? 1 : -2, 1, 1, 'ink').box(1, a ? 1 : -2, 1, 1, 'ink'));
    return { noun: ['Controller', 'Gamepad'][b], neck: null };
  },
  // Christmas
  snowman(p, { shape: [a, b, c] }) {
    const r = [5, 6, 5][a];
    p.part((l) => { for (const s of [-1, 1]) l.line(s * 5, 6, s * 11, b === 0 ? 2 : b === 1 ? 6 : s > 0 ? 1 : 9, 'brown').line(s * 9, b === 0 ? 3 : b === 1 ? 6 : s > 0 ? 3 : 8, s * 9, (b === 0 ? 3 : b === 1 ? 6 : s > 0 ? 3 : 8) - 2, 'brown'); });
    if (c === 1) { p.part((l) => l.oval(0, 10, 7, 3, 'white')); p.part((l) => l.oval(0, 5, 5, 3, 'white')); } else p.part((l) => l.oval(0, 8, r + 2, 4 + (c === 2), 'white'));
    p.part((l) => l.oval(0, -1, r, r - 1, 'white')); p.mark((l) => l.box(0, 7, 1, 1, 'ink').box(0, 10, 1, 1, 'ink'));
    p.mark((l) => l.box(0, 0, a === 2 ? 4 : 3, 1, 'orange'));
    return { noun: ['Snowman', 'Tall Snowman', 'Snow Buddy'][c], top: [0, -r - 1, 4], neck: [0, r - 1, 4], face: [0, -2, 2], mouthAt: 3, wantsHat: true };
  },
  bell(p, { shape: [a, b, c], pattern }) {
    const rows = [[2, 3, 4, 5, 5, 5, 6, 6, 6, 7, 8, 9], [3, 5, 6, 7, 7, 8, 8, 8, 8, 9, 9], [1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 10]][a];
    p.part((l) => l.oval(0, rows.length - 5, 2, 2, 'coal')); p.part((l) => l.stack(0, -6, rows, 'A'), { paint: PATTERN[pattern] }).mark((l) => l.box(-rows.at(-1) + 1, rows.length - 9, rows.at(-1) * 2 - 1, 1, 'B'));
    if (b) p.part((l) => l.oval(-4, -7, 3, 2, 'C').oval(4, -7, 3, 2, 'C')).part((l) => l.box(-1, -8, 3, 3, 'C')); if (b === 2) p.part((l) => l.line(-1, -4, -4, 0, 'C').line(1, -4, 4, 0, 'C'));
    return { noun: ['Bell', 'Jingle Bell', 'Handbell'][a], top: b ? null : [0, -7, 4], face: c ? [0, 1, 3] : null };
  },
  star(p, { shape: [a, b, c], pattern }) {
    const rows = a === 0 ? [0, 0, 1, 1, 2, 3, 10, 9, 7, 6, 5, 6, 6, 7, 7, 8, 8] : a === 1 ? [0, 0, 1, 1, 2, 3, 5, 10, 5, 3, 2, 1, 1, 0, 0] : [0, 1, 1, 2, 9, 7, 6, 5, 6, 8, 10, 8, 6, 5, 6, 7, 9, 2, 1, 1, 0];
    if (b === 1) for (let i = 0; i < 3; i++) p.part((l) => l.line(4 + i, 2 + i * 3, 11, 7 + i * 3 - 2, ['red', 'lemon', 'sky'][i]).line(4 + i, 3 + i * 3, 11, 8 + i * 3 - 2, ['red', 'lemon', 'sky'][i]));
    p.part((l) => { l.stack(0, -9, rows, 'A'); if (a === 0) for (let i = 0; i < 4; i++) for (let x = -i * 2 - 1; x <= i * 2 + 1; x++) l.dot(x, 4 + i, null); if (a === 0) for (let i = 0; i < 4; i++) for (let x = -2 + 0; x <= 2; x++) if (Math.abs(x) >= i * 2) l.dot(x, 4 + i, 'A'); }, { paint: PATTERN[pattern] });
    return { noun: b === 1 ? 'Comet' : ['Star', 'North Star', 'Starburst'][a], face: [0, a === 1 ? -2 : -1, c === 1 ? 3 : 2], glow: c === 2 };
  },
  candy(p, { shape: [a, b, c] }) {
    const stripe = (x, y) => (x + y + 80) % [6, 4, 5][c] < 2 && 'B';
    if (b === 0) { const s = a === 1 ? -1 : 1; p.part((l) => { for (const [x, y, w, h] of [[-5, -4, 4, 18], [-5, -8, 13, 4], [4, -8, 4, [7, 8, 9][a]]]) l.box(s > 0 ? x : -x - w + 1, y, w, h, 'A', 0); l.dot(s * -5, -8, null).dot(s * 7, -8, null); }, { paint: stripe }); if (c) p.part((l) => l.oval(s * -6 + (s < 0 ? 0 : -0), 3, 2, 2, 'C').oval(s * -1, 3, 2, 2, 'C')).part((l) => l.box(s * -3 - 1, 2, 2, 3, 'C')); return { noun: 'Candy Cane' }; }
    if (b === 1) { for (const s of [-1, 1]) p.part((l) => { for (let i = 0; i < 5; i++) l.box(s * (7 + i), -1 - Math.min(i, 3) - (i === 4 && a === 1 ? 1 : 0), 1, 3 + Math.min(i, 3) * 2, 'B'); }); p.part((l) => l.oval(0, 0, [6, 7, 6][a], [6, 5, 4][a], 'A'), { paint: stripe }); return { noun: ['Bonbon', 'Toffee', 'Humbug'][a], face: [0, 0, 2], top: [0, -[6, 5, 4][a] - 1, 4] }; }
    const r = [8, 7, 8][a]; p.part((l) => l.box(0, 4, 2, 13, 'white')); p.part((l) => l.oval(0, -2, r, r, 'A')); p.mark((l) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.floor(Math.sqrt(x * x + y * y)); if (d < r && (a === 2 ? (x > 0) === (y > 0) && d < r - 1 : (d + (x > 0 ? 1 : 0) + (y > 0 && x <= 0 ? 1 : 0)) % 4 < 2)) l.dot(x, y - 2, 'B'); } }); if (c) p.part((l) => l.oval(-3, 9, 2, 1 + (c > 1), 'C').oval(4, 9, 2, 1 + (c > 1), 'C'));
    return { noun: ['Lollipop', 'Swirl Pop', 'Pinwheel'][a] };
  },
  snowflake(p, { shape: [a, b, c], dna }) {
    // Four mirrored arms with random twigs: practically never the same twice.
    p.part((l) => {
      const n = 10, plot = (x, y) => { for (const [u, v] of [[x, y], [y, x]]) for (const s of [-1, 1]) for (const t of [-1, 1]) l.dot(u * s, v * t, 'A', 1); };
      for (let i = 0; i <= n; i++) plot(i, 0); for (let i = 0; i <= [6, 7, 5][a]; i++) plot(i, i);
      for (let i = 0; i < 3; i++) { const at = 3 + i * 3 - (b === 2 ? 1 : 0), len = 1 + (dna[i] % 3); for (let k = 1; k <= len; k++) plot(Math.min(n, at + (dna[i + 3] % 2 ? k : 0)), k); }
      const r = 1 + (dna[6] % 3); for (let x = 0; x <= r; x++) for (let y = 0; y <= r; y++) if (c !== 1 || x + y <= r) plot(x, y);
    }); p.mark((l) => { if (dna[7] % 2) l.box(-1, -1, 3, 3, 'B', 1); else l.dot(0, 0, 'B', 1); });
    return { noun: ['Snowflake', 'Ice Crystal', 'Snowflake'][c] };
  },
  gingerbread(p, { shape: [a, b, c] }) {
    if (b === 2) { // house
      p.part((l) => l.box(4, -9, 3, 6, 'C')); p.part((l) => l.box(-8, 0, 17, 11, 'tan')); p.part((l) => l.stack(0, -8, [0, 1, 3, 4, 5, 7, 8, 10, 10], 'A')).mark((l) => { for (let i = 0; i < 4; i++) l.dot(-7 + i * 5 - 1, 0, 'white', 0).dot(-6 + i * 5 - 1, 1, 'white', 0); });
      p.part((l) => l.box(-2, 5, 5, 6, a === 1 ? 'C' : 'brown', 0)); for (const s of [-1, 1]) p.mark((l) => l.box(s * 6 - 1, 4, 3, 3, c ? 'lemon' : 'sky', 1)); return { noun: 'Gingerbread House' };
    }
    p.part((l) => l.box(-6, 10, 5, 5, 'tan', 1).box(2, 10, 5, 5, 'tan', 1).box(-10, a === 1 ? 1 : 4, 7, 4, 'tan', 1).box(4, a === 2 ? 1 : 4, 7, 4, 'tan', 1).box(-5, 3, 11, 9, 'tan')); p.part((l) => l.oval(0, -2, 6 + (c === 1), 5, 'tan'));
    p.mark((l) => { l.box(0, 6, 1, 1, 'C').box(0, 9, 1, 1, 'C'); for (const s of [-1, 1]) l.box(s * 4 - 1, 13, 3, 1, 'white', 0).box(s * 8, a === (s < 0 ? 1 : 2) ? 2 : 5, 1, 2, 'white', 0); });
    return { noun: ['Gingerbread', 'Ginger Kid'][b], top: [0, -8, 5], neck: [0, 4, 4], face: [0, -2, 3] };
  },
  bauble(p, { shape: [a, b, c], pattern }) {
    p.part((l) => l.box(-2, -11, 5, 3, 'gold')); if (a === 1) p.part((l) => l.stack(0, 6, [3, 2, 1, 1, 0, 0], 'A'));
    p.part((l) => (a === 2 ? l.stack(0, -8, [1, 2, 3, 4, 5, 6, 7, 7, 8, 8, 8, 8, 7, 7, 6, 4], 'A') : l.oval(0, a ? -1 : 0, 8, a ? 7 : 8, 'A')), { paint: PATTERN[pattern] });
    if (b === 1) p.mark((l) => { for (let x = -7; x <= 7; x++) l.dot(x, (x + 40) % 4 < 2 ? 0 : 1, 'B').dot(x, (x + 40) % 4 < 2 ? 3 : 4, 'C'); }); if (b === 2) p.mark((l) => l.art(-3, -2, ['...#...', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '...#...'], { '#': 'B' }));
    p.mark((l) => l.box(-5, -5, 2, 2, 'white', 0)); return { noun: ['Bauble', 'Glass Drop', 'Ornament'][a], face: b === 0 && c ? [0, 1, 3] : null };
  },
  stocking(p, { shape: [a, b, c], pattern }) {
    if (b === 2) { p.part((l) => l.oval(-7, 3, 2, 4, 'A')); p.part((l) => l.box(-5, -6, 12, 16, 'A', 2), { paint: PATTERN[pattern] }); p.part((l) => l.box(-6, 9, 14, 4, 'B')); if (c) p.mark((l) => l.art(-1, -2, ['##.##', '#####', '.###.', '..#..'], { '#': 'C' })); return { noun: 'Mitten' }; }
    if (a) p.part((l) => (a === 1 ? l.box(-2, -14, 2, 6, 'red').box(-2, -14, 5, 2, 'red').box(2, -14, 2, 4, 'red') : l.oval(1, -11, 3, 3, 'tan').oval(-2, -13, 1, 1, 'tan').oval(4, -13, 1, 1, 'tan')));
    p.part((l) => l.box(-4, -6, 9, 12, 'A').box(b ? -9 : -4, 4, 13 + (b ? 1 : 0), 7, 'A', 1).box(b ? -4 : 4, 5, b ? 0 : 5, 6, 'A', 1), { paint: PATTERN[pattern] }); p.part((l) => l.box(-6, -9, 13, 4, 'B')); p.mark((l) => (b ? l.box(-9, 6, 3, 4, 'C') : l.box(6, 6, 3, 4, 'C')));
    return { noun: ['Stocking', 'Big Sock'][b] };
  },
  candle(p, { shape: [a, b, c] }) {
    p.part((l) => l.stack(0, -13, [0, 0, 1, 2, 2, 1], 'gold')).mark((l) => l.box(0, -10, 1, 2, 'white', 0)); p.part((l) => l.box(-2 - a, -6, 5 + a * 2, 13, 'A'), { paint: PATTERN[['plain', 'twist', 'stripes'][c]] });
    p.part((l) => l.box(-2 - a, -6, 5 + a * 2, 2, 'white').box(1 + a, -5, 2, 4, 'white')); if (b === 0) p.part((l) => l.box(6 + a, 5, 4, 4, 'gold')); p.part((l) => l.box(-7 - a, 7, 15 + a * 2, 3, b === 1 ? 'green' : 'gold')); if (b === 1) p.part((l) => l.box(-1, 7, 3, 3, 'red'));
    return { noun: 'Candle', face: a ? [0, 1, a] : null };
  },
  // Odd things from games and dreams
  potion(p, { shape: [a, b, c], dna }) {
    const rows = [[2, 2, 2, 3, 5, 7, 8, 8, 8, 8, 8, 7, 6], [2, 2, 2, 2, 3, 4, 5, 6, 7, 8, 9, 9, 8], [3, 3, 3, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7]][a], fill = 5 + (dna[0] % 3);
    p.part((l) => l.box(-2, -9, 5, 3, 'brown')); p.part((l) => l.stack(0, -5, rows, 'sky')).mark((l) => rows.forEach((n, y) => { if (y >= fill) for (let x = -n + 1; x < n; x++) l.dot(x, y - 5, 'A', y === fill ? 0 : x > n - 3 ? 2 : 1); }));
    p.mark((l) => { for (let i = 0; i < 4; i++) l.dot((dna[i] % 9) - 4, 2 + (dna[i + 4] % 4), 'B', 0); l.box(-rows[5] + 2, 1, 1, 2, 'white', 0); }); p.part((l) => l.box(-4, -6, 9, 1, 'sky')); if (b === 1) p.part((l) => l.box(1, -3, 5, 4, 'cream')).mark((l) => l.dot(3, -2, 'C').dot(3, -1, 'C')); if (b === 2) p.part((l) => l.line(-3, -12, -3, -13, 'A').line(3, -11, 3, -13, 'A'));
    return { noun: ['Potion', 'Elixir', 'Tonic'][a], face: c ? [0, 4, 3] : null };
  },
  fruit(p, { shape: [a, b, c], pattern }) {
    const kind = a * 3 + b, leaf = () => p.part((l) => l.box(0, -11, 1, 4, 'brown')).part((l) => (c === 1 ? l.oval(-4, -9, 3, 1, 'green') : l.oval(4, -9, 3, 1, 'green')));
    if (kind === 0) { leaf(); p.part((l) => l.oval(-4, 1, 5, 7, 'red').oval(4, 1, 5, 7, 'red').box(-3, -4, 7, 11, 'red')); return { noun: 'Apple', face: [0, 1, 3] }; }
    if (kind === 1) { p.part((l) => l.stack(0, -5, [6, 8, 8, 8, 8, 7, 7, 6, 5, 4, 3, 2, 1], 'red')).mark((l) => { for (let y = -3; y < 6; y += 3) for (let x = -5 + ((y + 3) % 2) * 2; x < 6; x += 4) l.dot(x, y, 'lemon', 0); }); p.part((l) => l.art(-6, -9, ['...##.##...', '.###.###.#.', '###########', '..##.##.##.'].map((r) => r + (c ? '#' : '.')), { '#': 'green' })); return { noun: 'Strawberry', face: c ? [0, 0, 3] : null }; }
    if (kind === 2) { p.part((l) => l.stack(0, -13, [0, 3, 1, 4, 2, 5, 3], 'green')); p.part((l) => l.oval(0, 3, 6 + (c === 1), 9, 'gold')).mark((l) => { for (let y = -6; y < 12; y++) for (let x = -6; x < 7; x++) if (p.out.at(x, y)?.[0] === 'gold' && ((x + y + 60) % 5 === 0 || (x - y + 60) % 5 === 0)) l.dot(x, y, 'orange', 1); }); return { noun: 'Pineapple', glasses: true, face: c ? [0, 1, 3] : null }; }
    if (kind === 3) { p.part((l) => l.line(-4, 3, 2, -8, 'green').line(5, 4, 2, -8, 'green')); p.part((l) => l.oval(6, -8, 3, 1 + (c > 1), 'green')); p.part((l) => l.oval(-5, 6, 5, 5, 'red')).part((l) => l.oval(6, 7, 4, 4, 'red')).mark((l) => l.box(-7, 3, 2, 1, 'white', 0).box(5, 5, 1, 1, 'white', 0)); return { noun: 'Cherries' }; }
    if (kind === 4) { p.part((l) => l.stack(0, -6, [11, 11, 10, 10, 9, 8, 7, 5, 3].map((n) => n - (c === 1)), 'green')).mark((l) => [10, 9, 9, 8, 7, 6, 4].forEach((n, y) => { for (let x = -n + 1; x < n; x++) l.dot(x, y - 6, 'red', 1); })); p.mark((l) => { for (const [x, y] of [[-6, -4], [-2, -3], [3, -4], [6, -3], [0, -1], [-4, 0]]) l.box(x, y, 1, 2, 'ink'); }); return { noun: 'Watermelon', top: c ? [0, -7, 6] : null }; }
    if (kind === 5) { leaf(); p.part((l) => l.stack(0, -7, [2, 3, 3, 4, 4, 5, 6, 7, 8, 8, 8, 8, 8, 7, 6, 4], 'lime')); return { noun: 'Pear', face: [0, 2, 3] }; }
    if (kind === 6) { leaf(); p.part((l) => l.oval(0, 1, 8, 7 + (c === 1), 'orange')).mark((l) => l.dot(-3, 6, 'orange', 2).dot(4, 5, 'orange', 2).dot(-5, 0, 'orange', 2)); return { noun: 'Tangerine', face: [0, 1, 3], hatless: true }; }
    if (kind === 7) { p.part((l) => l.box(0, -11, 1, 4, 'brown')); p.part((l) => { for (const [x, y] of [[-6, -5], [0, -5], [6, -5], [-3, 0], [3, 0], [0, 5]]) l.oval(x, y, 3, 3, 'purple'); }).mark((l) => { for (const [x, y] of [[-6, -5], [0, -5], [6, -5], [-3, 0], [3, 0], [0, 5]]) l.dot(x - 1, y - 1, 'white', 0).dot(x + 2, y + 1, 'purple', 2); }); return { noun: 'Grapes', face: c ? [0, 0, 3] : null }; }
    p.part((l) => l.box(5, -9, 2, 4, 'brown')); p.part((l) => { for (let i = 0; i < 16; i++) { const x = Math.round(((i - 7.5) * (i - 7.5)) / 7); l.box(6 - (8 - x) - (c > 0 ? 1 : 0), -6 + i, x > 5 ? 3 : 6, 1, 'lemon'); } }); return { noun: 'Banana' };
  },
  mushroom(p, { shape: [a, b, c] }) {
    const cap = [[3, 6, 8, 9, 10, 10, 10, 9], [1, 2, 3, 5, 6, 7, 8, 9, 10], [6, 9, 11, 11, 11, 10]][a], n = cap.length;
    if (b === 1) p.part((l) => l.box(7, 5, 3, 5, 'cream')).part((l) => l.stack(8, 2, [1, 3, 3], 'A')); p.part((l) => l.box(-4 + (c === 2), 1, 9 - (c === 2) * 2, 9, 'cream', 1)); p.part((l) => l.stack(0, 2 - n, cap, 'A'));
    p.mark((l) => { for (const [x, y] of b === 2 ? [[-7, 0], [-2, -2], [3, 0], [7, -1]] : [[-6, -1], [0, -3], [6, -1]]) l.oval(x, y, b === 2 ? 0 : 1, b === 2 ? 0 : 1, 'B', 1).dot(x, y, 'B', 1); }); return { noun: ['Mushroom', 'Toadstool', 'Mushroom'][a], face: [0, 5, 2] };
  },
  gem(p, { shape: [a, b, c] }) {
    const rows = [[6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], [0, 1, 2, 3, 4, 5, 6, 6, 6, 6, 6, 6, 5, 4, 3, 2, 1, 0], [4, 5, 6, 7, 8, 8, 8, 8, 8, 8, 8, 7, 6, 5, 4]][a], y0 = -Math.floor(rows.length / 2);
    if (b === 1) for (const s of [-1, 1]) p.part((l) => l.stack(s * 7, 1, [0, 1, 2, 2, 2, 2, 1], 'B')); p.part((l) => l.stack(0, y0, rows, 'A')).mark((l) => { rows.forEach((n, i) => { for (let x = -n; x <= n; x++) if (p.out.at(x, y0 + i)?.[0] === 'A') { if (x < -n / 3) l.dot(x, y0 + i, 'A', 0); else if (x > n / 3) l.dot(x, y0 + i, 'A', 2); } }); if (a === 0) l.box(-9, y0 + 4, 19, 1, 'B', 0); if (c) l.box(-3, y0 + 3 + c, 1, 3, 'white', 0).box(-4, y0 + 4 + c, 3, 1, 'white', 0); });
    return { noun: ['Diamond', 'Crystal', 'Gemstone'][a], face: c === 0 ? [0, 0, 3] : null };
  },
  key(p, { shape: [a, b, c] }) {
    p.part((l) => l.box(-1, 0, 3, 15, 'A').box(2, 9, 3 + (b === 1), 2, 'A').box(2, 12, b === 2 ? 4 : 2, 2, 'A')); p.part((l) => (a === 0 ? l.oval(0, -4, 7, 6, 'A') : a === 1 ? l.oval(-4, -5, 4, 4, 'A').oval(4, -5, 4, 4, 'A').stack(0, -4, [7, 6, 5, 4, 2], 'A') : l.box(-7, -9, 15, 10, 'A', 2)));
    if (c === 0) p.part((l) => l.oval(0, -4, 3, 2, 'C')); return { noun: ['Key', 'Heart Key', 'Vault Key'][a], face: c ? [0, -4, 3] : null };
  },
  ghost(p, { shape: [a, b, c] }) {
    const w = [7, 8, 6][a]; p.part((l) => { l.oval(0, -2, w, 7, 'white').box(-w, -2, w * 2 + 1, 10, 'white'); for (let x = -w; x <= w; x++) l.box(x, 8, 1, [[2, 3, 2, 0], [3, 1, 0, 1], [1, 2, 1, 0]][b][(x + 40) % 4], 'white'); });
    if (c) for (const s of c === 1 ? [-1, 1] : [1]) p.part((l) => l.box(s > 0 ? w : -w - 2, c === 1 ? 1 : -3, 3, 3, 'white')); return { noun: ['Ghost', 'Ghostling', 'Spirit'][a], top: [0, -10, 5], neck: [0, 4, w], face: [0, -2, 3] };
  },
  rocket(p, { shape: [a, b, c] }) {
    if (b === 2) { p.part((l) => l.oval(0, -3, 5, 5, 'sky')); p.part((l) => l.stack(0, 1, [7, 10, 11, 10, 7], 'A')).mark((l) => { for (let x = -8; x <= 8; x += 4) l.dot(x, 3, 'B', 0); }); if (c) p.part((l) => l.stack(0, 7, [3, 4, 5, 6], 'lemon')); if (a) p.part((l) => l.box(0, -11, 1, 2, 'grey').dot(0, -12, 'C')); return { noun: 'Saucer', face: [0, -3, 2], neck: null }; }
    p.part((l) => l.stack(0, 8, [3, 2, 2, 1, 0].slice(0, 3 + c), 'orange')); for (const s of [-1, 1]) p.part((l) => { for (let i = 0; i < 6; i++) l.box(s > 0 ? 4 : -4 - Math.min(i + 1, 4 + (a === 1)), 2 + i, Math.min(i + 1, 4 + (a === 1)) + 1, 1, 'C'); });
    p.part((l) => l.stack(0, -13 + (a === 2 ? 2 : 0), [0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4].slice(0, a === 2 ? 18 : 20), b ? 'B' : 'A')); p.mark((l) => { for (let y = -13; y < -6; y++) for (let x = -4; x < 5; x++) if (!['ink', undefined].includes(p.out.at(x, y)?.[0])) l.dot(x, y, 'C', x > 1 ? 2 : 1); }); p.part((l) => l.oval(0, -2, 2, 2, 'sky')); return { noun: ['Rocket', 'Shuttle', 'Little Rocket'][a] };
  },
  planet(p, { shape: [a, b, c], pattern }) {
    p.part((l) => l.oval(0, 0, 7 + (a === 1), 7 + (a === 1), 'A'), { paint: PATTERN[['stripes', 'spots', 'plain'][c]] }); const lean = b === 1 ? -1 : 1;
    if (a !== 2) p.part((l) => { for (let x = -11; x <= 11; x++) { const y = Math.round((x * lean) / 4); if (Math.abs(x) > 6) l.box(x, y - 1, 1, Math.abs(x) > 9 ? 2 : 1, 'gold'); l.dot(x, y + (Math.abs(x) > 9 ? 0 : 2), 'gold'); if (Math.abs(x) < 9) l.dot(x, y + 3, 'gold'); } }); else p.part((l) => l.oval(9 * lean, -6, 2, 2, 'B'));
    return { noun: ['Planet', 'Gas Giant', 'Moon'][a], face: a === 2 ? [0, 0, 3] : [0, -3, 2], mouth: a === 2 };
  },
  cactus(p, { shape: [a, b, c] }) {
    p.part((l) => { l.box(-3, -9, 7, 16, 'green', 1); if (a !== 1) l.box(-9, -4 + b, 3, 6, 'green', 1).box(-8, b, 6, 3, 'green'); if (a !== 2) l.box(7, -6 + c, 3, 6, 'green', 1).box(3, -2 + c, 6, 3, 'green'); }).mark((l) => { for (let y = -6; y < 5; y += 3) l.dot(-2, y, 'white', 0).dot(2, y + 1, 'white', 0); }); p.part((l) => l.stack(0, 7, [7, 7, 5, 5, 5, 4], 'A')); return { noun: ['Cactus', 'Saguaro', 'Cactus'][a], top: [0, -10, 3], face: [0, -1, 2], neck: null };
  },
};
export const KIND_NAMES = Object.keys(KINDS);

// ---------- Hats, scarves and glasses ----------
const HATS = {
  santa: (p, x, y) => { p.part((l) => l.art(x - 5, y - 5, ['....###....', '..######...', '.########..', '.#########.'], { '#': 'red' })).part((l) => l.box(x + 5, y - 3, 3, 3, 'white')).part((l) => l.box(x - 6, y - 1, 12, 2, 'white')); },
  beanie: (p, x, y) => { p.part((l) => l.oval(x, y - 6, 1, 1, 'white')).part((l) => l.stack(x, y - 4, [3, 5, 5], 'C')).part((l) => l.box(x - 6, y - 1, 13, 2, 'B')); },
  crown: (p, x, y) => { p.part((l) => l.art(x - 5, y - 5, ['#....#....#', '##..###..##', '###########', '###########', '###########'], { '#': 'gold' })).mark((l) => l.dot(x, y - 2, 'red').dot(x - 3, y - 2, 'sky').dot(x + 3, y - 2, 'sky')); },
  party: (p, x, y) => { p.part((l) => l.stack(x, y - 7, [0, 1, 1, 2, 2, 3, 4, 4], 'C')).mark((l) => l.dot(x, y - 5, 'lemon').dot(x + 1, y - 3, 'sky').dot(x - 2, y - 1, 'lemon').dot(x + 2, y, 'white')).part((l) => l.dot(x, y - 8, 'white').dot(x - 1, y - 8, 'white').dot(x + 1, y - 8, 'white')); },
  top: (p, x, y) => { p.part((l) => l.box(x - 4, y - 7, 9, 7, 'coal')).mark((l) => l.box(x - 4, y - 2, 9, 2, 'red')).part((l) => l.box(x - 7, y, 15, 1, 'coal')); },
  bow: (p, x, y) => { p.part((l) => l.box(x - 6, y - 3, 5, 5, 'C', 1).box(x + 2, y - 3, 5, 5, 'C', 1)).part((l) => l.box(x - 1, y - 2, 3, 3, 'C')); },
  sprout: (p, x, y) => { p.part((l) => l.box(x, y - 3, 1, 4, 'green').oval(x - 3, y - 4, 2, 1, 'lime').oval(x + 3, y - 5, 2, 1, 'lime')); },
  halo: (p, x, y) => { p.part((l) => { l.oval(x, y - 4, 6, 1, 'gold'); for (let i = -3; i <= 3; i++) l.dot(x + i, y - 4, null); }); },
  phones: (p, x, y, w) => { p.part((l) => l.box(x - w - 1, y - 1, w * 2 + 3, 2, 'coal', 1).box(x - w - 2, y, 2, 5, 'coal').box(x + w + 1, y, 2, 5, 'coal')); for (const s of [-1, 1]) p.part((l) => l.box(x + s * (w + 2) - 1, y + 4, 3, 5, 'C')); },
  wizard: (p, x, y) => { p.part((l) => l.art(x - 4, y - 8, ['.....##..', '....###..', '...####..', '...#####.', '..######.', '..######.', '.########', '.########'], { '#': 'purple' })).mark((l) => l.dot(x, y - 4, 'gold').dot(x + 2, y - 2, 'gold').dot(x - 1, y - 1, 'gold')).part((l) => l.box(x - 7, y, 15, 1, 'purple')); },
  propeller: (p, x, y) => { p.part((l) => l.box(x, y - 6, 1, 3, 'grey').box(x - 5, y - 7, 5, 1, 'red').box(x + 1, y - 7, 5, 1, 'sky')).part((l) => l.stack(x, y - 3, [3, 5, 5, 6], 'C')).mark((l) => l.box(x - 1, y - 3, 3, 4, 'lemon')); },
  snow: (p, x, y, w) => { p.part((l) => { l.stack(x, y - 1, [w - 3, w - 1], 'white'); for (let i = -w + 1; i < w; i++) l.box(x + i, y + 1, 1, [1, 2, 1, 0, 1, 3][(i + 60) % 6], 'white'); }); },
  flower: (p, x, y) => { p.part((l) => l.box(x + 2, y - 3, 3, 5, 'C').box(x + 1, y - 2, 5, 3, 'C')).mark((l) => l.dot(x + 3, y - 1, 'lemon', 0)); },
};
const NECKS = {
  scarf: (p, x, y, w) => { p.part((l) => l.box(x + 2, y + 1, 3, 5, 'C')).part((l) => l.box(x - w, y - 1, w * 2 + 1, 2, 'C')).mark((l) => { for (let i = -w + 1; i <= w; i += 3) l.box(x + i, y - 1, 1, 2, 'white', 0); l.box(x + 2, y + 4, 3, 1, 'white', 0); }); },
  wrap: (p, x, y, w) => { p.part((l) => l.box(x - 5, y + 1, 3, 4, 'C').box(x - 2, y + 1, 2, 3, 'C')).part((l) => l.box(x - w, y - 1, w * 2 + 1, 3, 'C', 1)); },
  bowtie: (p, x, y) => { p.part((l) => l.box(x - 4, y - 1, 3, 4, 'C').box(x + 2, y - 1, 3, 4, 'C')).part((l) => l.box(x - 1, y, 3, 2, 'C')); },
  bell: (p, x, y, w) => { p.mark((l) => l.box(x - w + 1, y, w * 2 - 1, 1, 'red')).part((l) => l.box(x - 1, y + 1, 3, 3, 'gold')); },
  tie: (p, x, y) => { p.part((l) => l.box(x - 1, y, 3, 2, 'C').box(x, y + 2, 1, 1, 'C').stack(x, y + 3, [1, 1, 0], 'C')); },
};
const GLASSES = {
  round: (p, x, y, g) => p.mark((l) => { for (const s of [-1, 1]) for (const [i, j] of [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]]) l.dot(x + s * g + i, y + j, 'ink'); }),
  shades: (p, x, y, g) => p.mark((l) => { l.box(x - g - 2, y - 1, g * 2 + 5, 1, 'ink'); for (const s of [-1, 1]) l.box(x + s * g - 1, y, 3, 2, 'ink').dot(x + s * g - 1, y, 'white', 0); }),
  visor: (p, x, y, g) => p.part((l) => l.box(x - g - 2, y - 1, g * 2 + 5, 3, 'teal')).mark((l) => l.box(x - g - 1, y - 1, 2, 1, 'white', 0)),
  monocle: (p, x, y, g) => p.mark((l) => { for (const [i, j] of [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-1, 2], [0, 2], [1, 2], [-2, 1], [2, 1], [2, 3], [2, 4]]) l.dot(x + g + i, y + j, 'gold', 2); }),
  patch: (p, x, y, g) => p.mark((l) => l.box(x + g - 1, y - 1, 3, 3, 'ink').line(x - g - 2, y - 3, x + g, y - 1, 'ink')),
};

// ---------- Faces ----------
const EYES = {
  dot: (l, x, y) => l.box(x, y, 1, 2, 'E'), tall: (l, x, y) => l.box(x, y - 1, 1, 3, 'E'), happy: (l, x, y) => l.dot(x - 1, y + 1, 'E').dot(x, y, 'E').dot(x + 1, y + 1, 'E'),
  sleepy: (l, x, y) => l.box(x - 1, y + 1, 3, 1, 'E'), wide: (l, x, y) => l.box(x - 1, y - 1, 2, 3, 'E').dot(x - 1, y - 1, 'white', 0), closed: (l, x, y) => l.dot(x - 1, y, 'E').dot(x, y + 1, 'E').dot(x + 1, y, 'E'),
  wink: (l, x, y, s) => (s > 0 ? EYES.sleepy(l, x, y) : EYES.dot(l, x, y)), cross: (l, x, y) => l.dot(x - 1, y - 1, 'E').dot(x + 1, y - 1, 'E').dot(x, y, 'E').dot(x - 1, y + 1, 'E').dot(x + 1, y + 1, 'E'),
};
const MOUTHS = {
  smile: (l, x, y) => l.dot(x - 1, y, 'E').dot(x, y + 1, 'E').dot(x + 1, y, 'E'), grin: (l, x, y) => l.dot(x - 2, y, 'E').box(x - 1, y + 1, 3, 1, 'E').dot(x + 2, y, 'E'), oh: (l, x, y) => l.box(x, y, 1, 2, 'E'), flat: (l, x, y) => l.box(x - 1, y, 3, 1, 'E'),
  cat: (l, x, y) => l.dot(x - 2, y, 'E').dot(x - 1, y + 1, 'E').dot(x, y, 'E').dot(x + 1, y + 1, 'E').dot(x + 2, y, 'E'), tongue: (l, x, y) => l.box(x - 1, y, 3, 1, 'E').dot(x + 1, y + 1, 'red', 0), teeth: (l, x, y) => l.box(x - 1, y, 3, 1, 'E').dot(x, y + 1, 'white', 0),
};

// ---------- Names ----------
const WORDS = {
  santa: 'Festive', beanie: 'Cozy', crown: 'Royal', party: 'Party', top: 'Dapper', bow: 'Fancy', sprout: 'Budding', halo: 'Angelic', phones: 'Lo-fi', wizard: 'Wizard', propeller: 'Dizzy', snow: 'Snowy', flower: 'Blooming',
  scarf: 'Snug', wrap: 'Bundled', bowtie: 'Polite', bell: 'Jingling', tie: 'Office', round: 'Bookish', shades: 'Cool', visor: 'Future', monocle: 'Posh', patch: 'Pirate',
  happy: 'Jolly', sleepy: 'Sleepy', wide: 'Curious', closed: 'Dreamy', wink: 'Cheeky', cross: 'Overworked', tongue: 'Silly', oh: 'Surprised', stripes: 'Stripy', spots: 'Dotty', patchy: 'Patchy',
};
const PLAIN = ['Lucky', 'Little', 'Brave', 'Merry', 'Gentle', 'Humble', 'Tiny', 'Hearty', 'Kindly', 'Bright', 'Homemade', 'Wandering'];

/** Everything about a gift that isn't pixels. */
function traitsFor(seed) {
  const r = random(seed), roll = r.next(), rarity = roll < 0.04 ? 'special' : roll < 0.2 ? 'rare' : 'common', fancy = rarity === 'common' ? 0 : 0.3;
  const table = rarity === 'rare' ? RARE : PALETTES;
  const t = {
    kind: r.pick(KIND_NAMES), rarity, shape: [0, 0, 0].map(() => r.pick([0, 1, 2])), palette: r.pick(Object.keys(table)), theme: r.pick(Object.keys(SPECIAL)),
    pattern: r.chance(0.55) ? 'plain' : r.pick(Object.keys(PATTERN)), hat: r.chance(0.52 + fancy) ? r.pick(Object.keys(HATS)) : null, neck: r.chance(0.42 + fancy) ? r.pick(Object.keys(NECKS)) : null,
    glasses: r.chance(0.14 + fancy / 2) ? r.pick(Object.keys(GLASSES)) : null, eyes: r.pick(['dot', 'dot', 'tall', 'happy', 'happy', 'sleepy', 'wide', 'wide', 'closed', 'wink', 'cross']), mouth: r.pick(['smile', 'smile', 'grin', 'oh', 'flat', 'cat', 'tongue', 'teeth']),
    blush: r.chance(0.45), dna: Array.from({ length: 10 }, () => Math.floor(r.next() * 256)),
  };
  const usual = r.chance(0.5) && NATURAL[t.kind];
  if (usual && rarity === 'common') t.palette = r.pick(usual);
  if (rarity !== 'special') t.theme = null;
  t.word = [r.next(), r.next()];
  return t;
}

function paint(t) {
  const p = new Pen(t), at = KINDS[t.kind](p, t), used = { noun: at.noun }, dark = ['navy', 'coal', 'purple', 'brown', 'green', 'blue', 'teal'], colors = (t.rarity === 'rare' ? RARE : PALETTES)[t.palette];
  if (at.wantsHat && !t.hat) t.hat = ['top', 'beanie', 'santa', 'bow', 'sprout'][t.dna[0] % 5];
  if (t.neck && at.neck) { NECKS[t.neck](p, ...at.neck); used.neck = t.neck; }
  if (at.face) {
    const [x, y, gap] = at.face, eyes = at.eyes && !at.eyes.includes(t.eyes) ? 'dot' : t.eyes, mouth = at.mouths && !at.mouths.includes(t.mouth) ? at.mouths[0] : t.mouth;
    const on = p.out.at(x + gap, y)?.[0], skin = { A: colors[0], B: colors[1], C: colors[2] }[on] ?? on, glow = at.screen || dark.includes(skin);
    p.mark((l) => { for (const s of [-1, 1]) EYES[eyes](l, x + s * gap, y, s); if (at.mouth !== false) MOUTHS[mouth](l, x, y + (at.mouthAt ?? 3)); if (t.blush && at.mouth !== false) for (const s of [-1, 1]) l.dot(x + s * (gap + 2), y + 2, 'pink', 1).dot(x + s * (gap + 1), y + 2, 'pink', 1); });
    used.eyes = eyes; if (at.mouth !== false) used.mouth = mouth;
    if (t.glasses && !at.screen && gap > 2) { GLASSES[t.glasses](p, x, y, gap); used.glasses = t.glasses; }
    // Faces on dark colours are light instead of ink.
    p.out.p = p.out.p.map((c) => (c?.[0] === 'E' ? [at.screen ? 'mint' : glow ? 'cream' : 'ink', glow ? 0 : 1] : c));
  }
  if (t.hat && at.top) { HATS[t.hat](p, ...at.top); used.hat = t.hat; }
  if (at.hole) { const [x, y, w, h] = at.hole; p.out.box(x, y, w, h, null); }
  return { p, used };
}
function bounds(l) {
  let x0 = 99, y0 = 99, x1 = -99, y1 = -99;
  l.p.forEach((c, i) => { if (c) { const x = (i % SIZE) - MID, y = Math.floor(i / SIZE) - MID; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  return { x0, y0, x1, y1 };
}
const light = (hex) => (parseInt(hex.slice(1, 3), 16) * 3 + parseInt(hex.slice(3, 5), 16) * 6 + parseInt(hex.slice(5, 7), 16)) / 2550;

/** seed → { seed, version, name, rarity, traits, pixels, ink }. `pixels` is WIDTH × HEIGHT colours or null. */
export function makeGift(seed) {
  const t = traitsFor(seed);
  let made, b;
  // If an outfit makes it too big for the tree, leave the extras in the box.
  for (const drop of [null, 'hat', 'neck', 'size']) { if (drop === 'size') t.shape[0] = 0; else if (drop) t[drop] = null; made = paint(t); b = bounds(made.p.out); if (b.x1 - b.x0 < WIDTH && b.y1 - b.y0 < HEIGHT - 2) break; }
  const { p, used } = made, [main, second, accent, color] = (t.rarity === 'rare' ? RARE : PALETTES)[t.palette], roles = { A: main, B: second, C: accent };
  const pixels = new Array(WIDTH * HEIGHT).fill(null), left = Math.round((b.x0 + b.x1) / 2) - WIDTH / 2;
  p.out.p.forEach((c, i) => {
    if (!c) return;
    const x = (i % SIZE) - MID - left, y = Math.floor(i / SIZE) - MID - b.y0 + 2;
    let hex = c[0] === 'ink' ? INK : COLORS[roles[c[0]] ?? c[0]][c[1] ?? 1];
    if (t.theme && hex !== INK) { const ramp = SPECIAL[t.theme][0]; hex = ramp[Math.min(4, Math.floor(light(hex) * 5))]; if (t.theme === 'galaxy' && (x * 7 + y * 13) % 29 === 0) hex = '#ffffff'; }
    if (x >= 0 && x < WIDTH && y < HEIGHT) pixels[y * WIDTH + x] = hex;
  });
  // The loop it hangs from.
  const mid = WIDTH / 2;
  let y = 0; while (y < HEIGHT && !pixels[y * WIDTH + mid]) y++;
  for (let k = 0; k < y; k++) pixels[k * WIDTH + mid] = COLORS.gold[k % 2 ? 2 : 1];
  const outfit = [used.hat, used.neck, used.glasses, used.eyes, used.mouth, t.pattern].map((k) => WORDS[k]).filter(Boolean);
  const word = t.theme ? SPECIAL[t.theme][1] : t.rarity === 'rare' ? color : [...outfit, ...outfit, color, PLAIN[Math.floor(t.word[0] * PLAIN.length)]][Math.floor(t.word[1] * (outfit.length * 2 + 2))];
  const { word: _, shape, dna, ...rest } = t;
  return {
    seed, version: VERSION, name: used.noun.startsWith(word) ? `Lucky ${used.noun}` : `${word} ${used.noun}`, rarity: t.rarity,
    traits: { ...rest, hat: used.hat ?? null, neck: used.neck ?? null, glasses: used.glasses ?? null, eyes: used.eyes ?? null, mouth: used.mouth ?? null, shape: shape.join('') },
    pixels, ink: pixels.map((c) => (!c ? '.' : c === INK ? '#' : 'o')).join(''),
  };
}
