// The worker's real code against the stand-in for GitHub, with the real bot behind it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeGitHub } from '../scripts/dev.mjs';
import { owner } from '../scripts/automerge.mjs';
import { handle, submit } from '../worker/index.js';

const ENV = { REPO: 'local/tree', ORIGIN: 'https://tree.example' };
async function hub(t, options) {
  const dir = await mkdtemp(join(tmpdir(), 'worker-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const gh = await fakeGitHub(dir, { bot: 0, deploy: 0, ...options });
  return { ...gh, send: (user, message = 'Merry Christmas', api = gh.api) => submit({ user, message }, ENV, api), data: async () => JSON.parse(await readFile(join(gh.out, 'data.json'), 'utf8')).ornaments };
}
const post = (body, { origin = ENV.ORIGIN, method = 'POST' } = {}) => new Request('https://worker.example/', { method, headers: { origin }, ...(method === 'POST' && { body }) });

test('one request from the page ends with a gift on the tree', async (t) => {
  const gh = await hub(t), r = await gh.send(' @Alice ', ' 圣诞快乐 🎄 ');
  assert.deepEqual(r, { status: 200, body: { pr: 1 } }); await gh.idle();
  const [o] = await gh.data();
  assert.deepEqual([o.user, o.message, o.gift.id], ['alice', '圣诞快乐 🎄', 1]);
  assert.equal(gh.branches.size, 0, 'the branch is tidied up');
  assert.equal((await gh.send('alice')).status, 409, 'one gift each');
});

test('a very long note arrives whole, quickly', async (t) => {
  const gh = await hub(t);
  for (const [user, message] of [['long', '圣诞快乐 🎄 "hi" \\ '.repeat(600).trim()], ['emoji', '🎄'.repeat(10000)], ['dashes', 'a-'.repeat(5000)]]) {
    const start = performance.now(), body = JSON.stringify({ user, message }); assert.ok(body.length <= 50000, `${user} ${body.length}`);
    const r = await handle(post(body), ENV, gh.api); assert.equal(r.status, 200, await r.text()); assert.ok(performance.now() - start < 500);
    await gh.idle(); assert.equal((await gh.data()).find((o) => o.user === user).message, message);
  }
});

test('sending twice, or five times at once, opens one pull request', async (t) => {
  const gh = await hub(t, { bot: 150 });
  const all = await Promise.all(Array.from({ length: 5 }, (_, i) => gh.send('bob', `Try ${i}`)));
  assert.ok(all.every((r) => r.body.pr === 1), JSON.stringify(all));
  assert.equal((await gh.send('bob')).body.pr, 1);
  await gh.idle(); assert.equal(gh.pulls.length, 1); assert.equal((await gh.data()).length, 1);
});

for (const step of ['PUT', 'POST /pulls']) {
  test(`if GitHub fails at ${step}, the next try carries on`, async (t) => {
    const gh = await hub(t); let broken = true;
    const flaky = async (method, path, body) => { if (broken && `${method} ${path}`.match(step === 'PUT' ? /^PUT/ : /^POST .*\/pulls$/)) throw Object.assign(new Error('down'), { status: 502 }); return gh.api(method, path, body); };
    await assert.rejects(gh.send('carol', 'Hello', flaky)); assert.equal(gh.pulls.length, 0);
    broken = false; assert.equal((await gh.send('carol', 'Hello', flaky)).body.pr, 1);
    await gh.idle(); assert.equal((await gh.data())[0].message, 'Hello');
  });
}

test('turned down stays turned down, taken down can come back with the same gift', async (t) => {
  const gh = await hub(t);
  gh.open('dan', '{"message":"see evil.com"}', true); gh.branches.set('gift/dan', 'x'); await gh.idle(); gh.pulls[0].closed = true;
  assert.equal((await gh.send('dan')).status, 409);
  await gh.send('eve'); await gh.idle(); const first = gh.show('people/eve.json').toString();
  await rm(join(gh.ornaments, 'eve.json')); gh.branches.set('gift/eve', 'left over');
  assert.equal((await gh.send('eve', 'Back again')).status, 200); await gh.idle();
  assert.equal(gh.show('people/eve.json').toString(), first);
  assert.ok(existsSync(join(gh.ornaments, 'eve.json')));
});

test('bad input never reaches GitHub, and made-up accounts are refused', async (t) => {
  const gh = await hub(t), quiet = () => assert.fail('asked GitHub');
  for (const [user, message] of [['a', ''], ['a', 'x'.repeat(10001)], ['a', 'evil.com'], ['../x', 'hi'], ['', 'hi'], [{}, 'hi'], ['a', ['hi']]]) assert.equal((await submit({ user, message }, ENV, quiet)).status, 400, JSON.stringify([user, message]));
  assert.equal((await submit(null, ENV, quiet)).status, 400);
  assert.equal((await gh.send('nobody-1')).status, 400); assert.equal(gh.pulls.length, 0);
});

test('the door: other sites, junk, floods and outages', async () => {
  const down = (status) => async () => { throw Object.assign(new Error('x'), { status }); }, good = '{"user":"a","message":"hi"}', quiet = () => assert.fail('asked GitHub');
  assert.equal((await handle(post(null, { method: 'OPTIONS' }), ENV, quiet)).status, 204);
  assert.equal((await handle(post(null, { method: 'GET' }), ENV, quiet)).status, 405);
  assert.equal((await handle(post(good, { origin: 'https://other.example' }), ENV, quiet)).status, 403);
  for (const junk of ['{', 'x'.repeat(60000)]) assert.equal((await handle(post(junk), ENV, quiet)).status, 400);
  assert.equal((await handle(post(good), { ...ENV, LIMIT: { limit: async () => ({ success: false }) } }, quiet)).status, 429);
  const { error } = console; console.error = () => {};
  try { for (const s of [403, 500]) { const r = await handle(post(good), ENV, down(s)); assert.equal(r.status, 503); assert.equal(r.headers.get('access-control-allow-origin'), ENV.ORIGIN); assert.ok((await r.json()).error); } } finally { console.error = error; }
});

test('only branches inside the repository can speak for someone else', () => {
  const pr = (repo, ref) => ({ user: { login: 'Mallory' }, head: { ref, repo: repo && { full_name: repo } }, base: { repo: { full_name: 'local/tree' } } });
  assert.deepEqual(owner(pr('local/tree', 'gift/alice')), { login: 'alice', ours: true });
  for (const p of [pr('mallory/tree', 'gift/alice'), pr(null, 'gift/alice'), pr('local/tree', 'patch-1')]) assert.equal(owner(p).login, 'mallory');
});
