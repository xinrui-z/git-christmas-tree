import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { HEIGHT, KIND_NAMES, WIDTH, makeGift } from '../site/gift.js';
import { choose } from '../scripts/gifts.mjs';
import { png } from '../scripts/png.mjs';

const many = Array.from({ length: 3000 }, (_, i) => makeGift(`t${i}`));

test('the same seed always gives the same gift', () => {
  assert.deepEqual(makeGift('abc'), makeGift('abc'));
  // If this fails you changed how gifts look: raise VERSION, then update the hash.
  const hash = createHash('sha256').update(JSON.stringify(many.slice(0, 200).map((g) => g.pixels))).digest('hex').slice(0, 16);
  assert.equal(hash, 'b814413c4154256a');
});

test('every gift fits, hangs from its loop and has a name', () => {
  for (const g of many) {
    assert.equal(g.pixels.length, WIDTH * HEIGHT);
    assert.ok(g.pixels[WIDTH / 2], g.seed);
    assert.ok(g.pixels.filter(Boolean).length > 90, `${g.seed} is nearly empty`);
    assert.ok(g.pixels.every((c) => c === null || /^#[0-9a-f]{6}$/.test(c)), g.seed);
    assert.match(g.name, /^[A-Z][\w-]+( [A-Z][\w-]+)+$/, g.seed);
    // Nothing is cut off: the outline closes on both sides and at the bottom.
    for (let y = 2; y < HEIGHT; y++) for (const x of [0, WIDTH - 1]) assert.ok([null, '#1b1b1f'].includes(g.pixels[y * WIDTH + x]), `${g.seed} ${g.name} touches the side`);
    for (let x = 0; x < WIDTH; x++) assert.ok([null, '#1b1b1f'].includes(g.pixels[(HEIGHT - 1) * WIDTH + x]), `${g.seed} ${g.name} touches the bottom`);
  }
});

test('all kinds and rarities turn up', () => {
  assert.equal(new Set(many.map((g) => g.traits.kind)).size, KIND_NAMES.length);
  const share = (r) => many.filter((g) => g.rarity === r).length / many.length;
  assert.ok(share('common') > 0.7 && share('rare') > 0.1 && share('special') > 0.02 && share('special') < 0.08);
});

test('100 gifts: no two share a drawing or a name, and no kind takes over', () => {
  let n = 0; const given = [];
  for (let i = 0; i < 100; i++) given.push(choose(given, () => `s${n++}`));
  assert.equal(new Set(given.map((g) => g.ink)).size, 100);
  assert.equal(new Set(given.map((g) => g.name)).size, 100);
  const kinds = {}; for (const g of given) kinds[g.traits.kind] = (kinds[g.traits.kind] ?? 0) + 1;
  assert.ok(Object.keys(kinds).length > 25 && Math.max(...Object.values(kinds)) <= 7, JSON.stringify(kinds));
});

test('a repeated seed or drawing is never handed out again', () => {
  const [a] = many, seeds = ['t0', 't0', 'fresh-1', 't0', ...Array.from({ length: 5000 }, (_, i) => `f${i}`)];
  assert.notEqual(choose([a], () => seeds.shift()).ink, a.ink);
  assert.throws(() => choose([a], () => 't0'));
});

test('PNG files hold exactly the pixels that were drawn', () => {
  const g = many[1], file = png(g.pixels, WIDTH, 2), size = file.readUInt32BE(33);
  assert.equal(file.toString('latin1', 1, 4), 'PNG');
  assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [WIDTH * 2, HEIGHT * 2]);
  const raw = inflateSync(file.subarray(41, 41 + size)), row = WIDTH * 2 * 4 + 1;
  g.pixels.forEach((c, i) => {
    const at = (Math.floor(i / WIDTH) * 2 + 1) * row + 1 + ((i % WIDTH) * 2 + 1) * 4;
    assert.equal(raw.toString('hex', at, at + 4), c ? `${c.slice(1)}ff` : '00000000');
  });
});
