// Share or Steal: match flow, wishes, twists, rivals, input and sound. Author: Karl Bien Madrid
{
const $ = i => document.getElementById(i), { ROUNDS, WISHES, TWISTS, FAMILY, twist, split, other } = window.Kanya, KEYS = ['KeyA', 'KeyL'], CAP = ['A', 'L'], IDS = Object.keys(ROUNDS);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const touch = matchMedia('(pointer:coarse)').matches, BOOK = () => ({ n: 0, both: 0, betray: 0, beat: {}, ...load('kanya:book2', {}) });
let set = load('kanya:set', { names: ['Player 1', 'Player 2'], mute: false }), M = null, mode = 'home', cur = null, id = null, t = 0, clock = 0, ready = [false, false], down = [false, false], bot = null, last = 0, cd = 0;
const nm = p => M.names[p], fill = ([s, p]) => esc(s.replace(/\{x\}/g, p === undefined ? '' : nm(p)).replace(/\{y\}/g, p === undefined ? '' : nm(other(p)))), any = a => a[Math.floor(Math.random() * a.length)], mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---- sound ---- */
let ac = null;
const wake = () => { if (!ac && !set.mute) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} if (ac && ac.state === 'suspended') ac.resume(); };
function tone(f, at = 0, len = .12, v = .12, type = 'triangle') { if (!ac || set.mute) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + len); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + len); }
const nice = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .25)), nasty = () => [392, 330, 262, 175].forEach((f, i) => tone(f, i * .13, .28, .12, 'sawtooth'));
const scale = [262, 294, 330, 349, 392, 440, 494, 523]; let sing = 0;

