// Tests for logic.js: tables, proof, repeatable runs, balance. Run: node barrio/logic.test.js   Author: Karl Bien Madrid
require('./logic.js'); const T = globalThis.Town, t0 = Date.now(), RUNS = +process.argv[2] || 400;
const by = a => Object.fromEntries(a.map(x => [x.id, x])), P = by(T.PEOPLE), S = by(T.SIGNS), W = by(T.WARDS), TL = by(T.TOOLS), C = by(T.CREATURES), R = by(T.ROOMS);
let bad = 0; const seen = {}, fail = (...a) => { const k = a[0]; seen[k] = (seen[k] || 0) + 1; bad++; if (seen[k] < 4) console.log('FAIL', ...a); }, ok = (c, ...a) => { if (!c) fail(...a); };

/* tables */
ok(T.PEOPLE.length === 24 && T.CREATURES.length === 8 && T.SIGNS.length >= 25, 'counts');
for (const p of T.PEOPLE) { for (const k in T.LOOKS) ok(T.LOOKS[k].includes(p.look[k]), 'look', p.id, k); p.tags.forEach(t => ok(T.TAGS[t], 'tag', p.id, t)); p.ties.forEach(t => ok(P[t.who], 'tie', p.id)); ok(T.ABILITIES[p.ability] && T.HOMES[p.home], 'person', p.id); for (const k of 'katxmbs') ok(p.lines[k], 'line', p.id, k); }
for (const c of T.CREATURES) ok(T.SIGNS.filter(s => s.creature === c.id && !s.needs).length >= 4 && c.wards.length, 'creature', c.id);
for (const s of T.SIGNS) { s.why.forEach(t => ok(T.TAGS[t] && T.PEOPLE.some(p => p.tags.includes(t)), 'why', s.id, t)); ok(!s.needs || TL[s.needs], 'needs', s.id); }
for (const r of T.ROOMS) for (const n of r.near) ok(R[n].near.includes(r.id), 'near', r.id, n);

