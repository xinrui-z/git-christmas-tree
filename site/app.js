import { USERNAME, checkOrnament } from './rules.js';
import { treeFor, half } from './tree.js';
import { paintTree, paintLights, paintGround, paintGift, paintSanta, lettering } from './art.js';

const NAME = 'XINRUI'; // written on the present
const W = 28, H = 32; // a gift, in art pixels

const $ = (id) => document.getElementById(id);
const svg = $('scene'), params = new URLSearchParams(location.search);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const image = (s, cls = '') => `<image class="${cls}" href="${s.url}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}"/>`;
const title = (g) => `${g.name} #${String(g.id).padStart(3, '0')}`;

let data = { repo: null, submit: null, ornaments: [] };
let tree, scale = 3, origin = [0, 0], zoom = 1;
let reading = null, pinned = false, busy = false;

// You: { user, message, pr, stage: 'sent' | 'revealed' | 'hung', gift }. Kept in the browser so a refresh changes nothing.
// The gift itself lives in the repository; this only remembers whose to ask for.
let me = null;
const remember = (v) => { me = v; try { v ? localStorage.setItem('tree', JSON.stringify(v)) : localStorage.removeItem('tree'); } catch { /* private mode */ } };
const recall = () => { try { const v = JSON.parse(localStorage.tree); return USERNAME.test(v.user) && (v.stage === 'sent' ? Number.isInteger(v.pr) : Number.isInteger(v.gift?.id)) ? v : null; } catch { return null; } };

