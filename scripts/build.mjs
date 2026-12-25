// Copies the site to dist/ and collects every hung ornament, with its gift, into dist/data.json.
// An ornament is on the tree only if its file has been merged; the ledger alone is not enough.
import { cp, lstat, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkOrnament, USERNAME } from '../site/rules.js';
import { BRANCH, readLedger } from './gifts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

export async function build({ ornaments: from, ledger, out, hungAt, meta }) {
  const gifts = new Map((await readLedger(ledger)).map((g) => [g.user, g])), ornaments = [];
  await rm(out, { recursive: true, force: true });
  await cp(join(root, 'site'), out, { recursive: true });
  await mkdir(join(out, 'gifts'), { recursive: true });
  for (const file of (await readdir(from)).filter((f) => f.endsWith('.json')).sort()) {
    const user = file.slice(0, -5), path = join(from, file);
    try {
      if (!USERNAME.test(user) || !(await lstat(path)).isFile()) throw new Error('bad file');
      const o = JSON.parse(await readFile(path, 'utf8')), errors = checkOrnament(o), gift = gifts.get(user);
      if (errors.length) throw new Error(errors.join('; '));
      if (!gift) throw new Error('no gift in the ledger. Re-run "Hang ornament" for this pull request');
      for (const size of ['', '-large']) await cp(join(ledger, 'png', `${gift.id}${size}.png`), join(out, 'gifts', `${gift.id}${size}.png`));
      ornaments.push({ user, message: o.message, at: hungAt.get(file) ?? null, gift: { id: gift.id, name: gift.name, rarity: gift.rarity } });
    } catch (e) { console.warn(`Skipped ${file}: ${e.message}`); }
  }
  // Oldest first, so an ornament keeps its spot as more arrive.
  ornaments.sort((a, b) => (Date.parse(a.at) || Infinity) - (Date.parse(b.at) || Infinity) || a.gift.id - b.gift.id);
  await writeFile(join(out, 'data.json'), JSON.stringify({ ...meta, ornaments }));
  return ornaments.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hungAt = new Map(), ledger = await mkdtemp(join(tmpdir(), 'ledger-'));
  const git = (args, options) => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28, ...options });
  try {
    let date;
    for (const line of git(['log', '--reverse', '--diff-filter=A', '--format=@%cI', '--name-only', '--', 'ornaments'], { encoding: 'utf8' }).split('\n')) {
      if (line.startsWith('@')) date = line.slice(1); else if (line) hungAt.set(line.split('/').pop(), date);
    }
  } catch { /* not a git repository yet */ }
  try { execFileSync('tar', ['-x', '-C', ledger], { input: git(['archive', `refs/remotes/origin/${BRANCH}`]) }); } catch { /* nobody has a gift yet */ }
  const n = await build({ ornaments: join(root, 'ornaments'), ledger, out: join(root, 'dist'), hungAt, meta: { repo: process.env.GITHUB_REPOSITORY ?? null, submit: process.env.SUBMIT_URL || null } });
  await rm(ledger, { recursive: true, force: true });
  console.log(`Built the tree with ${n} ornaments`);
}
