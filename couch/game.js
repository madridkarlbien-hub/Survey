// Bayanihan o Kanya-kanya: match flow, input and sound. Author: Karl Bien Madrid
{
const $ = i => document.getElementById(i), { ROUNDS, split, other } = window.Kanya, KEYS = ['KeyA', 'KeyL'], CAP = ['A', 'L'];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const BOT = 'Tito Boy', touch = matchMedia('(pointer:coarse)').matches;
let set = load('kanya:set', { names: ['Player 1', 'Player 2'], mute: false }), M = null, mode = 'home', cur = null, id = null, t = 0, ready = [false, false], down = [false, false], bot = null, last = 0, cd = 0;
const nm = p => M.names[p], fill = ([s, p]) => esc(s.replace(/\{x\}/g, p === undefined ? '' : nm(p)).replace(/\{y\}/g, p === undefined ? '' : nm(other(p))));

/* ---- sound ---- */
let ac = null;
const wake = () => { if (!ac && !set.mute) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} if (ac && ac.state === 'suspended') ac.resume(); };
function tone(f, at = 0, len = .12, v = .12, type = 'triangle') { if (!ac || set.mute) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + len); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + len); }
const nice = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .25)), nasty = () => [392, 330, 262, 175].forEach((f, i) => tone(f, i * .13, .28, .12, 'sawtooth'));
const scale = [262, 294, 330, 349, 392, 440, 494, 523]; let sing = 0;