// ---------- GitHub ----------
const web = () => `${data.web ?? 'https://github.com'}/${data.repo}`;
async function ask(path, accept = 'application/vnd.github+json') {
  const r = await fetch(`${data.api ?? 'https://api.github.com'}/repos/${data.repo}/${path}`, { headers: { accept }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('GitHub is busy'), { limited: r.status === 403 || r.status === 429 });
  return r.json();
}
const ledger = (user) => ask(`contents/people/${user}.json?ref=gifts`, 'application/vnd.github.raw+json');
const picture = (g, large = '') => g.url ?? (data.ornaments.some((o) => o.gift.id === g.id) ? `gifts/${g.id}${large}.png` : `${data.raw ?? 'https://raw.githubusercontent.com'}/${data.repo}/gifts/png/${g.id}${large}.png`);

// ---------- Drawing ----------
const SPARK = 'M0-2h1v2h2v1h-2v2h-1v-2h-2v-1h2z';
const sparks = (g) => (g.rarity === 'common' ? [] : g.rarity === 'rare' ? [[9, 7]] : [[9, 6], [-11, 16], [8, 25]]).map(([x, y]) => `<path class="spark" d="${SPARK}" transform="translate(${x} ${y})"/>`).join('');
const giftImage = (g) => `<image href="${esc(picture(g))}" x="${-W / 2}" y="0" width="${W}" height="${H}"/>${sparks(g)}`;
const hung = (o, s, cls, attrs, delay = 0) => `<g class="orn ${cls}" transform="translate(${s.x} ${s.y})" style="--d:${delay}s" tabindex="0" role="button" aria-label="${esc(`${o.user}: ${o.message} (${title(o.gift)})`)}" ${attrs}><rect class="hit" x="-13" y="1" width="26" height="${H - 2}"/>${giftImage(o.gift)}</g>`;
const onTree = () => Boolean(me) && data.ornaments.some((o) => o.user === me.user);
const next = () => tree.spots[data.ornaments.length]; // where yours goes
const box = paintGift(NAME), SIDE = -box.half - 18;   // and where it waits until then

function draw(fresh = () => false) {
  tree = treeFor(data.ornaments.length);
  const [a, b] = paintSanta(), [c, d] = paintLights(tree); let n = 0;
  svg.innerHTML = image(paintTree(tree)) + `<g id="lights">${image(c, 'a')}${image(d, 'b')}</g>`
    + `<g>${data.ornaments.map((o, k) => { const f = fresh(o); return hung(o, tree.spots[k], f ? 'fresh' : '', `data-k="${k}"`, f ? Math.min(1, n++ * 0.04) : 0); }).join('')}</g><g id="mine"></g>`
    + `<g id="front"><g id="ground"></g><g id="gift" tabindex="0" role="button" aria-label="Open the present"><rect class="hit" x="-26" y="-36" width="52" height="40"/><g class="idle">${image(box.box)}${image(box.lid, 'lid')}</g></g>`
    + `<g id="santa" role="button" tabindex="0" aria-label="Read a random note"><rect class="hit" x="-16" y="-48" width="34" height="50"/>${image(a, 'a')}${image(b, 'b')}</g><g id="waiting"></g></g><g id="fx" pointer-events="none"></g>`;
  layout(); drawMine();
}
const dock = () => ['write', 'wait', 'mygift'].map($).find((el) => !el.hidden);
function layout() {
  const cw = innerWidth, ch = innerHeight, d = devicePixelRatio || 1, h1 = $('title'), text = h1.firstChild, el = dock();
  const snap = (s) => { const whole = Math.floor(s * d) / d; return whole > s * 0.75 ? whole : s; };
  const edge = half(tree.layers - 1);
  let big, titleH, treeH, gap;
  const fit = (room) => {
    big = Math.min(4, snap((cw - 40) / text.width)); if (room < 420) big = Math.min(big, 2); titleH = 11 * big;
    // The present and Santa keep a usable size even when the tree gets huge.
    for (zoom = 1; zoom < 12; zoom++) {
      const w = 2 * Math.max(edge + 21 * zoom, 72 * zoom), h = tree.ground + 24 + 14 * zoom;
      scale = snap(Math.min(cw / w, (room - titleH - 48) / h));
      if (scale * zoom >= Math.min(1.5, cw / 300)) break;
    }
    treeH = (tree.ground + 17 + 14 * zoom) * scale; gap = Math.min(32, Math.max(14, room * 0.03));
  };
  // An open window sits to the left of the tree if there is room, and above it if there isn't. It never covers it.
  document.body.classList.remove('stacked'); fit(ch);
  let x = cw / 2, y = 0;
  if (el) {
    const need = el.offsetWidth + 48, span = 2 * edge * scale + 40 * scale * zoom;
    if (cw - need >= span) x = Math.max(x, need + edge * scale + 12);
    else if (cw - 24 >= need + edge * 2 * scale * 0.8 && cw > 1000) x = cw - span / 2;
    else { document.body.classList.add('stacked'); y = el.offsetHeight + 16; fit(ch - y); }
  }
  const top = y + Math.max(12, Math.round((ch - y - titleH - gap - treeH) / 2));
  text.style.width = `${text.width * big}px`; h1.style.top = `${top}px`; h1.style.left = `${x}px`;
  origin = [Math.round(x * d) / d, Math.round((top + titleH + gap + 17 * scale) * d) / d];
  svg.setAttribute('viewBox', `${-origin[0] / scale} ${-origin[1] / scale} ${cw / scale} ${ch / scale}`);
  svg.classList.toggle('fine', scale * d < 0.95);
  const santa = Math.max(44, Math.round(Math.min((edge + 2) / zoom, (cw - origin[0]) / scale / zoom - 26)));
  $('front').setAttribute('transform', `translate(0 ${tree.ground + 8 * zoom}) scale(${zoom})`);
  $('santa').setAttribute('transform', `translate(${santa} 0)`); $('ground').innerHTML = image(paintGround(santa + 26));
  if (el && !document.body.classList.contains('stacked')) {
    el.style.left = `${Math.max(16, Math.min(x - edge * scale - el.offsetWidth - 20, x - 40 * scale - el.offsetWidth))}px`;
    el.style.top = `${Math.max(12, origin[1] + (tree.ground + 8 * zoom) * scale - el.offsetHeight)}px`;
  }
}
const screen = (x, y) => [origin[0] + x * scale, origin[1] + y * scale];
/** Your gift: beside the present until its pull request is merged, on the tree afterwards. */
function drawMine() {
  const show = me?.gift && !onTree() && !busy;
  $('mine').innerHTML = show && me.stage === 'hung' ? hung(me, next(), 'mine', '') : '';
  $('waiting').innerHTML = show && me.stage === 'revealed' ? `<g transform="translate(${SIDE} ${-H + 1})" tabindex="0" role="button" aria-label="Your gift, waiting to go on the tree"><rect class="hit" x="-14" y="0" width="28" height="${H}"/><g class="bob">${giftImage(me.gift)}</g></g>` : '';
  $('gift').classList.toggle('busy', me?.stage === 'sent' && !busy);
}

// ---------- Windows ----------
function show(id) {
  for (const x of ['write', 'wait', 'mygift']) $(x).hidden = x !== id;
  if (!busy) $('gift').classList.toggle('out', id === 'write');
  closeRead(); layout();
}
function openPresent() {
  if (busy || sending) return;
  svg.classList.add('tried');
  if (me?.stage === 'sent') { waiting(); return look(true); }
  if (me) return showGift();
  $('note').textContent = '';
  $('gift').classList.add('out');
  setTimeout(() => { show('write'); $('message').focus({ preventScroll: true }); }, still ? 0 : 380);
}
const WRAPPING = 'Wrapping your gift';
function waiting(text = WRAPPING) {
  $('state').textContent = text; $('state').classList.toggle('dots', text === WRAPPING);
  $('trouble').hidden = text === WRAPPING; $('look').href = `${web()}/pull/${me.pr}`;
  show('wait');
}
function showGift() {
  const g = onTree() ? data.ornaments.find((o) => o.user === me.user).gift : me.gift, up = onTree() || me.stage === 'hung';
  $('big').src = picture(g, '-large'); $('big').alt = g.name; $('name').textContent = title(g);
  $('where').textContent = `${g.rarity === 'common' ? '' : g.rarity === 'rare' ? 'A rare one. ' : 'One of the special ones. '}${up ? "It's on the tree." : 'Waiting to go on the tree.'}`;
  $('mypull').href = `${web()}/pull/${g.id}`;
  $('save').hidden = !picture(g, '-large').startsWith('gifts/'); $('save').href = picture(g, '-large'); $('save').download = `${title(g)}.png`;
  show('mygift');
}
for (const b of document.querySelectorAll('.close')) b.onclick = () => show(null);
$('cancel').onclick = () => { if (!sending) show(null); };
$('over').onclick = () => { remember(null); drawMine(); show(null); openPresent(); };

// ---------- Submit ----------
$('write').addEventListener('input', () => { $('note').textContent = ''; layout(); }); // the window grows with the note
let sending = false;
$('write').addEventListener('submit', async (e) => {
  e.preventDefault(); if (sending) return;
  const user = $('user').value.trim().replace(/^@/, '').toLowerCase(), message = $('message').value.replace(/\s+/g, ' ').trim(); // pasted line breaks become spaces
  const say = (text) => { $('note').textContent = text; layout(); };
  const problem = checkOrnament({ message })[0] ?? (!USERNAME.test(user) ? "That username doesn't look right" : data.submit ? '' : "The tree isn't taking gifts yet");
  if (problem) return say(problem);
  if (data.ornaments.some((o) => o.user === user)) return say(`@${user} is already on the tree. It's one gift each.`);
  // The present only closes once there is a real pull request. Until then your words stay where they are.
  const lock = (on) => { sending = on; $('send').textContent = on ? 'Sending...' : 'Submit'; for (const x of ['message', 'user', 'send']) $(x).disabled = on; };
  lock(true);
  let answer;
  try {
    const r = await fetch(data.submit, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user, message }), signal: AbortSignal.timeout(45000) });
    answer = await r.json(); if (r.ok && !Number.isInteger(answer.pr)) answer = {};
  } catch { answer = { error: "That didn't go through. Try again." }; }
  lock(false);
  if (!answer.pr) { if ($('write').hidden) show('write'); return say(answer.error ?? "That didn't go through. Try again."); }
  remember({ user, message, pr: answer.pr, stage: 'sent', when: Date.now() });
  $('write').reset(); waiting(); drawMine(); tries = 0; plan();
});
$('message').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('user').focus(); } });

