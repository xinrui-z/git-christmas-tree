// Opens the pull request for you, so nobody has to leave the page. Runs on Cloudflare Workers.
// It only opens pull requests. Checking, gifts and merging stay with the bot in GitHub Actions.
import { checkOrnament, USERNAME } from '../site/rules.js';

export const PREFIX = 'gift/'; // the bot trusts branches with this name, because only people with write access can make them
const BOT = { name: 'tree-bot', email: '41898282+github-actions[bot]@users.noreply.github.com' };

const github = (env) => async (method, path, body) => {
  const res = await fetch(`https://api.github.com${path}`, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000),
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'tree-worker' },
  });
  if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status}`), { status: res.status });
  return res.status === 204 ? null : res.json();
};
const base64 = (text) => { let s = ''; for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b); return btoa(s); };
const no = (status, error) => ({ status, body: { error } });

/**
 * One branch per username, so asking twice finds the pull request that is already there.
 * Every step can be repeated: if it stops halfway, the next try carries on.
 */
export async function submit(input, { REPO, BRANCH = 'main' }, api) {
  const user = typeof input?.user === 'string' ? input.user.trim().replace(/^@/, '').toLowerCase() : '';
  const message = typeof input?.message === 'string' ? input.message.trim() : '', problem = checkOrnament({ message })[0];
  if (problem) return no(400, problem);
  if (!USERNAME.test(user)) return no(400, "That username doesn't look right");

  const repo = `/repos/${REPO}`, head = `${PREFIX}${user}`, file = `${repo}/contents/ornaments/${user}.json`;
  const unless = (...codes) => (e) => { if (codes.includes(e.status)) return null; throw e; };
  const pulls = () => api('GET', `${repo}/pulls?state=all&sort=created&direction=desc&per_page=10&head=${encodeURIComponent(`${REPO.split('/')[0]}:${head}`)}`);

  const [person, hung] = await Promise.all([api('GET', `/users/${user}`).catch(unless(404)), api('GET', `${file}?ref=${BRANCH}`).catch(unless(404))]);
  if (person?.type !== 'User') return no(400, "There's no GitHub user with that name");
  if (hung) return no(409, `@${user} is already on the tree. It's one gift each.`);

  const { object } = await api('GET', `${repo}/git/ref/heads/${BRANCH}`);
  const made = await api('POST', `${repo}/git/refs`, { ref: `refs/heads/${head}`, sha: object.sha }).catch(unless(422));
  if (!made) {
    const [latest] = await pulls();
    if (latest?.state === 'open') return { status: 200, body: { pr: latest.number } };
    if (latest && !latest.merged_at) return no(409, 'That one was turned down');
    // Left over from a gift that has since been taken down.
    if (latest) await api('PATCH', `${repo}/git/refs/heads/${head}`, { sha: object.sha, force: true });
  }
  // 409 and 422: the file is already on the branch, from an earlier try or the same person a moment ago.
  await api('PUT', file, { branch: head, message: `Hang ${user}'s gift`, content: base64(`${JSON.stringify({ message }, null, 2)}\n`), author: BOT, committer: BOT }).catch(unless(409, 422));
  const pr = await api('POST', `${repo}/pulls`, { head, base: BRANCH, title: `Hang ${user}'s gift`, body: 'Sent from the tree.' }).catch(unless(422)) ?? (await pulls()).find((p) => p.state === 'open');
  if (!pr) throw new Error('GitHub did not open the pull request');
  return { status: 200, body: { pr: pr.number } };
}

export async function handle(request, env, api = github(env)) {
  const headers = { 'access-control-allow-origin': env.ORIGIN, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', 'cache-control': 'no-store', vary: 'Origin' };
  const reply = ({ status, body }) => Response.json(body, { status, headers });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(no(405, 'Nothing here'));
  if (request.headers.get('origin') !== env.ORIGIN) return reply(no(403, 'Please submit from the tree'));
  if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success) return reply(no(429, 'Too many tries. Wait a minute.'));
  try {
    const text = await request.text(); let input;
    try { if (text.length > 50000) throw 0; input = JSON.parse(text); } catch { return reply(no(400, "That didn't come through right")); }
    return reply(await submit(input, env, api));
  } catch (e) {
    console.error(e.message);
    return reply(no(503, [403, 429].includes(e.status) ? 'Lots of people are here right now. Try again in a few minutes.' : "GitHub isn't answering. Try again in a minute."));
  }
}

export default { fetch: (request, env) => handle(request, env) };