/* ---- screens ---- */
const sheet = (html, acts = [], cls = '') => { $('sheet').hidden = false; $('sheet').className = cls; $('sheet').innerHTML = `<div>${html}<div class="row">${acts.map((a, i) => `<button data-i="${i}" class="${a[2] || ''}">${a[0]}</button>`).join('')}</div></div>`; $('sheet').querySelectorAll('.row button').forEach(b => { b.onclick = () => { wake(); acts[b.dataset.i][1](); }; }); };
const shut = () => { $('sheet').hidden = true; $('sheet').innerHTML = ''; };
function pads(note) {
  for (const p of [0, 1]) { const e = $(p ? 'pb' : 'pa'), b = M.bot && p; e.innerHTML = `<b>${esc(nm(p))}</b><span class="big">${M.pts[p]}</span><span>${b ? 'Computer' : note ? (ready[p] ? 'Ready' : touch ? note : `Press ${CAP[p]}`) : touch ? '' : `Key ${CAP[p]}`}</span>`; e.classList.toggle('ok', !!note && ready[p]); e.classList.toggle('on', down[p]); }
  $('pot').textContent = 'Pot ' + M.pot;
}
function home() {
  mode = 'home'; M = null; cur = null; $('app').classList.add('behind'); const r = load('kanya:book', { n: 0, w: [0, 0], both: 0, betray: 0 });
  sheet(`<h1>Bayanihan o <span>Kanya-kanya</span></h1><p>Two people, one button each. Fill the pot together, or take what you can. At the end, both of you decide in secret what happens to the pot.</p>
  <div class="names"><label for="n0">Left (${touch ? 'blue' : 'key A'})<input id="n0" maxlength="14" value="${esc(set.names[0])}"></label><label for="n1">Right (${touch ? 'red' : 'key L'})<input id="n1" maxlength="14" value="${esc(set.names[1])}"></label></div>${r.n ? `<p>${r.n} ${r.n > 1 ? 'matches' : 'match'} played on this device. The pot was shared ${r.both} ${r.both === 1 ? 'time' : 'times'}. Betrayals so far: ${r.betray}.</p>` : ''}`,
    [['Two players', () => begin(false, 5), 'go'], ['Short match', () => begin(false, 3)], ['Play with the computer', () => begin(true, 5)]], 'home');
}
function begin(b, n) {
  set.names = [0, 1].map(p => $('n' + p).value.trim() || 'Player ' + (p + 1)); store('kanya:set', set);
  const order = Object.keys(ROUNDS); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  M = { bot: b, names: [set.names[0], b ? BOT : set.names[1]], pts: [0, 0], pot: 0, order: order.slice(0, n), i: 0, bad: [0, 0] }; $('app').classList.remove('behind'); intro();
}
function intro() {
  id = M.order[M.i]; const R = ROUNDS[id]; mode = 'intro'; ready = [false, M.bot]; cur = R.make(Math.random); $('what').textContent = `Round ${M.i + 1} of ${M.order.length}`; $('time').style.width = 0;
  sheet(`<h2>${R.name}</h2><p>${R.how}</p><div class="ways"><div><b>Bayanihan</b>${R.kind}</div><div><b>Kanya-kanya</b>${R.mean}</div></div><p><b>${touch ? (M.bot ? 'Tap your color to start.' : 'Both tap your colors to start.') : M.bot ? 'Press A to start.' : 'Both press your keys to start: A and L.'}</b></p>`, [], 'low'); lift(); pads('Tap here');
}
// Sheets between rounds leave the two big buttons free.
function lift() { const a = $('pa').getBoundingClientRect(), b = $('pb').getBoundingClientRect(), s = $('sheet').style, side = b.left - a.right > 40; $('app').classList.add('ask'); s.bottom = side ? '0' : innerHeight - Math.max(a.top, innerHeight - 130) + 'px'; s.left = side ? a.right + 'px' : ''; s.right = side ? innerWidth - b.left + 'px' : ''; }
function flat() { $('app').classList.remove('ask'); for (const k of ['bottom', 'left', 'right']) $('sheet').style[k] = ''; }
function go() { shut(); flat(); mode = 'count'; cd = 3; down = [false, false]; bot = { greed: .3 + .15 * M.bad[0] }; $('what').textContent = ROUNDS[id].name; pads(); }
function over() {
  const o = cur.over; mode = 'after'; t = 0; down = [false, false]; o.traitor !== null || !o.pot ? nasty() : nice();
  M.pot += o.pot; for (const p of [0, 1]) M.pts[p] = Math.max(0, M.pts[p] + o.pts[p]); if (o.traitor !== null) M.bad[o.traitor]++; pads();
}
function result() {
  const o = cur.over, sg = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; mode = 'result'; ready = [false, M.bot];
  sheet(`<h2>${fill(o.say)}</h2><div class="score"><div>${esc(nm(0))}<span class="big">${sg(o.pts[0])}</span></div><div>${esc(nm(1))}<span class="big">${sg(o.pts[1])}</span></div></div><p>${o.pot ? `<b>${o.pot} added to the pot.</b> It now holds ${M.pot}.` : `Nothing for the pot. It holds ${M.pot}.`}</p><p>${touch ? 'Tap your colors' : M.bot ? 'Press A' : 'Press A and L'} to go on.</p>`); lift(); pads('Tap here');
}
/* ---- the split: one looks away while the other chooses ---- */
function finale() {
  id = 'split'; mode = 'split'; cur = { t: 0, pot: M.pot, done: false, got: [0, 0] }; $('what').textContent = 'The pot'; $('time').style.width = 0; flat(); ready = [false, false]; pads();
  if (!M.pot) { cur.done = true; return sheet('<h2>The pot is empty</h2><p>There is nothing to share. You did that.</p>', [['See the result', () => ending(null), 'go']], 'home'); }
  sheet(`<h2>${M.pot} points in the pot</h2><p>Each of you chooses in secret.</p><ul><li>Both share: you split it evenly.</li><li>One steals: the thief gets all of it.</li><li>Both steal: Lola takes it. Nobody gets anything.</li></ul><p>Score so far: ${esc(nm(0))} ${M.pts[0]}, ${esc(nm(1))} ${M.pts[1]}. Talk it over first. Promises are allowed. So are lies.</p>`, [[M.bot ? 'I am ready to choose' : `${esc(nm(0))} chooses first`, () => M.bot ? choose(0, []) : pass(0, []), 'go']], 'home');
}
const pass = (p, got) => sheet(`<h2>${esc(nm(other(p)))}, look away</h2><p>${esc(nm(p))} takes the ${touch ? 'phone' : 'keyboard'} now. No peeking.</p>`, [[`I am ${esc(nm(p))}`, () => choose(p, got), 'go']], 'home');
function choose(p, got) {
  sheet(`<h2>${esc(nm(p))}, what do you do?</h2><p>The other player will not see this until the end.</p><div class="pick"><button id="sh">Share the pot</button><button id="st" class="go">Steal the pot</button></div>`, [], 'home');
  const pick = steal => { wake(); const g = [...got, steal]; if (M.bot) { g.push(Math.random() < Math.min(.85, .25 + .17 * M.bad[0])); reveal(g); } else if (!p) pass(1, g); else reveal(g); };
  $('sh').onclick = () => pick(false); $('st').onclick = () => pick(true);
}
function reveal(g) {
  const line = p => `<div>${esc(nm(p))}<span class="big" id="r${p}">?</span></div>`; sheet(`<h2>Moment of truth</h2><div class="score">${line(0)}${line(1)}</div>`, [], 'home');
  const m = M; [0, 1].forEach(p => setTimeout(() => { if (M !== m) return; $('r' + p).textContent = g[p] ? 'Steal' : 'Share'; tone(g[p] ? 160 : 600, 0, .4, .15, g[p] ? 'sawtooth' : 'triangle'); }, 900 + p * 1300));
  setTimeout(() => { if (M !== m) return; const got = split(M.pot, ...g); cur.got = got; cur.done = true; M.pts = M.pts.map((x, p) => x + got[p]); g.forEach((s, p) => { if (s) M.bad[p]++; }); pads(); ending(g); }, 3400);
}
function ending(g) {
  mode = 'end'; const [a, b] = M.pts, w = a === b ? null : a > b ? 0 : 1, bad = M.bad[0] + M.bad[1]; const book = load('kanya:book', { n: 0, w: [0, 0], both: 0, betray: 0 }); book.n++; if (w !== null) book.w[w]++; if (g && !g[0] && !g[1]) book.both++; book.betray += bad; store('kanya:book', book);
  const how = !g ? '' : g[0] && g[1] ? 'You both stole. Lola has the pot now, and she is not sharing.' : g[0] || g[1] ? `${esc(nm(g[0] ? 0 : 1))} stole the whole pot.` : 'You both shared the pot.';
  const tag = !bad ? 'Not one betrayal. Pure bayanihan.' : bad === 1 ? 'One betrayal. It will be brought up at every family gathering.' : bad < 4 ? `${bad} betrayals between you. Normal, for family.` : `${bad} betrayals. Please sit at different tables.`;
  (g && !g[0] && !g[1]) ? nice() : nasty();
  sheet(`<h2>${w === null ? 'A tie' : esc(nm(w)) + (M.bot && w ? ' wins. Of course.' : ' wins')}</h2><p>${how}</p><div class="score"><div>${esc(nm(0))}<span class="big">${a}</span>Betrayals: ${M.bad[0]}</div><div>${esc(nm(1))}<span class="big">${b}</span>Betrayals: ${M.bad[1]}</div></div><p>${tag}</p>`, [['Rematch', () => { const n = M.order.length, bt = M.bot, names = M.names; home(); $('n0').value = names[0]; if (!bt) $('n1').value = names[1]; begin(bt, n); }, 'go'], ['Main menu', home]], 'home');
}