/* players. miss: chance not to see a faint mark (a clear one is missed far less often). They only read the view. */
const KIND = { // ask: checks an odd mark with a question. test: uses a tool on it. lie: notices that an answer is wrong. rooms: how well they place. clue: chance to pick up and use a clue. ward: knows the last night
  random: { rnd: 1 }, careless: { miss: .5, lie: .5, ask: .5, test: .35, rooms: .2, clue: .55, ward: .75, guess: .3 }, decent: { miss: .31, lie: .75, ask: .85, test: .7, rooms: .65, clue: .85, ward: .8, guess: .1 }, sharp: { miss: .17, lie: .95, ask: 1, test: 1, rooms: 1, clue: 1, ward: .9, guess: 0 },
};
const BADR = ['none', 'sneeze', 'sting'];
function door(run, b, r, st) {
  let flag = false; const act = (n, d) => { const e = T.act(run, n, d); if (e.some(x => x[0] === 'help' && x[2] === 'write')) flag = true; return e; }; let v = T.visitor(run); act('burn', { s: b.rnd ? 30 : 22 + r() * 14 });
  if (b.rnd) { if (v.bundle && r() < .3) return act('bundle'); return act(r() < .5 ? 'admit' : 'refuse'); }
  const got = new Set(v.signs.filter(s => v.heard.includes(s) || r() > b.miss * (1.7 - v.strength[s]))), caught = {}; if (v.growl && !P[v.person].tags.some(t => t === 'cook' || t === 'birds')) v.signs.forEach(s => { if (r() > b.miss) got.add(s); }); // a growl is a reason to look again got.forEach(s => act('mark', { sign: s }));
  for (let i = 0; i < 9; i++) {
    v = T.visitor(run); const sg = [...got], page = {}; sg.forEach(s => S[s].pages.forEach(c => (page[c] = page[c] || []).push(s)));
    const lies = v.answers.filter((a, k) => { if (!a.claim || !T.isLie(run, v.person, a.claim)) return false; if (caught[k] === undefined) caught[k] = flag || r() < b.lie; return caught[k]; }).length, two = Object.values(page).some(x => x.length > 1), sure = sg.some(s => S[s].sure);
    if (sure || two || (sg.length && lies)) { if (v.bundle && sg.some(s => S[s].pages.includes('tiyanak'))) return act('bundle'); return act('refuse'); }
    const open = sg.filter(s => !T.fits(s, v.person) && !v.answers.some(a => a.sign === s && a.claim) && !Object.keys(v.tests).some(t => BADR.includes(v.tests[t]) && S[s].pages.every(c => TL[t].pages.includes(c))));
    if (!open.length) { if (!sg.length && v.left && !v.answers.length && r() < b.ask * .6) { act('ask', { q: r.pick(['home', 'family', 'road', 'last']) }); if (T.visitor(run).answers.some(a => a.claim && T.isLie(run, v.person, a.claim))) { v.signs.forEach(s => { if (r() > b.miss) got.add(s); }); } continue; } return act('admit'); }
    const q = open.find(s => !v.asked.includes('about:' + s)); if (q && v.left && r() < b.ask) { act('ask', { q: 'about', sign: q }); continue; }
    const t = T.TOOLS.filter(t => t.pages.length && run.tools[t.id] > 0 && !v.tests[t.id] && S[open[0]].pages.every(c => t.pages.includes(c))).sort((x, y) => (y.nightly ? 9 : run.tools[y.id]) - (x.nightly ? 9 : run.tools[x.id]))[0];
    if (t && r() < b.test) { st.tool[t.id] = (st.tool[t.id] || 0) + 1; act('tool', { id: t.id }); T.visitor(run).signs.forEach(s => { if (S[s].needs) got.add(s); }); continue; }
    return act(r() < .5 ? 'admit' : 'refuse');
  }
  return act('admit');
}
const tied = (a, b) => P[a].ties.some(t => t.who === b && !t.rival) || P[b].ties.some(t => t.who === a && !t.rival);
function rooms(run, b, r) {
  let v = T.view(run); const cnt = id => T.view(run).rooms.find(x => x.id === id).guests;
  for (const g of v.guests) if (!g.room || (!b.rnd && r() < b.rooms * .5)) {
    const free = T.ROOMS.filter(x => T.can(run, 'place', { who: g.id, room: x.id })); if (!free.length) continue;
    const en = new Set(T.CREATURES.flatMap(c => c.enters)), G = ['watch', 'mend', 'charm', 'pray', 'dog'], omen = v.omen ? C[S[v.omen.tells[0]].creature].enters : [];
    const val = x => { const m = cnt(x.id).filter(i => i !== g.id), me = G.includes(P[g.id].ability) && !g.hurt; return (m.length === 1 ? 5 : m.length ? 0 : en.has(x.id) ? 2 : -2) + (m.some(i => tied(i, g.id)) ? 2 : 0) + (me && en.has(x.id) && !m.some(i => G.includes(P[i].ability)) ? 4 : 0) + (omen.includes(x.id) ? 1 : 0) + (g.hurt && (x.id === 'east' || x.id === 'west') ? 2 : 0) + r() * .5; };
    T.act(run, 'place', { who: g.id, room: r() < (b.rooms || 0) ? free.map(x => [val(x), x.id]).sort((x, y) => y[0] - x[0])[0][1] : r.pick(free).id });
  }
}
function play(o, b, seed, st) {
  const run = T.newRun(o), r = T.rng(seed * 7 + 5); let guard = 0; st.matter = st.matter || {};
  const go = (n, d) => { const e = T.act(run, n, d); if (e[0] && e[0][0] === 'no') fail('refused', n, JSON.stringify(d), e[0][1], run.phase); return e; };
  while (run.phase !== 'end' && guard++ < 400) {
    const v = T.view(run);
    if (run.phase === 'dusk') {
      const n = v.guests.length;
      if (b.rnd) { if (n && r() < .25) go('accuse', { who: r.pick(v.guests).id }); }
      else { const s = T.solve(run); if (s.ok && s.who && r() < b.clue) go(...s.plan[0]); else if (!s.ok && b.guess && n && r() < b.guess) { const c = v.cases.filter(x => x.open).pop(), l = c ? c.suspects.filter(id => run.guests[id]) : []; if (l.length) go('accuse', { who: r.pick(l) }); } }
      if (run.phase === 'end') break;
      const now = T.view(run), hurt = now.guests.some(g => g.hurt), openCase = now.cases.some(c => c.open), order = b.rnd || r() > b.rooms ? r.shuffle(run.preps) : run.preps.slice().sort((x, y) => rank(y) - rank(x));
      function rank(id) { return id === 'broth' ? (hurt ? 5 : 0) : id === 'pairs' ? (openCase ? 6 : 2) : id === 'tale' ? 4 : id === 'search' ? 3 : id === 'ash' ? (openCase ? 4 : 1) : id === 'lock' ? 0 : id === 'wick' ? 1 : 2.5; }
      const om = T.answerOmen(run); ok(!om || om.prep, 'omen'); const id = om && !b.rnd && r() < b.ward ? om.prep : order.find(x => x !== 'lock') || order[0]; if (id !== 'lock') { st.prep[id] = (st.prep[id] || 0) + 1; go('prep', { id }); }
      go('door');
    } else if (run.phase === 'door') door(run, b, r, st);
    else if (run.phase === 'rooms') { rooms(run, b, r); go('auto'); go('sleep'); }
    else if (run.phase === 'night') {
      if (v.siege) { const s = T.solve(run); go('ward', { id: !b.rnd && r() < b.ward ? s.plan[0][1].id : r.pick(v.siege.options) }); }
      else go('choose', { id: r.pick(v.scene.options).id });
    } else if (run.phase === 'morning') { const m = v.matter; if (m) { st.matter[m.id] = (st.matter[m.id] || 0) + 1; const l = m.options.filter(o => !o.off), good = l.filter(o => !/^Lose one trust/.test(o.cost) && !/seen by|yard will|something else/.test(o.cost)); go('settle', { id: r.pick(!b.rnd && r() < b.rooms && good.length ? good : l).id }); } for (const e of v.evidence) if (!e.found && r() < (b.rnd ? .3 : Math.sqrt(b.clue))) go('find', { id: e.id }); go('rest'); }
  }
  ok(run.phase === 'end', 'stuck', run.phase, run.night); return run;
}

