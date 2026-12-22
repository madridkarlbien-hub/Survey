// Tournament Arc: draft screen, battle playback and results. Author: Karl Bien Madrid
{
const $ = i => document.getElementById(i), A = window.Arc, Ink = window.Ink, KEY = 'arc:run', BOOK = 'arc:book';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let R = null, sel = null, undo = [], view = 'cover', stop = null, speed = load('arc:speed', 1);
const F = id => A.byId[id], FORMS = ['', '', 'Form 2', 'Final form'], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const tags = f => `<div class="tags"><i style="background:${A.ELEMENTS[f.el].color}"></i>${A.ELEMENTS[f.el].name}, ${A.TROPES[f.tr].name}</div>`;
const save = () => store(KEY, R), team = () => R.team.filter(Boolean);
const active = t => Object.entries(A.bonuses(t)).filter(([, b]) => b.lv).map(([k]) => (A.ELEMENTS[k] || A.TROPES[k]).name);

function cover() {
  view = 'cover'; $('game').hidden = true; $('cover').hidden = false; const b = load(BOOK, { runs: 0, wins: 0, best: 0 });
  $('rays').innerHTML = Ink.lines(); $('cast').innerHTML = [['raiga', 17, .8], ['mutya', 83, .78], ['alab', 50, 1]].map(([id, x, h]) => Ink.fighter(id).replace('<svg ', `<svg style="left:${x}%;height:${h * 100}%" `)).join('');
  $('menu').innerHTML = (R && !R.done ? `<button class="go" data-m="go">Continue, round ${Math.min(R.round, A.WINS)}</button>` : '') + `<button class="${R && !R.done ? '' : 'go'}" data-m="new">New tournament</button><button data-m="all">Meet the fighters</button>`;
  $('book').textContent = b.runs ? `Tournaments finished: ${b.runs}. Titles: ${b.wins}. Furthest round: ${b.best}.` : '';
}
$('menu').onclick = e => { const m = e.target.closest('button')?.dataset.m; if (m === 'new') { R = A.newRun(Math.floor(Math.random() * 1e9)); save(); draft(); } if (m === 'go') draft(); if (m === 'all') roster(); };
const page = html => { $('cover').hidden = true; $('game').hidden = false; $('game').innerHTML = html; };

function roster() {
  view = 'all'; const tip = (x, set) => Object.values(set).map(s => `<div class="on"><b>${s.name}</b><br>${s.at[0]} fighters: ${s.text[0]}.<br>${s.at[1]} fighters: ${s.text[1]}.</div>`).join('');
  page(`<div id="top"><h2>Meet the fighters</h2><button data-x="home">Back</button></div><div class="sec"><h3>Twenty fighters</h3></div><div id="all">${A.FIGHTERS.map(f => `<div class="card" style="--c:${A.ELEMENTS[f.el].color};border:4px solid #121212"><div class="pic">${Ink.fighter(f.id, { bust: 1 })}</div><span class="cost">${f.cost}</span><div class="t"><h4>${f.name}</h4>${tags(f)}<b>${f.move.name}.</b> ${f.move.text}.<br>“${f.say}”</div></div>`).join('')}</div><div class="sec"><h3>Elements</h3></div><div id="bon">${tip(0, A.ELEMENTS)}</div><div class="sec"><h3>Tropes</h3></div><div id="bon">${tip(0, A.TROPES)}</div>`); scrollTo(0, 0);
}

/* ---- draft ---- */
function draft(keepScroll) {
  view = 'draft'; const y = scrollY, o = A.opponent(R.seed, R.round), cap = A.teamSize(R.round), B = A.bonuses(team()), n = team().length;
  const card = (id, k) => { if (!id) return '<div class="gone">Taken</div>'; const f = F(id), have = A.owned(R, id), mine = new Set(team().map(u => u.id)), full = !R.bench.includes(null) && n >= cap && !have, why = [];
    if (have) why.push('Merges with yours'); else if (!mine.has(id)) for (const [key, s] of [['el', A.ELEMENTS], ['tr', A.TROPES]]) { const c = (B[f[key]]?.n || 0) + 1, g = s[f[key]]; if (g.at.includes(c)) why.push(`Turns on ${g.name} ${c}`); }
    return `<button class="card" data-buy="${k}" style="--c:${A.ELEMENTS[f.el].color}"${R.gold < f.cost || full ? ' disabled' : ''}><div class="pic">${Ink.fighter(id, { bust: 1 })}</div><span class="cost">${f.cost}</span><div class="t"><h4>${f.name}</h4>${tags(f)}${f.move.text}.${why.length ? `<em>${why.join('. ')}</em>` : full ? '<em>No room</em>' : ''}</div></button>`; };
  const slot = (u, a, i) => { const on = sel && sel[0] === a && sel[1] === i ? ' sel' : '', lock = a === 'team' && i >= cap; return u ? `<button class="slot${a === 'bench' ? ' b' : ''}${on}" data-s="${a}" data-i="${i}" aria-pressed="${!!on}">${u.form > 1 ? `<u>${FORMS[u.form]}</u>` : ''}${Ink.fighter(u.id, { bust: 1 })}${F(u.id).name}</button>` : `<button class="slot no${a === 'bench' ? ' b' : ''}" data-s="${a}" data-i="${i}"${lock || !sel ? ' disabled' : ''}>${a === 'bench' ? 'Bench' : lock ? `Opens round ${i === 3 ? 3 : 5}` : i ? 'Open' : 'Front'}</button>`; };
  const s = sel && R[sel[0]][sel[1]], sf = s && F(s.id);
  page(`<div id="top"><h2>Tournament Arc</h2><b>Round ${R.round} of ${A.WINS}</b><b>Lives ${R.lives}</b><b>Budget ${R.gold}</b><button data-x="home">Menu</button></div><div id="track" aria-hidden="true">${Array.from({ length: A.WINS }, (_, i) => `<i class="${i < R.round - 1 ? 'w' : i === R.round - 1 ? 'n' : ''}"></i>`).join('')}</div>
  <div id="foe"><div><p>Next opponent</p><h3>${o.name}</h3><p>${active(o.team).length ? 'Bonuses: ' + active(o.team).join(', ') + '.' : 'No team bonuses.'} First in line is hit first.</p></div><div id="foes">${o.team.map(u => `<div>${Ink.fighter(u.id, { bust: 1 })}${F(u.id).name}${u.form > 1 ? '<br>Form 2' : ''}</div>`).join('')}</div></div>
  <div class="sec"><h3>Sign a fighter</h3><p>Two of the same fighter merge into a stronger form.</p></div><div id="shop">${R.shop.map(card).join('')}</div>
  <div class="sec"><h3>Your team, ${n} of ${cap}</h3><p>${sel ? 'Now tap a spot to move there.' : 'The first in line takes the hits. Tap a fighter to move or sell.'}</p></div><div class="slots">${R.team.map((u, i) => slot(u, 'team', i)).join('')}${R.bench.map((u, i) => slot(u, 'bench', i)).join('')}</div>
  ${sf ? `<div id="info"><h3>${sf.name}${s.form > 1 ? ', ' + FORMS[s.form] : ''}</h3><p>“${sf.say}”</p><p><b>${sf.move.name}.</b> ${sf.move.text}. Health ${Math.round(sf.hp * A.FORM[s.form])}, attack ${Math.round(sf.atk * A.FORM[s.form])}, usually aims at the ${sf.aim}.</p><div class="row"><button data-x="sell">Sell for ${A.sellFor(s)}</button><button data-x="drop">Cancel</button></div></div>` : ''}
  <div class="sec"><h3>Team bonuses</h3><p>Counts different fighters on the team, not the bench.</p></div><div id="bon">${Object.entries(B).sort((a, b) => b[1].lv - a[1].lv || b[1].n - a[1].n).map(([k, b]) => { const g = A.ELEMENTS[k] || A.TROPES[k], nx = b.lv === 2 ? null : g.at[b.lv]; return `<div class="${b.lv ? 'on' : ''}"><b>${g.name} ${b.n}${nx ? ' of ' + nx : ''}</b><br>${g.text[b.lv ? b.lv - 1 : 0]}.</div>`; }).join('') || '<div>Sign two fighters who share an element or a trope.</div>'}</div>
  <div id="acts"><button class="go" data-x="fight"${n ? '' : ' disabled'}>Fight</button><button data-x="roll"${R.gold < A.ROLL ? ' disabled' : ''}>New shop (1)</button><button data-x="lock" aria-pressed="${R.lock}">${R.lock ? 'Shop kept' : 'Keep shop'}</button><button data-x="undo"${undo.length ? '' : ' disabled'}>Undo</button></div>`);
  if (keepScroll) scrollTo(0, y); else scrollTo(0, 0);
}
const mark = () => { undo.push(JSON.stringify(R)); if (undo.length > 20) undo.shift(); };
$('game').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, again = () => { save(); draft(true); const q = d.buy ? `[data-buy="${d.buy}"]` : d.s ? `[data-s="${d.s}"][data-i="${d.i}"]` : `[data-x="${d.x}"]`; $('game').querySelector(q)?.focus({ preventScroll: true }); };
  if (d.buy) { mark(); if (!A.buy(R, +d.buy)) undo.pop(); sel = null; return again(); }
  if (d.s) { const i = +d.i; if (!sel) sel = [d.s, i]; else { const [a, j] = sel, u = R[a][j], v = R[d.s][i], cap = A.teamSize(R.round); sel = null; if (!(a === d.s && i === j) && !(d.s === 'team' && a === 'bench' && !v && team().length >= cap)) { mark(); R[d.s][i] = u; R[a][j] = v; } } return again(); }
  const x = d.x;
  if (x === 'home') { stop?.(); return cover(); }
  if (x === 'sell' && sel) { mark(); R.gold += A.sellFor(R[sel[0]][sel[1]]); R[sel[0]][sel[1]] = null; sel = null; return again(); }
  if (x === 'drop') { sel = null; return again(); }
  if (x === 'roll' && R.gold >= A.ROLL) { undo = []; R.gold -= A.ROLL; A.roll(R); return again(); }
  if (x === 'lock') { R.lock = !R.lock; return again(); }
  if (x === 'undo' && undo.length) { R = JSON.parse(undo.pop()); sel = null; return again(); }
  if (x === 'fight') { undo = []; sel = null; const t = team(); R.team = [...t, ...Array(5).fill(null)].slice(0, 5); return fight(); }
  if (x === 'speed') { speed = speed === 1 ? 2 : 1; store('arc:speed', speed); b.textContent = `Speed ${speed}x`; }
  if (x === 'skip') stop?.(true);
  if (x === 'next') { R.done ? cover() : draft(); }
};

