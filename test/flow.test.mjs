// The whole path with the real bot, the real ledger (a git repository) and a stand-in for GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeGitHub } from '../scripts/dev.mjs';
import { claim } from '../scripts/gifts.mjs';
import { makeGift, WIDTH } from '../site/gift.js';
import { png } from '../scripts/png.mjs';

const note = (message) => JSON.stringify({ message });
async function hub(t) {
  const dir = await mkdtemp(join(tmpdir(), 'tree-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const gh = await fakeGitHub(dir, { bot: 0, deploy: 0 });
  return { ...gh, dir, data: async () => JSON.parse(await readFile(join(gh.out, 'data.json'), 'utf8')), record: (user) => JSON.parse(gh.show(`people/${user}.json`) ?? 'null') };
}

test('pull request → gift → merge → tree', { concurrency: true }, async (t) => {
  const gh = await hub(t), pr = await gh.open('alice', note('Merry Christmas'));
  assert.equal(gh.record('alice'), null, 'nothing is given before the bot has seen the pull request');
  await pr.done;
  const g = gh.record('alice'), [o] = (await gh.data()).ornaments;
  assert.equal(g.id, pr.number);
  assert.deepEqual([o.user, o.message, o.gift.id, o.gift.name], ['alice', 'Merry Christmas', g.id, g.name]);
  assert.deepEqual(gh.show(`png/${g.id}.png`), png(makeGift(g.seed).pixels, WIDTH), 'the seed redraws the stored picture');
  assert.deepEqual(await readFile(join(gh.out, 'gifts', `${g.id}.png`)), gh.show(`png/${g.id}.png`), 'the tree uses the stored picture');
});

test('a second pull request keeps the first gift', async (t) => {
  const gh = await hub(t);
  await (await gh.open('alice', note('One'))).done; const first = gh.record('alice');
  await (await gh.open('alice', note('Two'))).done;
  assert.deepEqual(gh.record('alice'), first);
  const { ornaments } = await gh.data();
  assert.equal(ornaments.length, 1); assert.equal(ornaments[0].message, 'Two');
});

test('a gift that is not merged is not on the tree', async (t) => {
  const gh = await hub(t);
  await claim({ remote: gh.remote, user: 'bob', pr: 7 }); await gh.publish();
  assert.ok(gh.record('bob'));
  assert.equal((await gh.data()).ornaments.length, 0);
  assert.ok(!existsSync(join(gh.out, 'gifts', '7.png')), 'and its picture is not published either');
});

test('a pull request the bot refuses gets no gift until it is fixed', async (t) => {
  const gh = await hub(t), pr = await gh.open('carol', note('see evil.com')); await pr.done;
  assert.equal(gh.record('carol'), null);
  gh.pulls[pr.number - 1].text = note('Happy holidays'); await gh.check(pr.number);
  assert.equal(gh.record('carol').id, pr.number);
  assert.equal((await gh.data()).ornaments.length, 1);
});

test('eight people at the same moment, one of them three times over', { timeout: 60000 }, async (t) => {
  const gh = await hub(t), ask = (user, pr) => claim({ remote: gh.remote, user, pr });
  const all = await Promise.all([...Array.from({ length: 7 }, (_, i) => ask(`user-${i}`, i + 1)), ask('zoe', 50), ask('zoe', 50), ask('zoe', 51)]);
  const zoe = all.slice(7);
  assert.equal(new Set(zoe.map((g) => g.seed)).size, 1);
  for (const key of ['id', 'seed']) assert.equal(new Set(all.map((g) => g[key])).size, 8, key);
  assert.equal(new Set(all.map((g) => makeGift(g.seed).ink)).size, 8);
  await assert.rejects(ask('mallory', zoe[0].id), /already belongs/);
});

test('if the ledger cannot be reached, nothing is given and trying again works', async (t) => {
  const gh = await hub(t);
  await assert.rejects(claim({ remote: join(gh.dir, 'nowhere.git'), user: 'dan', pr: 3 }));
  assert.equal(gh.record('dan'), null);
  assert.equal((await claim({ remote: gh.remote, user: 'dan', pr: 3 })).id, 3);
});

test('odd usernames never reach the file system', async (t) => {
  const gh = await hub(t);
  for (const user of ['../x', 'a/b', '-rf', '', 'A']) await assert.rejects(claim({ remote: gh.remote, user, pr: 1 }), /Bad username/);
});