/* proof: play perfectly by Town.solve alone and compare each verdict with the truth */
const plans = {}, kinds = {}; let cases = 0, crimes = 0, clues = 0, own = 0;
for (let seed = 1; seed <= 120; seed++) for (const level of ['gentle', 'normal', 'hard', 'cruel']) {
  const tk = Object.keys(T.TWISTS), run = T.newRun({ seed, level, twist: seed % 3 ? null : tk[seed % tk.length] }), r = T.rng(seed);
  for (let g = 0; run.phase !== 'end' && g < 300; g++) {
    if (run.phase === 'door') {
      const v = run.queue[run.qi], s = T.solve(run), truth = v.kind === 'tiyanak' ? 'bundle' : v.kind ? 'creature' : 'person'; cases++; plans[v.kind ? 'creature ' + v.plan : 'person ' + v.plan] = (plans[v.kind ? 'creature ' + v.plan : 'person ' + v.plan] || 0) + 1; if (v.kind) kinds[v.kind] = (kinds[v.kind] || 0) + 1;
      ok(s.ok && s.verdict === truth, 'door', seed, level, run.night, v.plan, v.kind, s.verdict, v.signs.join()); if (v.kind && s.creature && s.verdict !== 'person' && !T.SIGNS.find(x => x.id === (v.signs[0])).pages.includes(v.kind)) fail('page');
      for (const [n, d] of s.plan) T.act(run, n, d);
      const blank = JSON.parse(JSON.stringify(run)); blank.queue.forEach(q => { q.kind = null; q.lies = {}; q.about = {}; q.plan = ''; }); Object.values(blank.guests).forEach(x => { x.kind = null; }); const again = T.solve(blank); // the same proof with every secret erased
      ok(again.verdict === s.verdict && !again.plan.length, 'proof needs a secret', seed, s.verdict, again.verdict);
      for (const q of v.signs) ok(T.shows(q, v.person), 'cannot be seen', q, v.person);
      const wrong = r.chance(.25); // let some in on purpose, to test the crimes
      T.act(run, truth === 'person' || wrong ? 'admit' : truth === 'bundle' ? 'bundle' : 'refuse');
    } else if (run.phase === 'dusk') {
      const s = T.solve(run); if (s.who) { ok(run.guests[s.who].kind && (s.verdict === 'bundle') === (run.guests[s.who].kind === 'tiyanak'), 'accuse', seed, level, run.night, s.who, s.steps.join(' ')); if (r.chance(.6)) T.act(run, ...s.plan[0]); }
      if (run.phase === 'end') break; const id = r.pick(run.preps); T.act(run, 'prep', { id, who: Object.keys(run.guests)[0] }); T.act(run, 'door');
    } else if (run.phase === 'rooms') { rooms(run, { rooms: .5 }, r); T.act(run, 'auto'); T.act(run, 'sleep'); }
    else if (run.phase === 'night') { if (run.siege) { const s = T.solve(run); ok(s.ok && T.act(run, ...s.plan[0])[0][0] === 'held', 'ward', seed); } else T.act(run, 'choose', { id: r.pick(T.view(run).scene.options).id }); }
    else if (run.phase === 'morning') {
      for (const c of run.cases.filter(c => c.night === run.night)) { crimes++; let left = Object.keys(c.suspects); const ev = run.evidence.filter(e => e.case === c.id); clues += ev.length; own += ev.some(e => e.points.type === 'own'); ok(left.includes(c.by), 'case', seed); ok(ev.some(e => e.points.type === 'page' && e.points.pages.includes(c.kind)), 'casepage', seed); }
      for (const e of run.evidence) if (!e.found) T.act(run, 'find', { id: e.id });
      const vw = T.view(run); for (const c of vw.cases.filter(c => c.night === run.night)) { // a second solver, written here, that sees only the view
        const left = c.suspects.filter(id => vw.evidence.filter(e => e.case === c.id).every(({ points: p }) => p.type === 'trait' ? (p.key === 'bundle' ? c.rooms[id].bundle : vw.people[id].facts.find(f => f.key === p.key).value === p.value) : p.type === 'rooms' ? p.rooms.includes(c.rooms[id].room) : p.type === 'clear' ? !p.who.includes(id) : p.type === 'either' || p.type === 'own' ? p.who.includes(id) : true));
        ok(left.length === 1 && left[0] === run.cases.find(x => x.id === c.id).by, 'case not unique', seed, left.join()); }
      const s = T.solve(run), open = run.cases.filter(c => c.open && run.guests[c.by]); ok(!open.length || s.ok && s.who, 'unsolved', seed, level, run.night); T.act(run, 'rest');
    }
    if (g % 9 === 0) { const v = JSON.stringify(T.view(run)); ok(!/"kind":"(aswang|manananggal|tiyanak|tikbalang|kapre|whitelady|nuno|mangkukulam)"/.test(v) && !v.includes('foundling'), 'leak', seed); }
  }
  ok(run.phase === 'end', 'stuck solve', seed);
}
console.log('door cases', cases, ' crimes', crimes, ' clues per crime', (clues / crimes).toFixed(1), ' named by a belonging', (own / crimes * 100).toFixed(0) + '%'); console.log(plans); console.log(kinds);

