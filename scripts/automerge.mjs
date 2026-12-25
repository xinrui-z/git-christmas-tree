// Merge bot. Runs with write access, so it treats everything in a PR as data:
// it never checks out or executes PR code, and it only merges the exact commit it checked.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { checkOrnament, USERNAME } from '../site/rules.js';
import { BRANCH, claim } from './gifts.mjs';

const MARK = '<!-- tree-bot -->';
const MAX_BYTES = 100000; // the longest note, with room for emoji and escapes

/**
 * Who a pull request is for. The page's own (see worker/) come from a gift/<username> branch inside this
 * repository, which nobody without write access can create. Everyone else speaks only for themselves.
 */
export function owner(pr) {
  const { repo, ref } = pr.head, ours = repo?.full_name === pr.base.repo.full_name && ref?.startsWith('gift/');
  return { login: (ours ? ref.slice(5) : pr.user.login).toLowerCase(), ours };
}

/** Decide what to do with a PR. Pure apart from reading through `api`. */
export async function review(api, repo, pr, blocklist) {
  if (pr.state !== 'open' || pr.draft) return { action: 'ignore' };
  if (pr.base.ref !== pr.base.repo.default_branch) return { action: 'ignore' };

  // Comparing fixed commits, not "the PR", so a push during review cannot change the answer.
  const { files = [] } = await api('GET', `/repos/${repo}/compare/${pr.base.sha}...${pr.head.sha}`);
  if (!files.some((f) => f.filename.startsWith('ornaments/'))) return { action: 'ignore' };

  const { login } = owner(pr);
  const own = `ornaments/${login}.json`;
  const reject = (...errors) => ({ action: 'reject', errors });

  if (!USERNAME.test(login)) return { action: 'hold' };
  if (files.length !== 1 || files[0].filename !== own) {
    return reject(`Only change your own file: \`${own}\``);
  }
  const [file] = files;
  if (file.status === 'removed') return { action: 'merge', removed: true };
  if (!['added', 'modified'].includes(file.status)) {
    return reject('Add or edit your file directly instead of renaming one');
  }

  const blob = await api('GET', `/repos/${pr.head.repo?.full_name ?? repo}/git/blobs/${file.sha}`);
  if (blob.size > MAX_BYTES) return reject('The file is too large');
  let ornament;
  try {
    ornament = JSON.parse(Buffer.from(blob.content, 'base64').toString('utf8'));
  } catch {
    return reject('That is not valid JSON. Check for a missing quote or comma');
  }
  const errors = checkOrnament(ornament);
  if (errors.length) return reject(...errors);

  const text = ornament.message.normalize('NFKC').toLowerCase();
  if (blocklist.some((w) => text.includes(w))) return { action: 'hold', gift: true };
  return { action: 'merge', gift: true };
}

const tag = (id) => `#${String(id).padStart(3, '0')}`;
const show = (repo, g) => `Your gift is here! **${g.name} ${tag(g.id)}**\n\n<img src="https://raw.githubusercontent.com/${repo}/${BRANCH}/png/${g.id}-large.png" width="168" alt="${g.name}">\n\n`;
const TEXT = {
  merge: "It's going up on the tree now. Merry Christmas!",
  removed: 'Taken down.',
  hold: 'A maintainer needs to look at this one before it goes up.',
  reject: (errors) => `Something needs fixing. Push to this same branch, no need for a new PR. A maintainer will run the check again.\n\n${errors.map((e) => `- ${e}`).join('\n')}`,
};

/** `give(user, number)` returns the person's gift. It only runs once their pull request exists and passes the checks. */
export async function run(api, repo, number, blocklist, { give, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const pr = await api('GET', `/repos/${repo}/pulls/${number}`);
  // Merges made with GITHUB_TOKEN do not trigger push workflows, so start the deploy explicitly.
  const deploy = () => api('POST', `/repos/${repo}/actions/workflows/deploy.yml/dispatches`, { ref: pr.base.ref });
  if (pr.merged) { await deploy(); return { action: 'deploy' }; } // a re-run after the merge went through but the deploy did not
  const result = await review(api, repo, pr, blocklist);
  if (result.action === 'ignore') return result;

  const { login, ours } = owner(pr);
  // Before the merge, so a gift is never missing from a merged ornament. If the merge then fails,
  // the gift waits in the ledger and the next run finds the same one.
  if (result.gift) result.gift = await give(login, number);

  if (result.action === 'merge') {
    for (let attempt = 1; ; attempt++) {
      try {
        await api('PUT', `/repos/${repo}/pulls/${number}/merge`, {
          sha: pr.head.sha,
          // The page's commits are signed by the bot. Rebasing keeps that, so the token owner's email stays out of the history.
          ...(ours ? { merge_method: 'rebase' } : { merge_method: 'squash', commit_title: `${result.removed ? 'Take down' : 'Hang'} ${login}'s gift (#${number})`, commit_message: '' }),
        });
        break;
      } catch (e) {
        // 405 also means "mergeability still being computed" or "main just moved": both pass.
        if (e.status !== 405 || attempt === 5) throw e;
        await wait(attempt * 2000);
      }
    }
    await deploy();
    if (ours) await api('DELETE', `/repos/${repo}/git/refs/heads/gift/${login}`).catch(() => {}); // tidy up; the worker copes if it stays
  }
  if (result.action === 'hold') await api('POST', `/repos/${repo}/issues/${number}/labels`, { labels: ['needs-review'] });

  const body = `${MARK}\n${result.gift ? show(repo, result.gift) : ''}${result.action === 'reject' ? TEXT.reject(result.errors) : result.removed ? TEXT.removed : TEXT[result.action]}`;
  const comments = await api('GET', `/repos/${repo}/issues/${number}/comments?per_page=100`);
  const mine = comments.find((c) => c.user.type === 'Bot' && c.body.startsWith(MARK));
  if (mine) await api('PATCH', `/repos/${repo}/issues/comments/${mine.id}`, { body });
  else await api('POST', `/repos/${repo}/issues/${number}/comments`, { body });
  return result;
}

export function parseBlocklist(text) {
  return text.split('\n').map((l) => l.trim().normalize('NFKC').toLowerCase()).filter((l) => l && !l.startsWith('#'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER } = process.env;
  const api = async (method, path, body) => {
    const res = await fetch(`https://api.github.com${path}`, {
      method,
      headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
      body: body && JSON.stringify(body),
    });
    if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status} ${await res.text()}`), { status: res.status });
    return res.status === 204 ? null : res.json();
  };
  const blocklist = parseBlocklist(await readFile(new URL('../config/blocklist.txt', import.meta.url), 'utf8'));
  const remote = `https://github.com/${GITHUB_REPOSITORY}.git`;
  const result = await run(api, GITHUB_REPOSITORY, Number(PR_NUMBER), blocklist, { give: (user, pr) => claim({ remote, token: GITHUB_TOKEN, user, pr }) });
  console.log(JSON.stringify(result));
  if (result.action === 'reject') process.exitCode = 1;
}