/* ---- battle playback ---- */
const SPOT = [[42, 70], [36, 99], [27, 66], [20, 97], [10, 80]], SFX = ['BLAG!', 'TUGSH!', 'WASAK!', 'KRAK!', 'BOOM!'];
function fight() {
  view = 'fight'; const o = A.opponent(R.seed, R.round), b = A.battle(R.team, o.team, o.power), dmg = b.units.map(() => 0); b.log.forEach(l => { if (l[1] === 'hit' && l[2] >= 0) dmg[l[2]] += l[4]; });
  // The result is saved first, so closing the page in the middle of a fight cannot undo a loss.
  const round = R.round, best = b.units.filter(u => u.side === 0).sort((x, y) => dmg[y.n] - dmg[x.n])[0]; A.next(R, b.win); if (R.round > A.WINS || R.lives <= 0) { R.done = R.round > A.WINS ? 'win' : 'out'; const k = load(BOOK, { runs: 0, wins: 0, best: 0 }); k.runs++; k.wins += R.done === 'win'; k.best = Math.max(k.best, round); store(BOOK, k); } save();
  page(`<div id="vs"><h2>Your team vs ${o.name}</h2><div class="row"><button data-x="speed">Speed ${speed}x</button><button data-x="skip">Skip to result</button></div></div><div id="ring">${b.units.map(u => `<div class="u s${u.side}" id="u${u.n}" style="left:${u.side ? 100 - SPOT[u.i][0] : SPOT[u.i][0]}%;top:${SPOT[u.i][1]}%;z-index:${Math.round(SPOT[u.i][1] / 10)}"><div class="hp"><i style="width:100%"></i><s style="width:${Math.min(100, u.sh / u.max * 100)}%"></s></div><div class="en"><i style="width:${u.en}%"></i></div><div class="f">${Ink.fighter(u.id)}</div></div>`).join('')}<div id="cut"></div></div><div id="after" aria-live="polite"></div>`); scrollTo(0, 0);
  const el = b.units.map(u => $('u' + u.n)), ring = $('ring'); let i = 0, t = -.5, hold = 0, last = performance.now(), run = true, sx = 0; const big = [0, 0];
  const go = (e, k, ms) => { if (!calm) e.animate(k, { duration: ms / speed, easing: 'ease-out' }); }, pos = n => [parseFloat(el[n].style.left), parseFloat(el[n].style.top) - 16];
  const pop = (n, text, cls = '') => { const p = document.createElement('div'), [x, y] = pos(n); p.className = 'pop ' + cls; p.textContent = text; p.style.left = x + (sx++ % 3 - 1) * 3 + '%'; p.style.top = y + '%'; ring.append(p); p.animate([{ marginTop: 0, opacity: 1 }, { marginTop: '-34px', opacity: 1, offset: .7 }, { marginTop: '-44px', opacity: 0 }], { duration: 750 / speed }).onfinish = () => p.remove(); };
  function show([, k, n, ...a]) {
    const e = n >= 0 ? el[n] : null, side = n >= 0 ? b.units[n].side : 0, dir = side ? -1 : 1;
    if (k === 'swing') go(e.querySelector('.f'), [{ transform: 'none' }, { transform: `translateX(${dir * 26}%) rotate(${dir * 9}deg)` }, { transform: 'none' }], 260);
    if (k === 'hit') { const [v, d, kind] = a, w = b.units[v].side ? 1 : -1; go(el[v].querySelector('.f'), [{ transform: 'none' }, { transform: `translateX(${w * 12}%) rotate(${w * 8}deg)`, filter: 'invert(1)' }, { transform: 'none' }], kind === 'big' ? 380 : 180); pop(v, d, kind === 'big' ? 'big' : '');
      if (kind === 'big' && performance.now() - big[0] > 260) { big[0] = performance.now(); const s = document.createElement('div'); s.className = 'sfx'; s.textContent = SFX[big[1]++ % 5]; const [x, y] = pos(v); s.style.left = Math.max(22, Math.min(78, x)) + '%'; s.style.top = y - 14 + '%'; ring.append(s); s.animate([{ scale: .4, opacity: 0 }, { scale: 1.15, opacity: 1, offset: .2 }, { scale: 1, opacity: 1, offset: .75 }, { scale: 1, opacity: 0 }], { duration: 620 / speed }).onfinish = () => s.remove(); go(ring, [{ transform: 'none' }, { transform: 'translate(7px,-5px)' }, { transform: 'translate(-6px,4px)' }, { transform: 'none' }], 240); } }
    if (k === 'stat') { const [h, s, en] = a, m = b.units[n].max; e.querySelector('.hp i').style.width = h / m * 100 + '%'; e.querySelector('.hp s').style.width = Math.min(100, s / m * 100) + '%'; e.querySelector('.en i').style.width = en + '%'; }
    if (k === 'dodge') { pop(n, 'Iwas!'); go(e.querySelector('.f'), [{ transform: 'none' }, { transform: `translateX(${-dir * 40}%)`, opacity: .4 }, { transform: 'none' }], 300); }
    if (k === 'heal') pop(n, 'Heal'); if (k === 'weak') pop(n, 'Weaker');
    if (k === 'stun') { pop(n, 'Stunned'); e.classList.add('stun'); e.dataset.until = t + a[0]; }
    if (k === 'bond') n.forEach(x => pop(x, 'Para sa kanya!', 'big'));
    if (k === 'fall') { e.style.opacity = .22; e.querySelector('.f').style.transform = `rotate(${-dir * 84}deg)`; e.querySelector('.hp').style.visibility = e.querySelector('.en').style.visibility = 'hidden'; }
    if (k === 'move') { const f = F(b.units[n].id), c = $('cut'); hold = .85; c.innerHTML = `<div class="band s${side}" style="--c:${A.ELEMENTS[f.el].color}">${Ink.lines('#fff', 30)}${Ink.fighter(f.id, { bust: 1, cls: 'who' })}<b><small>${f.name}</small>${a[0]}</b></div>`; const q = c.firstChild; if (calm) setTimeout(() => q.remove(), 700); else q.animate([{ transform: `translateX(${-dir * 100}%)` }, { transform: 'none', offset: .22 }, { transform: `translateX(${dir * 3}%)`, offset: .82 }, { transform: `translateX(${dir * 105}%)` }], { duration: 850 / speed, easing: 'ease-in-out' }).onfinish = () => q.remove(); }
  }
  function done() {
    if (!run) return; run = false; stop = null; const f = F(best.id), end = R.done;
    $('after').innerHTML = `<div id="res">${Ink.fighter(best.id, { bust: 1 })}<div><h2>${end === 'win' ? 'Champions!' : end ? 'Knocked out' : b.win ? 'You win' : 'You lose this one'}</h2><p>${end === 'win' ? 'Eight schools, eight wins. Your team takes the title.' : end ? `Your tournament ends at round ${round}. ${o.name} moves on.` : b.win ? `${o.name} is out. ${R.lives} ${R.lives === 1 ? 'life' : 'lives'} left.` : `${o.name} will wait for a rematch. ${R.lives} ${R.lives === 1 ? 'life' : 'lives'} left. Look at who they aim for, and change your line.`}</p><p><b>${f.name}</b> did the most damage for you, ${Math.round(dmg[best.n]).toLocaleString('en-US')}. “${f.say}”</p><button class="go" data-x="next">${end ? 'Back to the cover' : 'Back to the draft'}</button></div></div>`;
    $('game').querySelectorAll('[data-x="skip"],[data-x="speed"]').forEach(x => { x.disabled = true; }); $('after').querySelector('button').focus({ preventScroll: true }); $('after').scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' });
  }
  stop = finish => { if (finish) { while (i < b.log.length) { const l = b.log[i++]; if (l[1] === 'stat' || l[1] === 'fall') show(l); } $('cut').innerHTML = ''; done(); } else { run = false; stop = null; } };
  requestAnimationFrame(function step(now) {
    if (!run) return; let dt = Math.min(.1, (now - last) / 1000) * speed; last = now;
    if (hold > 0) hold -= dt; else { t += dt; while (i < b.log.length && b.log[i][0] <= t && hold <= 0) show(b.log[i++]); el.forEach(e => { if (e.dataset.until && t > +e.dataset.until) { e.classList.remove('stun'); delete e.dataset.until; } }); }
    if (i >= b.log.length && hold <= 0) return setTimeout(done, 500 / speed); requestAnimationFrame(step);
  });
}

function boot(d) { const r = d?.R || load(KEY, null); if (r && Array.isArray(r.team) && Array.isArray(r.shop) && r.shop.every(x => !x || A.byId[x])) R = r; d?.on && R && !R.done ? draft() : cover(); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ R, on: view === 'draft' || view === 'fight' })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