/* what can be seen on whom, checked against the looks and not against the rules' own list */
for (const p of T.PEOPLE) { const l = p.look, no = (s, c) => ok(!c || !T.shows(s, p.id), 'shown but hidden', s, p.id); no('lip', /mustache|goatee|full/.test(l.beard)); no('eyes', l.eyes === 'blind'); no('veins', l.eyes === 'blind'); no('knees', /saya|skirt|cassock/.test(l.bottom)); no('ears', /scarf/.test(l.hat) || l.over === 'veil'); no('waist', l.over === 'apron' || l.top === 'cassock'); no('pins', l.top === 'undershirt');
  ok(p.facts.length === T.TRAITS.length && p.facts.every(f => f.text && f.value === l[f.key]), 'facts', p.id); for (const c of T.CREATURES) if (c.id !== 'mangkukulam') ok(T.SIGNS.some(s => s.creature === c.id && s.sure && T.shows(s.id, p.id)), 'nothing sure to see', c.id, p.id); }
/* nothing repeats while something new is left; every answer keeps its night; what the lamp finds is always said */
const quiet = [0, 0];
for (let s = 1; s <= 120; s++) { const run = T.newRun({ seed: s, level: s % 2 ? 'gentle' : 'normal' }), r = T.rng(s), roads = [run.road], omens = [], scenes = [], matters = []; for (let g = 0; run.phase !== 'end' && g < 200; g++) {
  if (run.phase === 'dusk') { if (run.night > 1) { roads.push(run.road); const o = T.answerOmen(run); if (o) omens.push(o.creature); const x = T.solve(run); if (x.who) T.act(run, ...x.plan[0]); } T.act(run, 'prep', { id: run.preps[0], who: Object.keys(run.guests)[0] }); T.act(run, 'door'); }
  else if (run.phase === 'door') { const e = T.act(run, 'ask', { q: 'road' }), v = T.visitor(run), a = v.answers.find(x => x.q === 'road'); ok(a.closed === run.road && a.night === run.night, 'answer night'); const lie = T.isLie(run, v.person, a.claim), was = run.road; run.road = 'none'; ok(T.isLie(run, v.person, a.claim) === lie, 'road judged late'); run.road = was; T.act(run, T.solve(run).verdict === 'person' ? 'admit' : 'refuse'); }
  else if (run.phase === 'rooms') { T.act(run, 'auto'); T.act(run, 'sleep'); }
  else if (run.phase === 'night') { if (run.siege) { T.act(run, ...T.solve(run).plan[0]); continue; } scenes.push(run.scene); const e = T.act(run, 'choose', { id: 'look' }), t = e.filter(x => x[0] === 'there'), hit = run.cases.some(c => c.night === run.night); ok(t.length === 1 && t[0][4] && (t[0][1] !== 'nobody' || !hit) && (t[0][1] !== 'creature' || (hit && !t[0][3])), 'there', JSON.stringify(t)); }
  else { const m = T.view(run).matter, c = run.cases.some(x => x.night === run.night); if (!c && run.gone !== run.night && Object.keys(run.guests).length) { quiet[0]++; if (m) quiet[1]++; } if (m) { matters.push(m.id); if (r() < .7) { const o = r.pick(m.options.filter(o => !o.off)), e = T.act(run, 'settle', { id: o.id }); ok(e[0][0] === 'settled' && T.view(run).matter.done === o.id, 'settle'); } } T.act(run, 'rest'); } }
  const twice = (l, n) => l.slice(0, n).length !== new Set(l.slice(0, n)).size; ok(!twice(roads, 4) && roads.every((x, i) => x !== roads[i + 1]), 'road twice', s, roads.join()); ok(!twice(omens, 5), 'omen twice', s, omens.join()); ok(!twice(scenes, 9), 'scene twice', s); ok(!twice(matters, 9), 'matter twice', s, matters.join()); }
