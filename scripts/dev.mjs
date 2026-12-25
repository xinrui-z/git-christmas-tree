// Runs the whole thing on your machine: the page, the real worker, the real merge bot and the
// real gift ledger, with a small stand-in where GitHub would be. Everything it makes goes in .dev/.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseBlocklist, run } from './automerge.mjs';
import { build } from './build.mjs';
import { claim } from './gifts.mjs';
import { handle } from '../worker/index.js';

const root = fileURLToPath(new URL('../', import.meta.url)), REPO = 'local/tree';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The few parts of GitHub this project uses. `dir` holds its state; the ledger is a real git repository. */
export async function fakeGitHub(dir, { bot = 3000, deploy = 3000 } = {}) {
  const remote = join(dir, 'ledger.git'), ornaments = join(dir, 'ornaments'), out = join(dir, 'dist'), store = join(dir, 'pulls.json');
  await mkdir(ornaments, { recursive: true });
  if (!existsSync(remote)) execFileSync('git', ['init', '-q', '--bare', remote]);
  const pulls = existsSync(store) ? JSON.parse(await readFile(store, 'utf8')) : [], save = () => writeFile(store, JSON.stringify(pulls));
  const branches = new Map(pulls.filter((p) => p.ours && !p.merged).map((p) => [`gift/${p.user}`, p.text])), running = [];
  const blocklist = parseBlocklist(await readFile(join(root, 'config/blocklist.txt'), 'utf8'));
  const show = (path) => { try { return execFileSync('git', ['-C', remote, 'show', `gifts:${path}`], { stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
  const view = (p) => ({
    number: p.number, state: p.merged || p.closed ? 'closed' : 'open', merged: Boolean(p.merged), merged_at: p.merged, draft: false, user: { login: p.ours ? 'tree-owner' : p.user },
    head: { sha: `head${p.number}`, ref: p.ours ? `gift/${p.user}` : 'patch-1', repo: { full_name: p.ours ? REPO : `${p.user}/tree` } }, base: { sha: 'base', ref: 'main', repo: { full_name: REPO, default_branch: 'main' } },
  });
  async function publish() {
    const ledger = await mkdtemp(join(tmpdir(), 'dev-'));
    try { execFileSync('tar', ['-x', '-C', ledger], { input: execFileSync('git', ['-C', remote, 'archive', 'gifts'], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }) }); } catch { /* empty */ }
    await build({ ornaments, ledger, out, hungAt: new Map(pulls.filter((p) => p.merged).map((p) => [`${p.user}.json`, p.merged])), meta: { repo: REPO, submit: '/submit', api: '/api', raw: '/raw', web: '/web' } });
    await rm(ledger, { recursive: true, force: true });
  }
  const fail = (status) => { throw Object.assign(new Error(`GitHub said ${status}`), { status }); };
  const api = async (method, path, body) => {
    let m; const is = (verb, pattern) => method === verb && (m = path.match(pattern));
    const n = Number(path.match(/\/(?:pulls|issues)\/(\d+)/)?.[1] ?? path.match(/head(\d+)|blobs\/(\d+)/)?.slice(1).find(Boolean)), p = pulls.find((x) => x.number === n);
    // What the worker asks for
    if (is('GET', /^\/users\/(.+)$/)) return m[1].startsWith('nobody') ? fail(404) : { type: 'User' };
    if (is('GET', /\/contents\/ornaments\/(.+)\.json\?/)) return existsSync(join(ornaments, `${m[1]}.json`)) ? {} : fail(404);
    if (is('GET', /\/git\/ref\/heads\/main$/)) return { object: { sha: 'base' } };
    if (is('POST', /\/git\/refs$/)) { const name = body.ref.slice(11); if (branches.has(name)) fail(422); branches.set(name, null); return {}; }
    if (is('PATCH', /\/git\/refs\/heads\/(.+)$/)) { branches.set(m[1], null); return {}; }
    if (is('DELETE', /\/git\/refs\/heads\/(.+)$/)) { branches.delete(m[1]); return null; }
    if (is('PUT', /\/contents\/ornaments\/(.+)\.json$/)) { if (branches.get(body.branch)) fail(422); branches.set(body.branch, Buffer.from(body.content, 'base64').toString()); return {}; }
    if (is('GET', /\/pulls\?.*head=[^&]*%3A(.+)$/)) { const user = decodeURIComponent(m[1]).slice(5); return pulls.filter((x) => x.ours && x.user === user).map(view).reverse(); }
    if (is('POST', /\/pulls$/)) { const user = body.head.slice(5); if (pulls.some((x) => x.ours && x.user === user && !x.merged && !x.closed)) fail(422); return { number: open(user, branches.get(body.head), true).number }; }
    // What the bot asks for
    if (path.includes('/compare/')) return { files: [{ filename: `ornaments/${p.file ?? p.user}.json`, status: existsSync(join(ornaments, `${p.file ?? p.user}.json`)) ? 'modified' : 'added', sha: String(n) }] };
    if (path.includes('/git/blobs/')) return { size: Buffer.byteLength(p.text), content: Buffer.from(p.text).toString('base64') };
    if (path.endsWith('/merge')) { p.merged = new Date().toISOString(); await writeFile(join(ornaments, `${p.user}.json`), p.text); await save(); return {}; }
    if (path.endsWith('/dispatches')) { if (deploy) wait(deploy).then(publish); else await publish(); return null; }
    if (method === 'GET' && path.endsWith(`/pulls/${n}`)) return view(p);
    if (method === 'GET') return [];
    if (body?.body) { p.comment = body.body; await save(); }
    return {};
  };
  const check = async (number) => run(api, REPO, number, blocklist, { give: (user, pr) => claim({ remote, user, pr }), wait: async () => {} });
  /** Opens a pull request, then lets the bot look at it. */
  function open(user, text, ours = false) {
    const p = { number: pulls.length + 1, user, text, ours, merged: null }; pulls.push(p);
    const done = save().then(() => wait(bot)).then(() => check(p.number)); done.catch(() => {}); running.push(done); return { number: p.number, done };
  }
  if (!existsSync(join(out, 'data.json'))) await publish();
  return { api, open, check, publish, show, pulls, branches, view, out, remote, ornaments, idle: () => Promise.all(running) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const gh = await fakeGitHub(join(root, '.dev')); await gh.publish();
  createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost'), at = decodeURIComponent(url.pathname), send = (status, type, body) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
    try {
      let m;
      if (at === '/submit') { // the real worker code, talking to the stand-in
        let body = ''; for await (const c of req) body += c;
        const r = await handle(new Request('http://localhost/submit', { method: req.method, headers: { origin: req.headers.origin ?? '' }, ...(body && { body }) }), { REPO, ORIGIN: `http://${req.headers.host}` }, gh.api);
        return send(r.status, 'application/json', await r.text());
      }
      if ((m = at.match(/^\/api\/repos\/local\/tree\/contents\/people\/([a-z0-9_-]+)\.json$/))) { const f = gh.show(`people/${m[1]}.json`); return send(f ? 200 : 404, 'application/json', f ?? '{}'); }
      if ((m = at.match(/^\/api\/repos\/local\/tree\/pulls\/(\d+)$/))) { const p = gh.pulls[m[1] - 1]; return send(p ? 200 : 404, 'application/json', JSON.stringify(p ? gh.view(p) : {})); }
      if ((m = at.match(/^\/raw\/local\/tree\/gifts\/(png\/\d+(?:-large)?\.png)$/))) { const f = gh.show(m[1]); return send(f ? 200 : 404, 'image/png', f ?? ''); }
      if ((m = at.match(/^\/web\/local\/tree\/pull\/(\d+)$/))) {
        const p = gh.pulls[m[1] - 1]; if (!p) return send(404, 'text/plain', 'Not found');
        return send(200, 'text/html', `<!DOCTYPE html><meta charset="utf-8"><title>Pull request ${p.number}</title><body style="font:15px/1.5 monospace;max-width:560px;margin:40px auto;padding:0 16px"><p style="color:#666">On your own machine only. The real page links to GitHub here.</p><h1>Pull request #${p.number}</h1><p>${esc(p.user)}: ${gh.view(p).state}</p><pre>${esc(p.text)}</pre><pre style="white-space:pre-wrap">${esc(p.comment ?? '')}</pre>`);
      }
      const file = normalize(at === '/' ? '/index.html' : at); if (file.includes('..')) return send(400, 'text/plain', '');
      const site = join(root, 'site', file), live = /^\/(?!data\.json|gifts\/)/.test(file) && existsSync(site) ? site : join(gh.out, file); // edits to site/ show up on refresh
      return existsSync(live) ? send(200, TYPE[extname(live)] ?? 'application/octet-stream', await readFile(live)) : send(404, 'text/plain', 'Not found');
    } catch (e) { console.error(e); send(500, 'text/plain', 'Error'); }
  }).listen(5178, '127.0.0.1', () => console.log('http://localhost:5178'));
}