// ---------- Following your pull request ----------
// Without signing in, GitHub allows 60 questions an hour, so ask often at first and only while someone is looking.
let tries = 0, timer = 0, looking = false, last = 0;
const active = () => me && me.stage !== 'hung' && !onTree() && data.repo;
function plan(ms = tries < 15 ? 4000 : tries < 30 ? 20000 : 120000) { clearTimeout(timer); if (active()) timer = setTimeout(look, ms); }
async function look(now) {
  if (!active() || looking || busy) return plan();
  if (document.hidden || (now === true && Date.now() - last < 2000)) return plan();
  looking = true; last = Date.now(); tries++;
  const who = me; let pause;
  try {
    if (me.stage === 'sent') {
      // The bot adds you to the ledger after it has seen your pull request, so finding you there means it's time.
      const g = await ledger(me.user);
      if (me !== who) return;
      if (g && Number.isInteger(g.id)) await reveal(g);
      else if (tries > 12 && tries % 4 === 0) {
        const pr = await ask(`pulls/${who.pr}`);
        if (me === who && !$('wait').hidden) waiting(!pr || (pr.state === 'closed' && !pr.merged) ? 'This one was turned down' : 'This is taking longer than usual');
      }
    }
    if (me?.stage === 'revealed' && (await ask(`pulls/${me.gift.id}`))?.merged) await hang();
  } catch (e) { if (e.limited) pause = 300000; } finally { looking = false; plan(pause); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { look(true); refresh(); } });