ok(quiet[0] === quiet[1], 'quiet morning with nothing to decide', quiet.join('/')); console.log('quiet mornings', quiet[0], 'with a matter', quiet[1]);
/* a save from before these fields still plays to the end */
{ const run = T.newRun({ seed: 11 }); for (const k of ['used', 'matter', 'saw', 'shut', 'lure', 'askOff', 'oilCut']) delete run[k]; const load = JSON.parse(JSON.stringify(run)); T.view(load); for (let g = 0; load.phase !== 'end' && g < 200; g++) { for (const v of load.queue) v.answers.forEach(a => { delete a.closed; delete a.night; if (a.claim) { delete a.claim.closed; delete a.claim.inside; } }); delete load.used; T.view(load); T.solve(load); const p = load.phase; T.act(load, p === 'dusk' ? 'door' : p === 'door' ? 'admit' : p === 'rooms' ? (T.can(load, 'sleep') ? 'sleep' : 'auto') : p === 'morning' ? 'rest' : load.siege ? 'ward' : 'choose', { id: load.siege ? load.siege.waves[load.siege.i].options[0] : load.scene && T.NIGHTS.find(n => n.id === load.scene).options[0][0] }); } ok(load.phase === 'end', 'old save'); }

/* same seed, same run, also through a save */
for (let s = 1; s < 40; s++) { const st = () => ({ tool: {}, prep: {}, matter: {} }), a = play({ seed: s }, KIND.decent, s, st()), b = play({ seed: s }, KIND.decent, s, st()); ok(JSON.stringify(a) === JSON.stringify(b), 'repeat', s); }
{ const a = T.newRun({ daily: '1953-08-12' }), b = T.newRun({ daily: '1953-08-12' }); ok(JSON.stringify(a) === JSON.stringify(b) && a.twist, 'daily'); const u = T.unlock({}, play({ seed: 3 }, KIND.sharp, 3, { tool: {}, prep: {}, matter: {} })); ok(u.progress.runs === 1 && u.fresh.includes('heir:lantern'), 'unlock'); }

