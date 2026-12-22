// Aswang sa Baryo: the page. A case is a seed plus a list of actions, so it can always be rebuilt.
// Author: Karl Bien Madrid
{
const $ = i => document.getElementById(i), B = window.Baryo, A = window.Art;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'baryo:game', STAT = 'baryo:stats';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const SPOT = { kapilya: [16, 71], tindahan: [38, 86], balon: [57, 82], palayan: [82, 62], ilog: [84, 90] };
const COST = { talk: 1, search: 1, oil: 2, eyes: 2, wrong: 4 };
const SECRET = ['were meeting a sweetheart nobody is supposed to know about', 'were losing the harvest money at cards', 'were selling a borrowed carabao', 'were crying alone and did not want anyone to ask', 'were stealing mangoes from the Kapitan'];
let G = null, C = null, st = load(STAT, { won: 0, played: 0, streak: 0, best: 0, daily: {} });

const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const name = v => B.person(v).name, place = p => p === B.HOME ? 'Home' : B.PLACES[p].name;
const spent = () => G.log.reduce((s, a) => s + COST[a[0]], 0), left = () => B.LEVELS[C.level].budget - spent();
const clock = used => { const m = 17 * 60 + (24 - B.LEVELS[C.level].budget + used) * 30, h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${m % 60 ? '30' : '00'} ${h >= 12 ? 'PM' : 'AM'}`; };
const did = (k, v) => G.log.some(a => a[0] === k && a[1] === v), used = k => G.log.find(a => a[0] === k);
const hours = n => { const h = Math.floor(n / 2), m = n % 2 ? '30 min' : ''; return [h ? h + (h > 1 ? ' hours' : ' hour') : '', m].filter(Boolean).join(' ') || 'no time'; };
const keep = () => store(KEY, G);

/* ---- sound: crickets, a tick, a bell ---- */
let ac = null, bed = null;
function tone(f, t, len, vol, type = 'sine') { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + len); }
const sfx = { tik: () => { tone(950, 0, .05, .12, 'square'); tone(820, .16, .05, .06, 'square'); }, bell: () => { tone(330, 0, 2.2, .2); tone(827, 0, 1.4, .08); }, bad: () => { tone(90, 0, 1.2, .3, 'sawtooth'); tone(95, .05, 1.2, .2, 'sawtooth'); }, dawn: () => [392, 494, 587, 784].forEach((f, i) => tone(f, i * .16, .9, .12)) };
$('snd').onclick = () => {
  if (ac) { clearInterval(bed); ac.close(); ac = null; $('snd').textContent = 'Sound on'; return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  $('snd').textContent = 'Sound off';
  bed = setInterval(() => { if (Math.random() < .75) { const f = 4100 + Math.random() * 500; for (let i = 0; i < 4; i++) tone(f, i * .06, .045, .012); } }, 420);
};

/* ---- dialogs ---- */
const dlg = $('dlg');
function show(html, acts = [], must) {
  dlg.innerHTML = `<div class="d">${html}<div class="row">${acts.map((a, i) => `<button data-i="${i}" class="${a[2] || ''}"${a[3] ? ' disabled' : ''}>${a[0]}</button>`).join('')}</div></div>`;
  dlg.querySelectorAll('.row button').forEach(b => { b.onclick = () => { const f = acts[b.dataset.i][1]; if (f) f(); else dlg.close(); }; });
  dlg.oncancel = e => { if (must) e.preventDefault(); };
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
dlg.addEventListener('click', e => { if (e.target === dlg && !dlg.dataset.must) dlg.close(); });
dlg.addEventListener('close', () => { delete dlg.dataset.must; });

/* ---- title ---- */
function title() {
  $('play').hidden = true; $('title').hidden = false;
  const d = st.daily[day()], cur = G && !G.end;
  $('modes').innerHTML = (cur ? '<button class="go" data-m="resume"><b>Continue</b><span>Your case is still open.</span></button>' : '') +
    `<button data-m="daily"${d ? ' disabled' : ''} class="${cur ? '' : 'go'}"><b>Tonight's case</b><span>${d ? 'Done. A new one comes tomorrow.' : 'The same case for everyone today.'}</span></button>` +
    Object.entries(B.LEVELS).map(([k, l]) => `<button data-m="${k}"><b>${l.name}</b><span>${l.note}</span></button>`).join('');
  $('stats').textContent = st.played ? `Caught ${st.won} of ${st.played}. Current streak ${st.streak}, best ${st.best}.` : '';
}
$('modes').onclick = e => {
  const m = e.target.closest('button')?.dataset.m; if (!m) return;
  if (m === 'resume') return open();
  const begin = () => { dlg.close(); m === 'daily' ? start(day(), 'karaniwan', true) : start(Math.random().toString(36).slice(2, 10), m, false); };
  if (G && !G.end) return show('<h2>Leave your open case?</h2><p>It will count as unsolved.</p>', [['Start the new case', () => { tally(false); begin(); }, 'go'], ['Keep my case']]);
  begin();
};
function start(seed, level, daily) { G = { seed, level, daily, log: [], marks: {}, bad: [], end: null }; keep(); open(); if (!load('baryo:seen', 0)) { store('baryo:seen', 1); help(); } }
function open() { C = B.generate(G.seed, G.level); $('title').hidden = true; $('play').hidden = false; draw(); scrollTo(0, 0); if (G.end) finish(); }

function help() {
  show(`<h2>How to play</h2><ul>
  <li><b>One neighbor is the aswang.</b> They were alone at the scene when the victim screamed, so they lie about where they were at that hour. Everything else they tell you is true.</li>
  <li><b>Everyone else tells the truth</b> and names every person they saw. If someone says they were at the store, but the people at the store never saw them, one of them is lying.</li>
  ${C && C.liarRule ? '<li><b>In Mahirap, one innocent neighbor also lies once</b> about where they were, to hide a secret. Others may still have seen them.</li>' : ''}
  <li><b>Traces belong to the aswang.</b> Match them to hair, footwear and what people carry.</li>
  <li><b>Two signs name the creature.</b> You need the right weapon as well as the right person.</li>
  <li>Talking or searching takes 30 minutes. The oil and the eye test take an hour. A wrong accusation costs 2 hours, and a second one ends the case.</li></ul>
  <p>You never have to guess. Every case can be solved with time to spare.</p><p><small>Aswang stories change from province to province. These rules are how this barrio tells them.</small></p>`, [['Got it', null, 'main']]);
}
$('help').onclick = help;
$('quit').onclick = title;

/* ---- drawing the page ---- */
const clash = (v, t) => C.level === 'madali' && did('talk', v) && C.claim[v][t] !== B.HOME && C.cast.some(u => u !== v && did('talk', u) && (C.claim[u][t] === C.claim[v][t] ? !(C.seen[u][t].includes(v) && C.seen[v][t].includes(u)) : C.seen[u][t].includes(v) || C.seen[v][t].includes(u)));
const found = () => G.log.filter(a => a[0] === 'search').flatMap(a => C.finds[a[1]].map(f => ({ ...f, place: a[1] })));
const signs = () => found().filter(f => f.type === 'sign').map(f => f.key);
const cells = (v, t) => `${place(C.claim[v][t])}<small>${C.claim[v][t] === B.HOME ? 'alone' : C.seen[v][t].length ? 'with ' + C.seen[v][t].map(u => name(u).split(' ').pop()).join(', ') : 'saw no one'}</small>`;
function draw() {
  const n = left(), max = B.LEVELS[C.level].budget;
  $('clock').textContent = n > 0 ? clock(spent()) : '5:00 AM';
  $('map').innerHTML = A.scene(1 - Math.max(0, n) / max) + Object.keys(B.PLACES).map(p => `<button data-p="${p}" style="left:${SPOT[p][0]}%;top:${SPOT[p][1]}%" class="${p === C.scene ? 'scene ' : ''}${did('search', p) ? 'done' : ''}">${B.PLACES[p].name}</button>`).join('');
  $('brief').innerHTML = `Last night at <b>${B.SLOTS[C.slot]}</b>, someone was attacked <b>${B.PLACES[C.scene].at}</b>. They lived, but remember nothing. ${n > 0 ? `You have ${hours(n)} until sunrise.` : 'The sun is rising. Accuse someone now.'} Tap a place to search it, or a neighbor to talk.`;
  $('line').innerHTML = C.cast.map(v => { const p = B.person(v), m = G.marks[v]; return `<button data-v="${v}" class="${m === 1 ? 'sus' : m === 2 ? 'clear' : ''}">${A.figure(p)}${p.name.split(' ').pop()}<small>${did('talk', v) ? 'talked' : p.job}</small></button>`; }).join('');
  const oil = used('oil'), eye = used('eyes');
  $('tools').innerHTML = `<button class="go" data-t="accuse">Accuse someone</button><button data-t="oil"${oil || n < 2 ? ' disabled' : ''}>Lola's oil<small>${oil ? 'Used' : 'Tests three people at once'}</small></button><button data-t="eyes"${eye || n < 2 ? ' disabled' : ''}>Look in their eyes<small>${eye ? 'Used' : 'Tests one person for sure'}</small></button>`;
  const hot = t => t === C.slot ? ' class="hot"' : '';
  $('grid').innerHTML = `<thead><tr><th>Tap to mark</th>${B.SLOTS.map((s, t) => `<th${hot(t)}>${s}</th>`).join('')}</tr></thead><tbody>` + C.cast.map(v => {
    const p = B.person(v), m = G.marks[v] || 0;
    return `<tr><th><button data-k="${v}" class="m${m}">${p.name.split(' ').pop()}<small>${['no mark', 'suspect', 'cleared'][m]}</small></button></th>` + B.SLOTS.map((s, t) => did('talk', v) ? `<td class="${t === C.slot ? 'hot ' : ''}${clash(v, t) ? 'clash' : ''}">${cells(v, t)}</td>` : `<td${hot(t)}><small>not asked</small></td>`).join('') + '</tr>'; }).join('') + '</tbody>';
  const tests = [];
  if (oil) tests.push(`The oil ${oil[1].includes(C.aswang) ? 'boiled near' : 'stayed still near'} ${oil[1].map(name).join(', ')}.`);
  if (eye) tests.push(`${name(eye[1])}'s eyes ${eye[1] === C.aswang ? 'showed you upside down. Aswang.' : 'looked human.'}`);
  G.bad.forEach(v => tests.push(`You accused ${name(v)}. They are human.`));
  C.cast.filter(v => did('talk', v) && C.hint[v]).forEach(v => tests.push(`${name(v)}: “${C.hint[v].text}”`));
  const f = found();
  $('ev').innerHTML = f.map(x => `<li>${x.text} <small>${place(x.place)}</small></li>`).join('') + tests.map(t => `<li>${t}</li>`).join('') || '<li>Nothing yet. Start where the attack happened.</li>';
  const sg = signs();
  $('lore').innerHTML = Object.values(B.KINDS).map(k => `<div class="${sg.some(s => !k.signs.includes(s)) ? 'out' : ''}"><b>${k.name}</b>${k.signs.map(s => sg.includes(s) ? `<mark>${B.SIGNS[s].name}</mark>` : B.SIGNS[s].name).join(' + ')}<br><small>Weapon: ${B.COUNTERS[k.counter].name}</small></div>`).join('');
}

/* ---- actions ---- */
const act = a => { G.log.push(a); keep(); draw(); };
const spend = n => { if (left() >= n) return true; show('<h2>No time left</h2><p>The sky is turning. You have to accuse someone now.</p>', [['Accuse someone', accuse, 'go'], ['Look at my notes']]); return false; };
$('map').onclick = e => {
  const p = e.target.closest('button')?.dataset.p; if (!p) return;
  if (!did('search', p)) { if (!spend(1)) return; act(['search', p]); sfx.tik(); }
  show(`<h2>${B.PLACES[p].name}</h2>${C.finds[p].map(f => `<p class="say">${f.text}</p>`).join('')}`, [['Back to the barrio', null, 'main']]);
};
$('line').onclick = e => {
  const v = e.target.closest('button')?.dataset.v; if (!v) return; const p = B.person(v);
  const head = say => `<div class="who">${A.figure(p)}<div><h2>${p.name}</h2><p>${p.job[0].toUpperCase() + p.job.slice(1)}. Has ${B.TRAITS.hair[p.hair]}, ${B.TRAITS.feet[p.feet]}, ${B.TRAITS.scent[p.scent]}.</p></div></div><p class="say">“${say}”</p>`;
  const told = () => show(head(p.hi) + `<table><thead><tr>${B.SLOTS.map((s, t) => `<th class="${t === C.slot ? 'hot' : ''}">${s}</th>`).join('')}</tr></thead><tbody><tr>${B.SLOTS.map((s, t) => `<td class="${t === C.slot ? 'hot' : ''}">${cells(v, t)}</td>`).join('')}</tr></tbody></table><p>“${C.hint[v] ? C.hint[v].text : C.chat[v]}”</p>`, [['Back to the barrio', null, 'main']]);
  if (did('talk', v)) return told();
  show(head('Good evening. Is it true, what they are saying?'), [['Ask about last night (30 min)', () => { if (!spend(1)) return; act(['talk', v]); told(); }, 'main'], ['Not now']]);
};
$('grid').onclick = e => { const v = e.target.closest('button')?.dataset.k; if (!v) return; G.marks[v] = ((G.marks[v] || 0) + 1) % 3; keep(); draw(); document.querySelector(`[data-k="${v}"]`).focus(); };
$('tools').onclick = e => {
  const t = e.target.closest('button')?.dataset.t;
  if (t === 'accuse') accuse();
  if (t === 'oil') choose('Lola\'s oil', 'It boils when an aswang is near. Pick exactly three people. This takes an hour and works once.', 3, 'Heat the oil', ids => { act(['oil', ids]); const y = ids.includes(C.aswang); y ? sfx.bad() : sfx.tik(); show(`<h2>${y ? 'The oil boils' : 'The oil is still'}</h2><p class="say">${y ? 'It spits and climbs the glass. One of these three is not human.' : 'Not one bubble. All three are human.'}</p><p>${ids.map(name).join(', ')}</p>`, [['Back to the barrio', null, 'main']]); });
  if (t === 'eyes') choose('Look in their eyes', 'In the eyes of an aswang, your reflection hangs upside down. Pick one person. This takes an hour and works once.', 1, 'Look closely', ids => { act(['eyes', ids[0]]); const y = ids[0] === C.aswang; y ? sfx.bad() : sfx.tik(); show(`<div class="who">${A.figure(B.person(ids[0]), y)}<div><h2>${name(ids[0])}</h2></div></div><p class="say">${y ? 'You see yourself in their eyes, upside down. You smile and pretend you saw nothing.' : 'You see yourself, right side up and very tired. They are human.'}</p>`, [['Back to the barrio', null, 'main']]); });
};
const people = on => `<div class="opt">${C.cast.map(v => `<button data-o="${v}" aria-pressed="${on.includes(v)}" class="${on.includes(v) ? 'on' : ''}"${G.bad.includes(v) ? ' disabled' : ''}>${name(v)}</button>`).join('')}</div>`;
function choose(h, text, n, label, done) {
  let on = [];
  const paint = f => { show(`<h2>${h}</h2><p>${text}</p>${people(on)}`, [[label, () => done(on), 'main', on.length !== n], ['Not now']]);
    dlg.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => { const v = b.dataset.o; on = on.includes(v) ? on.filter(x => x !== v) : n === 1 ? [v] : on.length < n ? [...on, v] : on; paint(v); }; });
    if (f) dlg.querySelector(`[data-o="${f}"]`).focus(); };
  paint();
}
function accuse() {
  let who = null, arm = null;
  const paint = f => {
    show(`<h2>Who is the aswang?</h2>${people(who ? [who] : [])}<h2>What do you bring?</h2><div class="opt two">${Object.entries(B.COUNTERS).map(([k, c]) => `<button data-c="${k}" aria-pressed="${arm === k}" class="${arm === k ? 'on' : ''}">${c.name}<small>${c.what}</small></button>`).join('')}</div>${G.bad.length ? '<p><b>This is your last accusation.</b></p>' : ''}`, [['Accuse', () => verdict(who, arm), 'go', !who || !arm], ['Not yet']]);
    dlg.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => { who = b.dataset.o; paint(`[data-o="${who}"]`); }; });
    dlg.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { arm = b.dataset.c; paint(`[data-c="${arm}"]`); }; });
    if (f) { const el = dlg.querySelector(f), y = el.offsetTop; el.focus({ preventScroll: true }); if (y > dlg.clientHeight - 80) dlg.scrollTop = y - 120; }
  };
  paint();
}
function verdict(who, arm) {
  if (who !== C.aswang) {
    const time = left();
    G.bad.push(who); G.marks[who] = 2;
    if (G.bad.length > 1 || time < COST.wrong) { G.end = { win: false, why: G.bad.length > 1 ? 'wrong' : 'dawn' }; tally(false); keep(); draw(); sfx.bad(); return finish(); }
    act(['wrong', who]); sfx.bad();
    return show(`<div class="who">${A.figure(B.person(who))}<div><h2>${name(who)} is human</h2></div></div><p class="say">They cry, and the whole barrio watches you make them cry. It takes two hours to calm everyone down.</p><p><b>One more mistake and nobody will help you.</b></p>`, [['Keep looking', null, 'main']]);
  }
  const win = arm === B.KINDS[C.kind].counter;
  G.end = { win, why: win ? 'caught' : 'weapon', left: Math.max(0, left()), arm }; tally(win); keep(); draw(); win ? (sfx.bell(), sfx.dawn()) : sfx.bad(); finish();
}
function tally(win) {
  st.played++; if (win) { st.won++; st.streak++; st.best = Math.max(st.best, st.streak); } else st.streak = 0;
  if (G.daily) st.daily = { [G.seed]: win ? 1 : -1 };
  store(STAT, st);
}
function why() {
  const a = C.aswang, y = C.claim[a][C.slot], t = B.SLOTS[C.slot], there = C.cast.filter(v => v !== a && v !== C.liar && C.claim[v][C.slot] === y && y !== B.HOME), out = [];
  if (y === B.HOME) out.push(`At ${t}, ${name(a)} claimed to be home alone. Nobody could confirm it.`);
  else if (there.length) out.push(`At ${t}, ${name(a)} claimed to be ${B.PLACES[y].at}. ${there.map(name).join(' and ')} ${there.length > 1 ? 'were' : 'was'} there and never saw them.`);
  else out.push(`At ${t}, ${name(a)} claimed to be ${B.PLACES[y].at}. Nobody else was there to confirm it.`);
  const tr = C.traces.map(k => B.TRAITS[k][B.person(a)[k]]), also = B.byWords(C).filter(v => v !== a);
  out.push(`The traces pointed to someone who ${tr.map((x, i) => C.traces[i] === 'hair' ? 'has ' + x : x).join(' and ')}.`);
  if (also.length) out.push(`${also.map(name).join(', ')} could not be ruled out by words alone, but the traces do not fit them.`);
  if (C.liar) out.push(`${name(C.liar)} lied too. They ${SECRET[C.seed.length ? C.seed.charCodeAt(0) % SECRET.length : 0]}.`);
  out.push(`${B.KINDS[C.kind].signs.map(s => B.SIGNS[s].name).join(' and ')} together mean ${B.KINDS[C.kind].name}. Weapon: ${B.COUNTERS[B.KINDS[C.kind].counter].name}.`);
  return `<h3>How it fits together</h3><ul>${out.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function finish() {
  const e = G.end, k = B.KINDS[C.kind], a = name(C.aswang);
  const head = e.win ? `${a} was the ${k.name}` : e.why === 'weapon' ? `${a} got away` : 'The aswang is still out there';
  const text = e.win ? `You faced the creature that ${k.what}, and you brought the right weapon. ${e.left ? `The barrio sleeps with ${hours(e.left)} left before sunrise.` : 'The sun rises as it falls.'}` : e.why === 'weapon' ? `You had the right person. But ${B.COUNTERS[e.arm].name.toLowerCase()} does nothing to a ${k.name}, and it was gone before you could try again.` : `It was ${a} all along, a ${k.name}. ${e.why === 'dawn' ? 'You ran out of night.' : 'After two wrong accusations, nobody would open their door to you.'}`;
  const share = `Aswang sa Baryo, ${G.daily ? G.seed : B.LEVELS[G.level].name}: ${e.win ? `caught the ${k.name} with ${hours(e.left)} to spare` : 'it got away'}${G.bad.length ? ', one wrong accusation' : ''}.`;
  dlg.dataset.must = 1;
  show(`<div class="pic">${A.beast(C.kind)}</div><h2>${esc(head)}</h2><p>${text}</p>${why()}<p id="cp" role="status"></p>`, [['Another case', () => { dlg.close(); start(Math.random().toString(36).slice(2, 10), G.level, false); }, 'main'], ['Copy result', () => { navigator.clipboard.writeText(share).then(() => { $('cp').textContent = 'Copied.'; }, () => { $('cp').textContent = share; }); }], ['Main menu', () => { dlg.close(); title(); }]], true);
}

/* ---- begin ---- */
function boot(d) {
  const g = d && d.G ? d.G : load(KEY, null);
  if (g && g.seed && B.LEVELS[g.level] && Array.isArray(g.log)) G = g;
  $('poster').innerHTML = A.beast('manananggal').replace('<svg ', '<svg preserveAspectRatio="xMidYMin slice" ');
  if (d && d.on && G) open(); else title();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ G, on: !$('play').hidden }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