addEventListener('focus', () => look(true));

// ---------- The good part ----------
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = src; });
const COLORS = ['#d8352c', '#f6bf3b', '#23804f', '#86c9ea', '#f39ab2', '#ffffff'];
function burst(x, y, n, reach) {
  if (still) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); $('fx').append(g);
  g.innerHTML = Array.from({ length: n }, (_, i) => `<rect x="${x}" y="${y}" width="${2 * zoom}" height="${2 * zoom}" fill="${COLORS[i % COLORS.length]}"${i % 6 === 5 ? ' stroke="#1b1b1f" stroke-width=".5"' : ''}/>`).join('');
  for (const r of g.children) {
    const dx = (Math.random() * 2 - 1) * reach, up = (0.5 + Math.random()) * reach, fall = reach * 0.7;
    r.animate(Array.from({ length: 11 }, (_, k) => { const p = k / 10; return { transform: `translate(${Math.round(dx * p)}px, ${Math.round(-up * 4 * p * (1 - p) + fall * p * p)}px)`, opacity: p < 0.8 ? 1 : 0 }; }), { duration: 900 + Math.random() * 500, fill: 'forwards' });
  }
  setTimeout(() => g.remove(), 1500);
}
/** Moves the flying gift along an arc in whole art pixels. */
function fly(el, from, to, lift, ms, size = [1, 1]) {
  const steps = 16;
  return el.animate(Array.from({ length: steps + 1 }, (_, k) => { const p = k / steps, s = size[0] + (size[1] - size[0]) * p; return { transform: `translate(${Math.round(from[0] + (to[0] - from[0]) * p)}px, ${Math.round(from[1] + (to[1] - from[1]) * p - lift * 4 * p * (1 - p))}px) scale(${s})` }; }), { duration: ms, fill: 'forwards', easing: 'linear' }).finished;
}
const flyer = (g) => { $('fx').insertAdjacentHTML('beforeend', `<g class="flyer">${giftImage(g)}</g>`); return $('fx').lastChild; };
const floor = () => tree.ground + 8 * zoom;
async function reveal(record) {
  const g = { id: record.id, name: String(record.name), rarity: record.rarity }, first = me;
  busy = true; await load(picture(g));
  remember({ ...first, stage: 'revealed', gift: g }); // saved first: closing the tab mid-animation loses nothing
  show(null); svg.classList.add('tried');
  if (!still) {
    const present = $('gift'); present.classList.remove('busy'); present.classList.add('pop'); await wait(800);
    present.classList.remove('pop'); present.classList.add('out'); burst(0, floor() - 24 * zoom, 34, 70 * zoom);
    const el = flyer(g), mouth = [0, floor() - 30 * zoom], air = [0, floor() - 118 * zoom];
    await fly(el, mouth, air, 8, 420, [zoom * 0.5, zoom * 2]);
    for (const h of [10, 5]) await fly(el, air, air, h * zoom, 260, [zoom * 2, zoom * 2]);
    burst(0, air[1] + 30 * zoom, 14, 46 * zoom); await wait(900);
    await fly(el, air, [SIDE * zoom, floor() + (-H + 1) * zoom], 14 * zoom, 460, [zoom * 2, zoom]);
    el.remove(); present.classList.remove('out');
  }
  busy = false; drawMine(); showGift();
}
async function hang() {
  busy = true; const spot = next(), from = [SIDE * zoom, floor() + (-H + 1) * zoom];
  if (!still) {
    await wait(700); drawMine();
    const el = flyer(me.gift); await fly(el, from, [spot.x, spot.y], 40, 700, [zoom, 1]);
    burst(spot.x, spot.y + 14, 14, 26); el.remove();
  }
  remember({ ...me, stage: 'hung' }); busy = false; drawMine(); $('mine').firstChild?.classList.add('fresh');
  if (!$('mygift').hidden) showGift();
}