/* balance */
const goal = { random: [0, 3], careless: [14, 27], decent: [48, 62], sharp: [79, 92] };
for (const level of ['normal', 'gentle', 'hard', 'cruel']) for (const k in KIND) {
  const N = level === 'normal' ? RUNS : RUNS / 4 | 0, st = { tool: {}, prep: {}, matter: {} }, end = {}; let win = 0, saved = 0, came = 0, drive = 0, wrong = 0, inn = 0, who = {}, got = {};
  for (let s = 1; s <= N; s++) { const run = play({ seed: s * 31 + 7, level }, KIND[k], s, st), sc = T.score(run); win += sc.won; saved += sc.saved; came += sc.came; end[run.ending] = (end[run.ending] || 0) + 1; drive += run.stats.driven; wrong += run.stats.wrong; inn += run.misses.filter(m => m.creature).length;
    if (process.argv[3]) for (const m of run.misses) if (m.creature) { const w = who[m.creature] = who[m.creature] || [0, 0]; w[0]++; w[1] += run.cases.filter(c => c.by === m.person).reduce((a, c) => a + c.victims.reduce((x, v) => x + (v.how === 'lost' ? 1 : v.how === 'astray' ? .7 : .4), 0), 0); }
    if (process.argv[3]) for (const id of Object.keys(run.folk)) if (run.came.includes(id)) { const a = P[id].ability, g = got[a] = got[a] || [0, 0, 0, 0], i = run.folk[id] !== 'turned' ? 0 : 2; g[i]++; g[i + 1] += sc.won; } }
  const pc = win / N * 100; console.log(level.padEnd(7), k.padEnd(9), pc.toFixed(1).padStart(5) + '%', ' saved', (saved / N).toFixed(1), 'of', (came / N).toFixed(1), ' let in', (inn / N).toFixed(1), ' driven', (drive / N).toFixed(1), ' wrong', (wrong / N).toFixed(1), ' ', JSON.stringify(end));
  if (level === 'normal') ok(pc >= goal[k][0] && pc <= goal[k][1], 'balance', k, pc.toFixed(1)); if (process.argv[3]) console.log(st.tool, st.prep, st.matter, Object.entries(who).map(([a, b]) => a + ' ' + b[0] + ' ' + (b[1] / b[0]).toFixed(2)).join(' | '), Object.entries(got).map(([a, g]) => a + ' ' + (g[1] / g[0] * 100 | 0)).join(' '));
}
console.log(((Date.now() - t0) / 1000).toFixed(1) + 's'); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