/* ---- screens ---- */
const sheet = (html, acts = [], cls = '') => { const S = $('sheet'); S.hidden = false; S.className = cls; S.innerHTML = `<div>${html}${acts.length ? `<div class="row">${acts.map((a, i) => `<button data-i="${i}" class="${a[2] || ''}">${a[0]}</button>`).join('')}</div>` : ''}</div>`; S.scrollTop = 0; S.querySelectorAll('.row button[data-i]').forEach(b => { b.onclick = () => { wake(); acts[b.dataset.i][1](); }; }); };
const shut = () => { $('sheet').hidden = true; $('sheet').innerHTML = ''; }, bar = h => { $('time').firstElementChild.style.height = h * 100 + '%'; };
function pads(note) {
  for (const p of [0, 1]) { const e = $(p ? 'pb' : 'pa'), b = M.bot && p; e.innerHTML = `<span><b>${esc(nm(p))}</b>${b ? 'Computer' : note ? (ready[p] ? 'Ready' : touch ? 'Tap here' : `Press ${CAP[p]}`) : touch ? '' : `Key ${CAP[p]}`}</span><span class="big">${M.pts[p]}</span>`; e.classList.toggle('ok', !!note && ready[p]); e.classList.toggle('on', down[p]); }
  $('pot').textContent = 'Pot ' + M.pot;
}
function home() {
  mode = 'home'; M = null; cur = null; id = null; $('app').className = 'home'; const r = BOOK();
  sheet(`<h1><span>Share</span> <i>or</i> <span>Steal</span></h1><p>Two people, one button each. Fill the pot together, or help yourself.</p>${r.n ? `<p>${r.n} ${r.n > 1 ? 'games' : 'game'} played. ${r.betray} ${r.betray === 1 ? 'betrayal' : 'betrayals'}.</p>` : ''}`, [['Two players', duo, 'go'], ['Play alone', solo], ['Try one round', single]], 'home');
}
const names = one => `<div class="names"><label>${one ? 'Your name' : `Left, ${touch ? 'blue' : 'key A'}`}<input id="n0" maxlength="14" value="${esc(set.names[0])}"></label>${one ? '' : `<label>Right, ${touch ? 'red' : 'key L'}<input id="n1" maxlength="14" value="${esc(set.names[1])}"></label>`}</div>`;
const keep = () => { for (const p of [0, 1]) if ($('n' + p)) set.names[p] = $('n' + p).value.trim() || 'Player ' + (p + 1); store('kanya:set', set); };
function duo() { sheet(`<h2>Two players</h2><p>Each of you gets a secret wish at the start. Rounds can come with a twist.</p>${names()}`, [['5 rounds', () => begin(null, 5), 'go'], ['8 rounds', () => begin(null, 8)], ['All 12', () => begin(null, 12)], ['Back', home]], 'full'); }
function solo() { const b = BOOK().beat; sheet(`<h2>Who are you up against?</h2><p>Five rounds. Each of them betrays you for different reasons.</p>${names(true)}<div class="list">${Object.entries(FAMILY).map(([k, f]) => `<button data-k="${k}">${f[0]}<span>${f[1]}${b[k] ? ` Beaten ${b[k]} ${b[k] === 1 ? 'time' : 'times'}.` : ''}</span></button>`).join('')}</div>`, [['Back', home]], 'full'); $('sheet').querySelectorAll('.list button').forEach(e => { e.onclick = () => { wake(); begin(e.dataset.k, 5); }; }); }
let two = false;
function single() { sheet(`<h2>Try one round</h2><div class="row" style="margin-bottom:12px"><button data-two="0" class="${two ? '' : 'go'}">Against Uncle Ray</button><button data-two="1" class="${two ? 'go' : ''}">Two players</button></div><div class="list">${IDS.map(k => `<button data-k="${k}">${ROUNDS[k].name}</button>`).join('')}</div>`, [['Back', home]], 'full'); $('sheet').querySelectorAll('[data-two]').forEach(e => { e.onclick = () => { two = e.dataset.two === '1'; single(); }; }); $('sheet').querySelectorAll('.list button').forEach(e => { e.onclick = () => { wake(); begin(two ? null : 'ray', 1, e.dataset.k); }; }); }
function begin(who, n, one) {
  keep(); const w = mix(Object.keys(WISHES)), tw = mix(Object.keys(TWISTS)), seen = load('kanya:seen', []), pool = one ? [one] : [...mix(IDS.filter(k => !seen.includes(k))), ...mix(IDS.filter(k => seen.includes(k)))].slice(0, n); if (!one) store('kanya:seen', n > 11 ? [] : [...pool, ...seen].slice(0, 7));
  M = { who, bot: !!who, one, names: [set.names[0], who ? FAMILY[who][0] : set.names[1]], pts: [0, 0], pot: 0, order: pool, tw: pool.map((k, i) => !one && i && i % 2 === 1 | i > 4 ? tw[Math.floor(i / 2) % tw.length] : null), i: 0, bad: [0, 0], hist: [], wish: one ? null : [w[0], w[1]], len: n }; $('app').className = ''; $('what').textContent = ''; ready = [false, false]; pads(); id = 'split'; cur = { t: 0, pot: 0 };
  if (one) return intro(); mode = 'wish'; M.bot ? wish(0) : pass(0, () => wish(0));
}
const pass = (p, then) => sheet(`<h2>${esc(nm(other(p)))}, look away</h2><p>This screen is only for ${esc(nm(p))}.</p>`, [[`I am ${esc(nm(p))}`, then, 'go']]);
function wish(p) { const [s, n] = WISHES[M.wish[p]]; sheet(`<p>${esc(nm(p))}, your secret wish</p><h2>${s}</h2><p>If it comes true, you get <b>${n} extra points</b> at the very end. ${esc(nm(other(p)))} has a wish too.</p>`, [['Got it', () => M.bot || p ? intro() : pass(1, () => wish(1)), 'go']]); }
function intro() {
  id = M.order[M.i]; const R = ROUNDS[id], k = M.tw[M.i]; mode = 'intro'; ready = [false, M.bot]; cur = R.make(Math.random); $('what').textContent = M.one ? 'One round' : `Round ${M.i + 1} of ${M.order.length}`; bar(0);
  sheet(`<h2>${R.name}</h2>${k ? `<p class="tw"><b>${TWISTS[k][0]}.</b> ${TWISTS[k][1]}</p>` : ''}<p>${R.how}</p><div class="ways"><div><b>Share</b>${R.kind}</div><div><b>Steal</b>${R.mean}</div></div>`); pads(1);
}
function go() { shut(); mode = 'count'; cd = 3; down = [false, false]; bot = { greed: M.bot ? FAMILY[M.who][2](M, Math.random) : 0 }; $('what').textContent = ROUNDS[id].name; pads(); }
function over() { const o = cur.over = twist(cur.over, M.tw[M.i]); mode = 'after'; t = 0; down = [false, false]; o.traitor !== null || !o.pot ? nasty() : nice(); M.pot += o.pot; for (const p of [0, 1]) M.pts[p] = Math.max(0, M.pts[p] + o.pts[p]); if (o.traitor !== null) M.bad[o.traitor]++; M.hist.push(o.traitor); pads(); }
function result() { const o = cur.over, sg = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; mode = 'result'; ready = [false, M.bot]; sheet(`<h2>${fill(o.say)}</h2><div class="score"><div>${esc(nm(0))}<span class="big">${sg(o.pts[0])}</span></div><div>${esc(nm(1))}<span class="big">${sg(o.pts[1])}</span></div></div><p>${o.pot ? `<b>${o.pot} went into the pot.</b>` : 'Nothing for the pot.'}</p>`); pads(1); }
function next() { shut(); if (M.one) { const o = M.one; $('app').className = 'home'; id = null; cur = null; mode = 'home'; M = null; return single(o); } if (++M.i < M.order.length) intro(); else finale(); }
/* ---- the split: one looks away while the other chooses ---- */
function finale() {
  M.before = [...M.pts]; M.potEnd = M.pot; id = 'split'; mode = 'split'; cur = { t: 0, pot: M.pot }; $('what').textContent = 'The pot'; bar(0); ready = [false, false]; pads(); if (!M.pot) return ending(null);
  sheet(`<h2>${M.pot} points in the pot</h2><p>Both share: split it. One steals: the thief gets it all. Both steal: nobody gets anything.</p><p>Talk it over. Promises are allowed. So are lies.</p>`, [[M.bot ? 'Choose' : `${esc(nm(0))} chooses first`, () => M.bot ? choose(0, []) : pass(0, () => choose(0, [])), 'go']]);
}
function choose(p, got) { const w = WISHES[M.wish[p]]; sheet(`<h2>${esc(nm(p))}, what do you do?</h2><p>Your wish: ${w[0].toLowerCase()} (${w[1]} points).</p><div class="pick"><button id="sh">Share</button><button id="st" class="go">Steal</button></div>`); const pick = v => { wake(); const g = [...got, v]; if (M.bot) { g.push(Math.random() < FAMILY[M.who][2](M, Math.random)); reveal(g); } else if (!p) pass(1, () => choose(1, g)); else reveal(g); }; $('sh').onclick = () => pick(false); $('st').onclick = () => pick(true); }
function reveal(g) { shut(); const m = M; cur.pick = [null, null]; cur.t2 = 0; mode = 'reveal'; [0, 1].forEach(p => setTimeout(() => { if (M !== m) return; cur.pick = p ? g : [g[0], null]; cur.t2 = p && g[0] === cur.pick[0] ? 0 : 0; tone(g[p] ? 160 : 600, 0, .4, .15, g[p] ? 'sawtooth' : 'triangle'); $('what').textContent = `${nm(p)}: ${g[p] ? 'steal' : 'share'}`; }, 700 + p * 1200)); setTimeout(() => { if (M === m) { const x = split(M.pot, ...g); M.pts = M.pts.map((v, p) => v + x[p]); g.forEach((s, p) => { if (s) M.bad[p]++; }); ending(g); } }, 3300); }
function ending(g) {
  mode = 'end'; M.pick = g; M.raw = [...M.pts]; const won = M.wish.map((k, p) => !!WISHES[k][2](M, p)); won.forEach((y, p) => { if (y) M.pts[p] += WISHES[M.wish[p]][1]; }); const [a, b] = M.pts, w = a === b ? null : a > b ? 0 : 1, bad = M.bad[0] + M.bad[1], book = BOOK(); book.n++; if (g && !g[0] && !g[1]) book.both++; book.betray += bad; if (M.bot && w === 0) book.beat[M.who] = (book.beat[M.who] || 0) + 1; store('kanya:book2', book); pads(); (g && !g[0] && !g[1]) ? nice() : nasty(); $('what').textContent = 'The end';
  const how = !g ? 'The pot was empty. You did that together.' : g[0] && g[1] ? 'You both reached for it. Nobody gets the pot.' : g[0] || g[1] ? `${esc(nm(g[0] ? 0 : 1))} took the whole pot.` : 'You shared the pot.', card = p => `<div>${esc(nm(p))}<span class="big">${M.pts[p]}</span><small>${M.bad[p]} ${M.bad[p] === 1 ? 'betrayal' : 'betrayals'}</small><small><b>Wish:</b> ${WISHES[M.wish[p]][0].toLowerCase()}. ${won[p] ? `Came true, +${WISHES[M.wish[p]][1]}.` : 'Did not happen.'}</small></div>`;
  const { who, len } = M; sheet(`<h2>${w === null ? 'A tie' : esc(nm(w)) + ' wins'}</h2><p>${how}</p><div class="score">${card(0)}${card(1)}</div>`, [['Rematch', () => begin(who, len), 'go'], ['Main menu', home]]);
}

