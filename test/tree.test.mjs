import test from 'node:test';
import assert from 'node:assert/strict';
import { checkOrnament } from '../site/rules.js';
import { treeFor } from '../site/tree.js';
import { WIDTH, HEIGHT } from '../site/gift.js';
import { parseBlocklist, run } from '../scripts/automerge.mjs';

const good = { message: 'Next year I write tests 👩‍💻' };
const REPO = 'acme/tree';

function fake({ files, content = JSON.stringify(good), pr = {}, comments = [], mergeFailures = 0, error = 405 } = {}) {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push({ method, path, body });
    if (/\/pulls\/7$/.test(path)) {
      return { state: 'open', draft: false, user: { login: 'Alice' }, head: { sha: 'HEAD1', repo: { full_name: 'alice/tree' } },
        base: { sha: 'BASE1', ref: 'main', repo: { default_branch: 'main' } }, ...pr };
    }
    if (path.includes('/compare/')) return { files: files ?? [{ filename: 'ornaments/alice.json', status: 'added', sha: 'B1' }] };
    if (path.includes('/git/blobs/')) return { size: Buffer.byteLength(content), content: Buffer.from(content).toString('base64') };
    if (path.endsWith('/merge') && mergeFailures-- > 0) throw Object.assign(new Error('not yet'), { status: error });
    if (method === 'GET' && path.includes('/comments')) return comments;
    return {};
  };
  const given = [];
  const give = async (user, id) => { given.push(user); calls.push({ method: 'GIVE', path: '' }); return { id, user, name: 'Lucky Duck' }; };
  const go = () => run(api, REPO, 7, ['casino'], { give, wait: async () => {} });
  return { go, calls, given, merge: () => calls.filter((c) => c.path.endsWith('/merge')), wrote: () => calls.filter((c) => c.method !== 'GET') };
}

test('valid ornament: merges the checked commit, then deploys and comments', async () => {
  const f = fake();
  assert.equal((await f.go()).action, 'merge');
  assert.equal(f.merge()[0].body.sha, 'HEAD1');
  assert.deepEqual(f.given, ['alice']);
  assert.match(f.calls.find((c) => c.path.endsWith('/comments') && c.method === 'POST').body.body, /Lucky Duck #007/);
  assert.ok(f.calls.some((c) => c.path.endsWith('/deploy.yml/dispatches')));
  assert.ok(f.calls.some((c) => c.method === 'POST' && c.path.endsWith('/comments')));
});

test('retries while GitHub is still computing mergeability', async () => {
  const f = fake({ mergeFailures: 2 });
  await f.go();
  assert.equal(f.merge().length, 3);
});

const refused = {
  "someone else's file": { files: [{ filename: 'ornaments/bob.json', status: 'modified', sha: 'B' }] },
  'an extra file': { files: [{ filename: 'ornaments/alice.json', status: 'added', sha: 'B' }, { filename: '.github/workflows/x.yml', status: 'added', sha: 'C' }] },
  'a rename': { files: [{ filename: 'ornaments/alice.json', status: 'renamed', sha: 'B' }] },
  'broken JSON': { content: '{' },
  'a huge file': { content: JSON.stringify({ ...good, message: 'x'.repeat(200000) }) },
};
for (const [name, options] of Object.entries(refused)) {
  test(`refuses ${name}`, async () => {
    const f = fake(options);
    assert.equal((await f.go()).action, 'reject');
    assert.equal(f.merge().length, 0);
    assert.equal(f.given.length, 0);
  });
}

test('the gift is recorded before the merge, and a failed merge keeps it', async () => {
  const f = fake({ mergeFailures: 1, error: 500 });
  await assert.rejects(f.go());
  assert.ok(f.calls.findIndex((c) => c.method === 'GIVE') < f.calls.findIndex((c) => c.path.endsWith('/merge')));
  assert.ok(!f.calls.some((c) => c.path.endsWith('/dispatches')));
});

test('re-running after a merge only starts the deploy', async () => {
  const f = fake({ pr: { merged: true, state: 'closed' } });
  assert.equal((await f.go()).action, 'deploy');
  assert.equal(f.given.length + f.merge().length, 0);
});

test('blocked words wait for a person', async () => {
  const f = fake({ content: JSON.stringify({ ...good, message: 'Best ＣＡＳＩＮＯ' }) });
  assert.equal((await f.go()).action, 'hold');
  assert.equal(f.merge().length, 0);
  assert.ok(f.calls.some((c) => c.path.endsWith('/labels')));
});

test('leaves code PRs, drafts and other branches alone', async () => {
  for (const o of [{ files: [{ filename: 'README.md', status: 'modified', sha: 'B' }] }, { pr: { draft: true } },
    { pr: { base: { sha: 'BASE1', ref: 'dev', repo: { default_branch: 'main' } } } }]) {
    const f = fake(o);
    assert.equal((await f.go()).action, 'ignore');
    assert.equal(f.wrote().length, 0);
  }
});

test('people can take down their own ornament', async () => {
  const f = fake({ files: [{ filename: 'ornaments/alice.json', status: 'removed', sha: 'B' }] });
  assert.equal((await f.go()).removed, true);
});

test('updates its earlier comment instead of adding another', async () => {
  const f = fake({ content: '{', comments: [{ id: 9, user: { type: 'Bot' }, body: '<!-- tree-bot -->\nold' }] });
  await f.go();
  assert.ok(f.calls.some((c) => c.method === 'PATCH' && c.path.endsWith('/comments/9')));
});

test('ornament rules', () => {
  assert.deepEqual(checkOrnament(good), []);
  for (const bad of [null, [], {}, { ...good, type: 'duck' }, { ...good, seed: '1' }, { ...good, extra: 1 },
    { ...good, message: ' ' }, { ...good, message: 'x'.repeat(10001) }, { ...good, message: 'see evil.com' },
    { ...good, message: 'hi @all' }, { ...good, message: 'a\nb' }, { ...good, message: 'a\u202eb' }]) {
    assert.notEqual(checkOrnament(bad).length, 0, JSON.stringify(bad));
  }
  assert.deepEqual(checkOrnament({ ...good, message: '🎄'.repeat(10000) }), []);
});

test('blocklist ignores comments and blanks', () => {
  assert.deepEqual(parseBlocklist('# note\n\n Casino \n'), ['casino']);
});

test('the tree grows without moving existing spots', () => {
  const small = treeFor(0).spots, large = treeFor(500).spots;
  assert.ok(large.length > 500);
  small.forEach((s, i) => assert.deepEqual(large[i], s));
});

test('gifts on the tree never overlap', () => {
  const { spots } = treeFor(300);
  for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(spots[i].x - spots[j].x) >= WIDTH || Math.abs(spots[i].y - spots[j].y) >= HEIGHT, `${i} and ${j}`);
});