/* ---- input ---- */
function press(p) {
  wake(); if (!M || (M.bot && p === 1)) return;
  if (mode === 'intro' || mode === 'result') { if (ready[p]) return; ready[p] = true; tone(p ? 520 : 440); pads('Tap here'); if (ready[0] && ready[1]) { if (mode === 'intro') go(); else if (++M.i < M.order.length) { shut(); intro(); } else { shut(); finale(); } } return; }
  if (mode === 'play' && !down[p]) hit(p);
}
function hit(p) { down[p] = true; ROUNDS[id].press(cur, p); $(p ? 'pb' : 'pa').classList.add('on'); if (id !== 'videoke') tone(p ? 330 : 262, 0, .07, .08); }
function lift1(p) { if (!down[p]) return; down[p] = false; $(p ? 'pb' : 'pa').classList.remove('on'); if (mode === 'play') ROUNDS[id].release(cur, p); }
const mine = p => !(M && M.bot && p === 1);
addEventListener('keydown', e => { const p = KEYS.indexOf(e.code); if (p < 0 || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey) return; if (M) e.preventDefault(); if (!e.repeat) press(p); });
addEventListener('keyup', e => { const p = KEYS.indexOf(e.code); if (p >= 0 && mine(p)) lift1(p); });
addEventListener('blur', () => { lift1(0); if (mine(1)) lift1(1); });
const held = {};
const bindPad = (el, side) => { el.addEventListener('pointerdown', e => { e.preventDefault(); const p = side(e); held[e.pointerId] = p; press(p); }); };
bindPad($('pa'), () => 0); bindPad($('pb'), () => 1); bindPad($('stage'), e => { const r = $('stage').getBoundingClientRect(); return e.clientX - r.left > r.width / 2 ? 1 : 0; });
for (const x of ['pointerup', 'pointercancel']) addEventListener(x, e => { const p = held[e.pointerId]; delete held[e.pointerId]; if (p !== undefined && mine(p) && !Object.values(held).includes(p)) lift1(p); });
for (const [i, p] of [['pa', 0], ['pb', 1]]) $(i).addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press(p); } });
for (const [i, p] of [['pa', 0], ['pb', 1]]) $(i).addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') lift1(p); });
addEventListener('contextmenu', e => { if (M) e.preventDefault(); });
$('quit').onclick = () => { shut(); flat(); $('count').textContent = ''; home(); };
$('snd').onclick = () => { set.mute = !set.mute; $('snd').textContent = set.mute ? 'Unmute' : 'Mute'; store('kanya:set', set); wake(); }; $('snd').textContent = set.mute ? 'Unmute' : 'Mute';