/* ---- input ---- */
function press(p) {
  wake(); if (!M || (M.bot && p === 1)) return;
  if (mode === 'intro' || mode === 'result') { if (ready[p]) return; ready[p] = true; tone(p ? 520 : 440); pads('Tap here'); if (ready[0] && ready[1]) { if (mode === 'intro') go(); else next(); } return; }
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
$('quit').onclick = () => { shut(); $('count').textContent = ''; home(); };
$('snd').onclick = () => { set.mute = !set.mute; $('snd').textContent = set.mute ? 'Unmute' : 'Mute'; store('kanya:set', set); wake(); }; $('snd').textContent = set.mute ? 'Unmute' : 'Mute';

/* ---- loop ---- */
const cv = $('cv'), cx = cv.getContext('2d'); let vis = 1;
function size() { const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(1, Math.round($('stage').clientWidth * d)); cv.height = Math.max(1, Math.round($('stage').clientHeight * d)); }
new ResizeObserver(size).observe($('stage')); size();
const speed = () => (M ? 1 + Math.min(.3, M.i * .04) : 1) * (M && M.tw[M.i] === 'fast' ? 1.35 : 1);
function step(d) {
  t += d; clock += d; const dt = d * (mode === 'play' ? speed() : 1);
  if (mode === 'count') { const was = Math.ceil(cd); cd -= dt * 1.4; const n = Math.ceil(cd); $('count').textContent = n > 0 ? n : ''; if (n !== was) tone(n > 0 ? 440 : 880, 0, .15); if (cd <= 0) { mode = 'play'; $('count').textContent = ''; } }
  else if (mode === 'play') {
    if (M.bot) { const w = ROUNDS[id].bot(cur, 1, bot); if (w && !down[1]) hit(1); else if (!w && down[1]) lift1(1); }
    const was = cur.lola, s0 = cur.show, pot = cur.pot, n0 = id === 'videoke' ? cur.notes.find(n => cur.t > n.a && cur.t < n.b) : null; if (!cur.over) ROUNDS[id].tick(cur, dt);
    if (n0 && (down[0] || down[1]) && t > sing) { sing = t + .13; for (const p of [0, 1]) if (down[p]) tone(scale[n0.pitch] * (p ? 1.5 : 1), 0, .2, .07, p ? 'triangle' : 'square'); }
    if (cur.lola && cur.lola !== was && cur.lola !== 'asleep') tone(cur.lola === 'awake' ? 740 : 240, 0, .2); if (id === 'bell' && cur.show && !s0) cur.show === 'bell' ? [1320, 1760].forEach(f => tone(f, 0, .5, .1, 'sine')) : tone(210, 0, .15); if (id === 'clap' && cur.pot > pot) tone(1400, 0, .05, .2, 'square'), tone(700, 0, .06, .2, 'square');
    if (id === 'paputok' && Math.random() < .12 + cur.t * .02) tone(1800 + Math.random() * 2000, 0, .02, .03, 'square');
    bar(id === 'paputok' || id === 'gift' ? 0 : Math.min(1, cur.t / ROUNDS[id].len)); if (cur.over) over();
  } else if (mode === 'after') { cur.t2 = (cur.t2 || 0) + dt; if (t > 1.6) result(); } else if (mode === 'reveal') cur.t2 = (cur.t2 || 0) + dt;
}
let warm = 0; const jobs = [...Object.keys(window.Ink2.POSE).flatMap(k => [0, 1].map(p => () => window.Ink2.hand(k, p))), ...Array.from({ length: 16 }, (_, i) => () => window.Ink2.prop(i + 1))];
function frame(now) {
  let dt = Math.min(.1, (now - last) / 1000 || 0) * (window.__speed || 1); last = now; while (dt > 0) { const d = Math.min(dt, 1 / 60); step(d); dt -= d; } if (jobs.length && mode !== 'play' && ++warm % 3 === 0) jobs.shift()();
  const S = $('sheet'), h = $('stage').clientHeight, want = S.hidden ? 1 : Math.max(.12, 1 - (S.offsetHeight - (mode === 'home' ? 30 : 0)) / h); vis += (want - vis) * (Math.abs(want - vis) > .4 ? 1 : .25); const k = M && mode !== 'intro' && mode !== 'end' ? M.tw[M.i] : null;
  if (!S.classList.contains('full') || S.hidden) window.Draw(cx, cv.width, cv.height, id || 'title', cur || {}, { time: clock, vis: mode === 'home' ? Math.max(.45, vis) : vis, dark: k === 'dark' && mode === 'play', flip: k === 'flip' && (mode === 'play' || mode === 'after' || mode === 'count') }); requestAnimationFrame(frame);
}
home(); requestAnimationFrame(frame);
window.__k = { state: () => ({ mode, id, M, cur }), begin };
}