// ---------- Clicks and keys ----------
svg.addEventListener('click', (e) => {
  const orn = e.target.closest('.orn');
  if (e.target.closest('#gift')) openPresent();
  else if (e.target.closest('#waiting')) showGift();
  else if (orn) read(orn, true);
  else if (e.target.closest('#santa')) random();
  else closeRead();
});
svg.addEventListener('pointerover', (e) => { const o = e.target.closest('.orn'); if (o && !pinned && e.pointerType === 'mouse') read(o, false); });
svg.addEventListener('pointerout', (e) => { if (e.target.closest('.orn') && !pinned) closeRead(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (reading) closeRead(); else if (dock() && !sending) show(null); return; }
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const g = e.target.closest?.('#gift, .orn, #santa, #waiting'); if (!g) return;
  e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});

// ---------- Reading a note ----------
function beside(el, spot) {
  const [x, y] = screen(spot.x, spot.y), w = el.offsetWidth, h = el.offsetHeight, r = 17 * scale;
  const right = x + r + w < innerWidth - 8, left = x - r - w > 8;
  el.style.left = `${right ? x + r : left ? x - r - w : Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px`;
  const top = right || left ? y : y + 34 * scale + h < innerHeight ? y + 34 * scale : y - h - 4;
  el.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, top))}px`;
}
function read(el, pin) {
  closeRead();
  const o = el.dataset.k ? data.ornaments[el.dataset.k] : me;
  reading = el; pinned = pin; el.classList.add('on');
  $('who').textContent = o.user; $('who').href = `https://github.com/${o.user}`;
  $('face').hidden = Boolean(data.demo || data.api); if (!$('face').hidden) $('face').src = `https://github.com/${o.user}.png?size=40`;
  $('pic').src = picture(o.gift); $('wish').textContent = o.message; $('read').classList.toggle('long', o.message.length > 160); $('what').textContent = title(o.gift);
  $('pull').hidden = Boolean(data.demo); $('pull').href = `${web()}/pull/${o.gift.id}`; $('pull').textContent = 'Pull request';
  $('link').hidden = o === me; $('link').textContent = 'Copy link';
  $('link').onclick = async () => {
    const url = new URL(location.pathname, location.origin); url.searchParams.set('u', o.user);
    try { await navigator.clipboard.writeText(url); $('link').textContent = 'Copied'; } catch { prompt('Copy link', url); }
  };
  $('read').classList.toggle('pinned', pin); $('read').hidden = false; $('wish').scrollTop = 0;
  beside($('read'), o === me ? next() : tree.spots[el.dataset.k]);
}
function closeRead() { reading?.classList.remove('on'); reading = null; pinned = false; $('read').hidden = true; }
let lastRead = -1;
function random() {
  const n = data.ornaments.length; if (!n) return;
  let k; do k = Math.floor(Math.random() * n); while (n > 1 && k === lastRead);
  lastRead = k; read(svg.querySelector(`[data-k="${k}"]`), true);
}

