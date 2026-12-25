// The gift ledger: a separate `gifts` branch holding every gift that has been given.
//   people/<username>.json   id, seed, name, traits and the pull request it came with
//   png/<id>.png             the picture (and <id>-large.png, ten times the size)
//
// Each gift is one commit, pushed without force. Git refuses a push made from an out-of-date
// copy, so when two people arrive at once one of them starts again and sees the other's gift.
// That is what keeps gifts unique; there is no database.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { makeGift, WIDTH } from '../site/gift.js';
import { USERNAME } from '../site/rules.js';
import { png } from './png.mjs';

export const BRANCH = 'gifts';
const exec = promisify(execFile);

export async function readLedger(dir) {
  const files = await readdir(join(dir, 'people')).catch(() => []);
  return Promise.all(files.filter((f) => f.endsWith('.json')).map(async (f) => JSON.parse(await readFile(join(dir, 'people', f), 'utf8'))));
}

const difference = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
/**
 * Draws a few candidates and keeps the one least like anything already given.
 * Two gifts never share a seed or a line drawing, so nobody gets a recoloured copy.
 */
export function choose(given, seeds = () => randomBytes(8).toString('hex')) {
  const past = given.map((g) => makeGift(g.seed)), used = new Set(given.map((g) => g.seed)), inks = new Set(past.map((g) => g.ink)), names = new Set(given.map((g) => g.name));
  const kinds = {}; for (const g of past) kinds[g.traits.kind] = (kinds[g.traits.kind] ?? 0) + 1;
  let best, top = -Infinity, rarity;
  for (let tries = 0, found = 0; found < 12 && tries < 5000; tries++) {
    const seed = seeds(); if (used.has(seed)) continue;
    const gift = makeGift(seed); rarity ??= gift.rarity; // the first draw settles it, so choosing doesn't skew the odds
    if (gift.rarity !== rarity || inks.has(gift.ink)) continue;
    found++;
    const twins = past.filter((g) => g.traits.kind === gift.traits.kind);
    const score = Math.min(300, ...twins.map((g) => difference(g.ink, gift.ink))) - 90 * (kinds[gift.traits.kind] ?? 0) / (past.length / 32 + 1) - (names.has(gift.name) ? 500 : 0);
    if (score > top) { top = score; best = gift; }
  }
  if (!best) throw new Error('Could not find a gift that has not been given yet');
  return best;
}

/** Gives `user` a gift, or returns the one they already have. Safe to call again and to run in parallel. */
export async function claim({ remote, token, user, pr, now = () => new Date().toISOString(), tries = 25 }) {
  if (!USERNAME.test(user) || !Number.isInteger(pr)) throw new Error('Bad username or pull request number');
  const dir = await mkdtemp(join(tmpdir(), 'gifts-'));
  // The token goes through the environment so it never shows up in a command line or a log.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', ...(token && { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.extraHeader', GIT_CONFIG_VALUE_0: `Authorization: Basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}` }) };
  const git = async (...args) => (await exec('git', ['-c', 'user.name=tree-bot', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, env })).stdout.trim();
  try {
    await git('init', '-q', '-b', BRANCH);
    for (let attempt = 1; ; attempt++) {
      const exists = await git('ls-remote', remote, `refs/heads/${BRANCH}`);
      if (exists) { await git('fetch', '-q', '--depth=1', remote, `refs/heads/${BRANCH}`); await git('reset', '-q', '--hard', 'FETCH_HEAD'); await git('clean', '-fdq'); }
      const given = await readLedger(dir), mine = given.find((g) => g.user === user);
      if (mine) return mine;
      if (given.some((g) => g.id === pr)) throw new Error(`Gift #${pr} already belongs to someone else`);
      const { pixels, ink, ...gift } = choose(given), record = { id: pr, user, ...gift, given: now() };
      await mkdir(join(dir, 'people'), { recursive: true }); await mkdir(join(dir, 'png'), { recursive: true });
      await writeFile(join(dir, 'people', `${user}.json`), `${JSON.stringify(record, null, 2)}\n`);
      await writeFile(join(dir, 'png', `${pr}.png`), png(pixels, WIDTH)); await writeFile(join(dir, 'png', `${pr}-large.png`), png(pixels, WIDTH, 10));
      await git('add', '-A'); await git('commit', '-q', '-m', `${gift.name} for ${user} (#${pr})`);
      try { await git('push', '-q', remote, `HEAD:refs/heads/${BRANCH}`); return record; }
      catch (e) {
        if (attempt === tries) throw e;
        // Someone else got in first, or the network hiccuped. Drop this gift and look again.
        await rm(join(dir, 'people'), { recursive: true, force: true }); await rm(join(dir, 'png'), { recursive: true, force: true });
        if (!exists) { await git('update-ref', '-d', `refs/heads/${BRANCH}`); await git('read-tree', '--empty'); }
        await new Promise((r) => setTimeout(r, 40 * attempt + Math.random() * 200));
      }
    }
  } finally { await rm(dir, { recursive: true, force: true }); }
}