/* ---- loop ---- */
// How much of the stage (in stage units) shows above the panel.
function vis() { const s = $('stage').getBoundingClientRect(), d = $('sheet').firstElementChild; return d ? Math.max(150, Math.min(520, (d.getBoundingClientRect().top - s.top) / s.height * 520)) : 520; }
const cv = $('cv'), cx = cv.getContext('2d');
function size() { const w = $('stage').clientWidth, d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(w * 520 / 900 * d); if (mode === 'intro' || mode === 'result') lift(); }
new ResizeObserver(size).observe($('stage')); size();
function step(dt) {
  t += dt;
  if (mode === 'count') { const was = Math.ceil(cd); cd -= dt * 1.4; const n = Math.ceil(cd); $('count').textContent = n > 0 ? n : ''; if (n !== was) tone(n > 0 ? 440 : 880, 0, .15); if (cd <= 0) { mode = 'play'; $('count').textContent = ''; } }
  else if (mode === 'play') {
    if (M.bot) { const w = ROUNDS[id].bot(cur, 1, bot); if (w && !down[1]) hit(1); else if (!w && down[1]) lift1(1); }
    const was = cur.lola, n0 = id === 'videoke' ? cur.notes.find(n => cur.t > n.a && cur.t < n.b) : null; if (!cur.over) ROUNDS[id].tick(cur, dt);
    if (n0 && (down[0] || down[1]) && t > sing) { sing = t + .13; for (const p of [0, 1]) if (down[p]) tone(scale[n0.pitch] * (p ? 1.5 : 1), 0, .2, .07, p ? 'triangle' : 'square'); }
    if (cur.lola && cur.lola !== was && cur.lola !== 'asleep') tone(cur.lola === 'awake' ? 740 : 240, 0, .2);
    if (id === 'paputok' && Math.random() < .12 + cur.t * .02) tone(1800 + Math.random() * 2000, 0, .02, .03, 'square');
    $('time').style.width = id === 'paputok' ? 0 : Math.min(100, cur.t / ROUNDS[id].len * 100) + '%'; if (cur.over) over();
  } else if (mode === 'after') { cur.t += id === 'videoke' ? 0 : dt; if (t > 1.7) result(); } else if (id === 'split' && cur) cur.t += dt;
}
function frame(now) { let dt = Math.min(.1, (now - last) / 1000 || 0) * (window.__speed || 1); last = now; while (dt > 0) { const d = Math.min(dt, 1 / 60); step(d); dt -= d; } if (mode === 'home') Draw(cx, cv.width, 'title', { t, vis: vis() }); else if (id === 'split' && cur) { cur.vis = vis(); Draw(cx, cv.width, id, cur); } else if (cur) Draw(cx, cv.width, id, cur); requestAnimationFrame(frame); }
home(); requestAnimationFrame(frame);
window.claude?.hot?.snapshot?.(() => ({}));
window.__k = { state: () => ({ mode, id, M, cur }) };
}