// ---------- Snow ----------
function snowfall() {
  if (still) return;
  const c = $('snow'), g = c.getContext('2d'); let flakes = [];
  const size = () => { c.width = Math.ceil(innerWidth / 3); c.height = Math.ceil(innerHeight / 3); flakes = Array.from({ length: Math.min(56, c.width / 6) }, (_, i) => ({ big: i % 6 === 0, x: Math.random() * c.width, y: Math.random() * c.height, v: 0.05 + Math.random() * 0.09, p: Math.random() * 7 })); };
  size(); let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; size(); } });
  let prev = 0;
  (function fall(now) {
    const dt = Math.min(50, now - prev) / 16; prev = now;
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#bfd2db';
    for (const k of flakes) {
      k.y += k.v * dt; if (k.y > c.height) { k.y = -3; k.x = Math.random() * c.width; }
      const x = Math.round(k.x + Math.sin(now / 1800 + k.p) * 3), y = Math.round(k.y);
      if (k.big) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } else g.fillRect(x, y, 1, 1);
    }
    requestAnimationFrame(fall);
  })(0);
}

// ---------- Start ----------
const fetchData = async () => { const r = await fetch('data.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('no data'); return r.json(); };
let checked = Date.now();
/** Picks up ornaments other people hung while the page was open. */
async function refresh() {
  if (demo || busy || dock() || reading || document.hidden || Date.now() - checked < 30000) return;
  checked = Date.now();
  try {
    const now = await fetchData(), had = new Set(data.ornaments.map((o) => o.user)); if (me?.stage === 'hung') had.add(me.user);
    if (busy || dock() || reading || JSON.stringify(now) === JSON.stringify(data)) return;
    data = now; draw((o) => !had.has(o.user));
  } catch { /* offline: try again later */ }
}
const demo = Math.min(1000, Number(params.get('demo')) || 0); // ?demo=20 hangs samples, for screenshots
if (demo) {
  const { makeGift } = await import('./gift.js'), notes = ['No deploys today', 'Deleted the TODO. Did not do it.', 'Next year I write tests', 'Worked on my machine all year', 'Logging off, see you in January', 'Finally deleted node_modules'], recent = [];
  data = { ...data, demo: true, ornaments: Array.from({ length: demo }, (_, i) => {
    let n = i, g; do g = makeGift(`demo-${n}`); while (recent.includes(g.traits.kind) && (n += 1000)); recent.push(g.traits.kind); if (recent.length > 20) recent.shift();
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
    g.pixels.forEach((p, k) => { if (p) { x.fillStyle = p; x.fillRect(k % W, Math.floor(k / W), 1, 1); } });
    return { user: `demo-${i + 1}`, message: notes[i % notes.length], gift: { id: i + 1, name: g.name, rarity: g.rarity, url: c.toDataURL() } };
  }) };
} else {
  try { data = await fetchData(); } catch { /* show the empty tree */ }
  me = recall();
  if (me?.stage === 'hung' && !onTree() && Date.now() - me.when > 864e5) remember(null); // it was taken down since
}
$('title').append(lettering('Merry Christmas'));
draw((o) => o.user !== me?.user); snowfall();
if (me) { svg.classList.add('tried'); if (me.stage === 'sent') waiting(); look(true); plan(1500); }
document.fonts?.ready.then(() => { if (dock()) layout(); });
setInterval(refresh, 60000);
addEventListener('resize', () => { layout(); closeRead(); });
const u = params.get('u')?.toLowerCase(), k = u ? data.ornaments.findIndex((o) => o.user === u) : -1;
if (k >= 0) read(svg.querySelector(`[data-k="${k}"]`), true);
