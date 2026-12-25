// Tournament Arc 2: rule checks and bots that play whole tournaments. Run: node arc/logic.test.js  (quick, about 20 s: rules in full, balance as a small sample with wide limits)
// Longer: node arc/logic.test.js bots|fighters|gear|leaders|checks [size, 1 = full]   One part per run, each under a minute.
// Author: Karl Bien Madrid
'use strict';
const A = require('./logic.js'), part = require.main === module ? process.argv[2] || '' : 'none', SIZE = +process.argv[3] || (part ? 1 : .17), R = Math.ceil(150 * SIZE), slack = part ? 0 : 14, want = p => !part || part === p;
const pct = (a, b) => Math.round(a / Math.max(1, b) * 100), units = run => [...run.team, ...run.bench].filter(Boolean);

/* ---- drafting ---- */
// the same count as A.bonuses, without building sets (this runs very often)
const extra = (t, tech = []) => { const c = {}, faces = tech.includes('faces'); for (const u of t) { const f = A.byId[u.id], g = u.gear && u.gear[2] === '-' ? u.gear.slice(3) : null; c[f.el] = (c[f.el] || 0) + 1; c[f.tr] = (c[f.tr] || 0) + 1; if (g && g !== f.el && g !== f.tr && !(faces && u.id === 'cap' && A.TROPES[g])) c[g] = (c[g] || 0) + 1; } if (faces) { const me = t.find(u => u.id === 'cap'); if (me) for (const k in c) if (A.TROPES[k] && k !== A.byId.cap.tr) c[k]++; } let s = 0; for (const k in c) { const at = (A.ELEMENTS[k] || A.TROPES[k]).at; s += c[k] >= at[1] ? 10 : c[k] >= at[0] ? 5 : 0; } return s; };
const score = (t, tech) => t.reduce((s, u) => s + A.worth(u) * 2 + Object.values(u.plus || {}).reduce((a, b) => a + b, 0) * 8, 0) + extra(t, tech) + (t.some(u => A.byId[u.id].tr === 'guard') ? 4 : 0) + (t.some(u => u.id === 'cap') ? 2 : -50) + (t.some(u => u.id !== 'cap' && (A.build(u).move.breaks || A.build(u).move.sec)) ? 3 : 0);
function best(all, n, tech) { let top = [], s = -1e9; const k = Math.min(n, all.length), go = (i, t) => { if (t.length === k) { const v = score(t, tech); if (v > s) { s = v; top = t.slice(); } return; } for (let j = i; j < all.length; j++) { t.push(all[j]); go(j + 1, t); t.pop(); } }; go(0, []); return top; }
function settle(run, skill, r) {
  const all = units(run), t = skill.draft ? best(all, A.teamSize(run.round), run.tech) : all.slice(0, A.teamSize(run.round)); let rest = all.filter(u => !t.includes(u));
  if (skill.form) { run.team = A.formation(t); if (skill.form < 1) for (let k = 0; k < 2; k++) { const i = Math.floor(r() * 6), j = Math.floor(r() * 6); [run.team[i], run.team[j]] = [run.team[j], run.team[i]]; } run.team.forEach((u, i) => { if (u) u.slot = i; }); } else { const cells = [0, 1, 2, 3, 4, 5]; run.team = Array(6).fill(null); t.forEach(u => { const s = cells.splice(Math.floor(r() * cells.length), 1)[0]; run.team[s] = { ...u, slot: s }; }); }
  run.bench = [...rest, ...Array(9).fill(null)].slice(0, A.BENCH); for (const n of A.needPath(run)) { const f = A.byId[n.u.id], b = f.paths.findIndex(p => p.move && p.move.breaks); A.setPath(run, n.where, n.i, skill.draft && b >= 0 && skill.counter > .3 ? b : r() < .5 ? 0 : 1); }
}
function shopping(run, skill, r) {
  for (let k = 0; k < 40; k++) {
    const can = run.shop.map((id, i) => i).filter(i => run.shop[i] && A.byId[run.shop[i]].cost <= run.gold), drop = () => { const w = run.bench.map((u, i) => [u.id === 'cap' ? 1e3 : A.worth(u), i]).sort((a, b) => a[0] - b[0])[0]; return w[0] < 1e3 && A.sell(run, 'bench', w[1]); };
    if (!skill.draft) { if (!can.length) break; const i = r.pick(can); if (!A.buy(run, i)) { if (!drop() || !A.buy(run, i)) break; } continue; }
    const all = units(run), size = A.teamSize(run.round), now = score(best(all, size, run.tech), run.tech); let pick = -1, gain = skill.form === 1 ? .5 : 1.5;
    for (const i of can) { const id = run.shop[i], f = A.byId[id]; let g = A.owned(run, id) ? 6 + f.cost : score(best([...all, { id, form: 1 }], size, run.tech), run.tech) - now; g /= Math.sqrt(f.cost); if (skill.blur) g *= 1 + (r() - .5) * 2 * skill.blur; if (g > gain) { gain = g; pick = i; } }
    if (pick >= 0) { if (!A.buy(run, pick) && (!drop() || !A.buy(run, pick))) break; settle(run, skill, r); } else if (run.gold >= 4 && k < 30) A.roll(run); else break;
  }
}
/* ---- fighting: a player with eyes and hands ---- */
// blur: how often it buys the second best card; form .5: two fighters end up in the wrong place
// think: seconds between actions; see: chance to notice a wind-up; react: seconds needed; plan: 0 presses anything, 1 chains, 2 saves a stop and aims
const SKILLS = {
  random: { draft: 0, form: 0, think: 1.6, see: .05, react: .9, plan: 0, counter: 0 }, careless: { draft: 1, form: .5, blur: .8, think: 1.7, see: .15, react: .8, plan: 0, counter: .1 },
  decent: { draft: 1, form: 1, blur: .8, think: 1.2, see: .42, react: .55, plan: 1, counter: .3 }, sharp: { draft: 1, form: 1, think: .4, see: .92, react: .32, plan: 2, counter: .9 },
};
function hands(skill, seed) {
  const r = A.rng(seed), seen = new Map(); let wait = .5;
  return f => {
    wait -= .05; const foes = f.units.filter(u => u.side && u.hp > 0), me = f.units.filter(u => !u.side && u.hp > 0);
    for (const e of foes) if (e.wind > 0) { if (!seen.has(e.n)) seen.set(e.n, r() < skill.see); } else seen.delete(e.n);
    if (wait > 0) return; const stops = u => u.move.sec || u.move.breaks || u.gear === 'horn' || u.mod === 'breaker';
    const d = foes.filter(e => e.wind > 0 && seen.get(e.n) && e.windMax - e.wind >= skill.react && !e.braced).sort((a, b) => (b.leader - a.leader) || a.wind - b.wind)[0], rdy = me.filter(u => f.ready(u.n)), act = (n, t, s) => { f.cast(n, t == null ? null : t, s); wait = skill.think * (.7 + r() * .6); };
    if (d) { const s = rdy.filter(stops).sort((a, b) => a.en - b.en)[0]; if (s) return act(s.n, d.n); const g = me.find(u => f.canBrace(u.n)); if (g) return act(g.n, null); }
    if (skill.plan && (f.focused == null) && foes.length > 1) { const lead = foes.find(e => e.leader), soft = foes.slice().sort((a, b) => a.hp + (a.slot > 2 ? a.max * .4 : 0) - b.hp - (b.slot > 2 ? b.max * .4 : 0))[0]; f.focus((skill.plan > 1 && lead && ['wall', 'baton', 'floor', 'wave', 'feast', 'pack'].includes(f.rule.id) && lead.slot < 3 ? lead : soft).n); }
    if (!rdy.length) return; if (!skill.plan) return act(r.pick(rdy).n, r() < .3 ? r.pick(foes).n : null);
    const hurtTeam = me.reduce((s, u) => s + u.hp / u.max, 0) / me.length, useful = u => !(u.move.heal && !u.move.x && hurtTeam > .8), c = f.chain(0);
    let l = rdy.filter(useful); if (skill.plan > 1) { const soon = foes.some(e => e.en > 75 || e.wind > 0), hold = l.filter(stops).sort((a, b) => a.en - b.en)[0]; if (soon && hold && hold.en < 145 && l.length < 4) l = l.filter(u => u !== hold); }
    if (!l.length) return; const k = l.find(u => f.next(u.n)); const go = k || (c.left > .1 || l.length >= 2 || l.some(u => u.en >= 130 || u.hp < u.max * .4) ? l.sort((a, b) => (b.move.kind === 'buff' || b.move.kind === 'curse') - (a.move.kind === 'buff' || a.move.kind === 'curse') || b.en - a.en)[0] : null); if (!go) return;
    let t = null; if (skill.plan > 1) { const m = go.move; if (m.x) t = foes.map(e => { const hits = f.aims(go.n, e.n).filter(n => f.units[n].side); return [hits.reduce((s, n) => { const q = f.units[n], w = go.atk * go.pow * m.x; return s + (q.dodge > 0 ? .2 : 1) * Math.min(w, q.hp + q.sh) * (w > q.hp + q.sh ? 1.5 : 1) * (q.leader ? 1.15 : 1); }, 0), e.n]; }).sort((a, b) => b[0] - a[0])[0][1]; }
    act(go.n, t, go.move2 && r() < .5);
  };
}
const CAMPS = ['rest', 'night', 'spar', 'dawn', 'laps', 'weights', 'runaway', 'festival', 'logo', 'badge', 'repair', 'ropes', 'spring', 'tea', 'mats', 'bet', 'scout', 'laces', 'drums', 'mask', 'letter', 'talk'];
function play(seed, name, rank = 0, hard = false, stats = {}) {
  const run = A.newRun(seed, rank), skill = SKILLS[name], r = A.rng(seed * 3 + 7); let guard = 0;
  while (run.round <= A.WINS && run.lives > 0 && guard++ < 20) {
    shopping(run, skill, r); settle(run, skill, r);
    while (run.bag.length) { const i = run.team.map((u, i) => u && !u.gear ? i : -1).filter(i => i >= 0); if (!i.length) break; A.equip(run, 0, 'team', skill.draft && !skill.blur ? i.sort((a, b) => A.worth(run.team[b]) - A.worth(run.team[a]))[0] : r.pick(i)); }
    run.hard = hard && A.canHard(run.round); const f = A.begin(run), h = hands(skill, seed * 91 + run.fights); while (!f.over()) { h(f); f.step(); }
    const z = (stats.round ||= {})[run.round] ||= [0, 0, 0], l = (stats.leader ||= {})[f.foe.leader] ||= [0, 0]; z[0] += f.win(); z[1]++; z[2] += f.time; l[0] += f.win(); l[1]++; stats.counters = (stats.counters || 0) + f.counters; stats.braces = (stats.braces || 0) + f.braces; stats.combos = (stats.combos || 0) + f.combos.length; stats.fights = (stats.fights || 0) + 1; (stats.times ||= []).push(f.time);
    if (f.win()) for (const u of run.team) if (u && u.id !== 'cap') { const f = A.byId[u.id]; (stats.used ||= {})[f.id] = (stats.used[f.id] || 0) + 1; }
    A.next(run, f.win()); if (run.lives <= 0 || run.round > A.WINS) break;
    if (run.offer) A.take(run, run.offer[skill.draft ? 0 : 2]); if (run.learn) A.learn(run, r.pick(run.learn)); if (run.seconds) A.learnSecond(run, r.pick(run.seconds));
    const order = skill.draft ? run.camp.slice().sort((a, b) => CAMPS.indexOf(a) - CAMPS.indexOf(b)) : run.camp; for (const c of order) { const cells = ['team', 'bench'].flatMap(w => run[w].map((u, i) => u && [w, i, u]).filter(Boolean)).sort((a, b) => A.worth(b[2]) - A.worth(a[2])).find(([w, i]) => A.campOk(run, c, w, i)) || []; if (A.camp(run, c, cells[0], cells[1])) break; }
  }
  return run;
}
/* ---- mirror tests: both sides play by themselves with teams of the same cost ---- */
const mix = A.rng(5), team = (n, size = 4, form = 1, fixed = []) => { let t; do t = [...fixed, ...Array.from({ length: size - fixed.length }, () => mix.pick(A.FIGHTERS))]; while (new Set(t).size < size || t.reduce((s, f) => s + f.cost, 0) !== n); return A.formation(t.map(f => ({ id: f.id, form, gear: null, path: null }))); };
const duel = (a, b, o) => A.simulate(a, b, 1, 'gym', null, o).win, table = st => Object.entries(st).map(([k, [w, n]]) => [k, pct(w, n)]).sort((a, b) => b[1] - a[1]);
const line = l => l.map(x => x.join(' ')).join(', ');
module.exports = { A, SKILLS, hands, play, team, duel, table, line, pct, settle, mix };

const fails = [], check = (name, ok, more = '') => { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (more ? '  ' + more : '')); if (!ok) fails.push(name); };
if (want('bots')) {
  const goals = { random: [0, 12], careless: [17, 28], decent: [48, 63], sharp: [80, 100] }; let t0 = Date.now();
  for (const [name, rank, hard] of [['random', 0], ['careless', 0], ['decent', 0], ['sharp', 0], ['decent', 3], ['sharp', 3], ['sharp', 7], ['decent', 0, true]]) {
    const st = {}; let won = 0; if (!part && (rank || hard)) continue; const n = rank || hard ? Math.ceil(R / 3) : R; for (let i = 1; i <= n; i++) won += play(i * 101, name, rank, hard, st).round > A.WINS; const p = pct(won, n), tm = st.times.sort((a, b) => a - b), g = !rank && !hard && goals[name];
    check(`${name} rank ${rank}${hard ? ' always hard' : ''}: title ${p}%`, !g || p >= g[0] - slack && p <= g[1] + slack, `| match ${tm[tm.length >> 1].toFixed(0)} s (${tm[Math.floor(tm.length * .1)].toFixed(0)}-${tm[Math.floor(tm.length * .9)].toFixed(0)}) | per match: ${(st.counters / st.fights).toFixed(1)} counters ${(st.braces / st.fights).toFixed(1)} braces ${(st.combos / st.fights).toFixed(1)} combos | won ` + Object.entries(st.round).map(([k, [w, m, t]]) => `${k}:${pct(w, m)}%/${(t / m).toFixed(0)}s`).join(' '));
    if (name === 'decent' && !rank && !hard) console.log('      leaders beaten: ' + line(table(st.leader)));
  }
}
if (want('fighters')) {
  const st = {}, ph = {}, add = (o, k, w) => { const x = o[k] ||= [0, 0]; x[0] += w; x[1]++; }; let tm = 0; const n = Math.round(9000 * SIZE);
  for (let i = 0; i < n; i++) { const f = i % 2 ? 3 : 1, a = team(12, 4, f), b = team(12, 4, f); if (f > 1) for (const u of [...a, ...b]) if (u) u.path = mix() < .5 ? 0 : 1; const r = A.simulate(a, b, 1, 'gym'); tm += r.time; [[a, r.win], [b, !r.win]].forEach(([t, w]) => t.forEach(u => { if (u) { add(st, u.id, w); if (f > 1) add(ph, u.id + ' ' + 'ab'[u.path], w); } })); }
  const l = table(st), p = table(ph); check('48 fighters inside 40-60% at equal cost', l.length === 48 && l.every(x => x[1] >= 40 && x[1] <= 60), `average mirror match ${(tm / n).toFixed(0)} s`); console.log('      ' + line(l)); check('96 paths inside 35-65%', p.length === 96 && p.every(x => x[1] >= 35 - slack && x[1] <= 65 + slack), `best ${line(p.slice(0, 4))} | worst ${line(p.slice(-4))}`);
}
if (want('gear')) {
  const g = {}, c = {}, b = {}, add = (o, k, w) => { const x = o[k] ||= [0, 0]; x[0] += w; x[1]++; };
  for (let i = 0; i < 9000 * SIZE; i++) { const x = team(12), y = team(12), id = A.GEAR[i % A.GEAR.length].id; mix.pick(x.filter(Boolean)).gear = id; add(g, id, duel(x, y)); }
  const l = table(g); check('gear: every piece helps, none decides', l.every(x => x[1] >= 49 - slack * 2 && x[1] <= 68 + slack * 2), line(l));
  for (let i = 0; i < 4000 * SIZE; i++) { const x = team(15, 5), y = team(15, 5), w = duel(x, y); [[x, w], [y, !w]].forEach(([t, w]) => { const o = A.bonuses(t); for (const k in o) if (o[k].lv) add(b, k + o[k].lv, w); }); } console.log('      team bonuses: ' + line(table(b)));
  for (let i = 0; i < 5000 * SIZE; i++) { const s = mix.pick(Object.keys(A.STYLES)), m = mix.pick(Object.keys(A.MOVES)), q = mix.pick(Object.keys(A.MODS)), x = team(12).filter(Boolean), y = team(12), j = x.findIndex(u => A.byId[u.id].cost === 3); if (j < 0) continue; A.setCaptain({ style: s, key: m, mod: q, el: mix.pick(Object.keys(A.ELEMENTS)), tr: mix.pick(Object.keys(A.TROPES)) }); x[j] = { id: 'cap', form: 1, gear: null }; const w = duel(A.formation(x), y); for (const k of [s, m, q]) add(c, k, w); } A.setCaptain(A.CAPTAIN);
  const t = table(c); check('captain: every style, move and modifier is playable', t.every(x => x[1] >= 38 - slack && x[1] <= 68 + slack), line(t));
}
if (want('leaders')) {
  // The same decent player meets every leader with an average round 5 team; then every camp gift is tried against no gift.
  const rounds = {}, st = {}, n = part ? 200 : 25; for (const l of A.LEADERS) for (let i = 1; i <= n; i++) {
    const mine = team(15, 5, 2).map(u => u && { ...u, path: 0 }); const j = mine.findIndex(Boolean); mine[j] = { id: 'cap', form: 2, gear: null, slot: j }; const rest = team(12, 4).filter(Boolean).slice(0, 4), foes = A.formation([{ id: l.fighter, form: 2, gear: null, path: null }, ...rest.map((u, k) => ({ ...u, form: k < 2 ? 2 : 1, path: 0 }))]);
    const f = new A.Fight(mine, foes, 1.35, 'gym', { rule: l.rule }), h = hands(SKILLS.decent, i); let fired = 0; const cast = f.cast; f.cast = (...a) => { const e = cast(...a); fired += e.some(x => x[1] === 'rule'); return e; }; while (!f.over()) { h(f); fired += f.step().some(e => e[1] === 'rule' || e[1] === 'hit' && e[5] === 'floor'); } (st[l.id] ||= [0, 0])[0] += f.win(); st[l.id][1]++; rounds[l.id] = (rounds[l.id] || 0) + fired;
  }
  check('every leader rule happens in a fight', A.LEADERS.every(l => ['duel', 'copy'].includes(l.rule) || rounds[l.id] > n / 3)); console.log('      a decent player beats, at the same strength: ' + line(table(st)));
}
if (want('checks')) {
  const el = Object.keys(A.ELEMENTS), J = JSON.stringify, cp = x => JSON.parse(J(x));
  const slots = t => t.every((u, i) => !u || u.slot === i);
  check('48 fighters, 8 of every element and role, two paths each', A.FIGHTERS.length === 48 && [...el, ...Object.keys(A.TROPES)].every(k => A.FIGHTERS.filter(f => f.el === k || f.tr === k).length === 8) && A.FIGHTERS.every(f => f.paths.length === 2 && f.paths.every(p => p.text && !/undefined/.test(p.text)) && f.move.text));
  let bad = []; for (const f of Object.values(A.byId)) { for (const k in A.LOOKS) if (!(k === 'frame' && f.look[k] === undefined) && !A.LOOKS[k].some(x => x[0] === f.look[k])) bad.push(f.id + ' ' + k); if (!A.SWATCH.hair.some(x => x[0] === f.look.hairCol) || ![f.look.col, f.look.col2].every(c => A.SWATCH.cloth.some(x => x[0] === c)) || ![...A.SWATCH.skin, ...A.SWATCH.odd].some(x => x[0] === f.look.skin)) bad.push(f.id + ' swatch'); }
  check('every look uses listed parts', !bad.length, bad.join(', ')); check('no two fighters share hair, outfit and build', new Set(A.FIGHTERS.map(f => f.look.hair + f.look.outfit + f.look.build)).size === 48);
  check('counts: 15 combos, 12 techniques, 10 arenas, 6 styles, 8 leaders and 2 special ones, 16+ camp events, 8 ranks', Object.keys(A.COMBOS).length === 15 && Object.keys(A.TECHS).length === 12 && A.ARENAS.length === 10 && Object.keys(A.STYLES).length === 6 && A.LEADERS.length === 10 && A.CAMP.length >= 16 && A.RANKS.length === 8, A.CAMP.length + ' events');
  const old = { ...A.CAPTAIN.look, frame: undefined }; delete old.frame; A.setCaptain({ look: old }); const d1 = A.byId.cap.look.frame; A.setCaptain({ look: { ...old, frame: 'slender' } }); check('captain frame: kept when chosen, sturdy when missing, fighters have none', d1 === 'sturdy' && A.byId.cap.look.frame === 'slender' && A.byId.dark.look.frame === 'slender' && A.FIGHTERS.every(f => !('frame' in f.look))); A.setCaptain(A.CAPTAIN);
  let same = true, count = 0, sane = true; const names = new Set(), known = 'swing hit link move wind echo counter brace combo focus stun heal buff dodge rise fall bond shift rule rush over'.split(' ');
  for (let i = 0; i < (part ? 4000 : 800); i++) {
    const g = () => mix() < .5 ? mix.pick(A.GEAR).id : null, dress = t => t.map(u => u && { ...u, gear: g(), form: 1 + Math.floor(mix() * 3), path: mix() < .5 ? 0 : 1 }), a = dress(team(15, 5)), b = dress(team(15, 5)), ar = mix.pick(A.ARENAS).id, rule = mix.pick(A.LEADERS), o = { rule: rule.rule, rank: i % 8, tech: Object.keys(A.TECHS).filter(() => mix() < .3), mods: { energy: 20, regen: .01, mark: .3, link: 1 } }; if (mix() < .7) { a[a.findIndex(Boolean)] = { id: 'cap', form: 2, gear: g(), second: mix.pick(Object.keys(A.MOVES)) }; b[b.findIndex(Boolean)] = { id: rule.fighter, form: 2, gear: null }; }
    A.setCaptain({ style: mix.pick(Object.keys(A.STYLES)), key: mix.pick(Object.keys(A.MOVES)), mod: mix.pick(Object.keys(A.MODS)), el: mix.pick(el), tr: mix.pick(Object.keys(A.TROPES)) });
    const run = () => { const f = new A.Fight(cp(a), cp(b), 1, ar, o), h = hands(SKILLS[['random', 'decent', 'sharp'][i % 3]], i), out = []; let k = 0; while (!f.over() && k++ < 2000) { h(f); for (const e of f.step()) { names.add(e[1]); if (i < 60) out.push(e); } for (const u of f.units) if (!(u.hp >= 0 && u.hp <= u.max + .01 && u.sh >= 0 && u.en >= 0 && u.slot >= 0 && u.slot < 6 && Number.isFinite(u.atk * u.pow))) sane = false; for (const s of [0, 1]) { const l = f.units.filter(u => u.side === s && u.hp > 0).map(u => u.slot); if (new Set(l).size !== l.length) sane = false; } } if (k >= 2000) sane = false; return J(out); }; const x = run(); count++; if (i < 60 && run() !== x) same = false;
  } A.setCaptain(A.CAPTAIN);
  check(`${count} wild fights: no crash, no broken numbers, nobody shares a slot`, sane); check('same input gives the same fight', same); check('only listed events', [...names].every(n => known.includes(n)), [...names].filter(n => !known.includes(n)).join(' '));
  // Small staged fights for single rules.
  const U = (id, slot, o = {}) => ({ id, form: 1, gear: null, path: null, slot, ...o }), stage = (a, b, o) => new A.Fight(a, b, 1, 'gym', o), until = (f, fn, max = 600) => { const all = []; while (max-- && !f.over()) { const e = f.step(); all.push(...e); if (fn(f, e)) break; } return all; };
  let f = stage([U('pip', 1), U('bastion', 0)], [U('maw', 1), U('viktor', 0)]); until(f, f => f.danger()); f.units.find(u => u.id === 'pip').en = 100; const pip = f.units.find(u => u.id === 'pip'); let e = f.cast(pip.n, f.danger().n); check('a stun during a wind-up is a counter', e.some(x => x[1] === 'counter') && f.counters === 1 && !f.danger());
  f = stage([U('ren', 1), U('bastion', 0)], [U('ren', 1, { form: 2 }), U('viktor', 0)]); until(f, f => f.danger()); const bas = f.units.find(u => u.id === 'bastion'); bas.en = 45; const ok = f.canBrace(bas.n) && !f.ready(bas.n); e = f.cast(bas.n); check('a Guardian braces with 40 energy', ok && e.some(x => x[1] === 'brace') && Math.abs(bas.en - 5) < .01 && f.danger().braced);
  f = stage([U('saber', 1)], [U('bastion', 1), U('pip', 4)]); f.focus(2); const hits = until(f, (f, e) => e.some(x => x[1] === 'swing' && x[2] === 0)); check('melee cannot walk past the front row', hits.find(x => x[1] === 'swing' && x[2] === 0)[3] === 1); f = stage([U('saber', 1)], [U('bastion', 0), U('pip', 4)]); f.focus(2); const h2 = until(f, (f, e) => e.some(x => x[1] === 'swing' && x[2] === 0)); check('an empty column opens the way', h2.find(x => x[1] === 'swing' && x[2] === 0)[3] === 2);
  f = stage([U('nerina', 1)], [U('bastion', 1), U('ember', 4)]); f.units[0].en = 100; e = f.cast(0, 2); check('a hook drags the back row forward', f.units[2].slot === 1 && f.units[1].slot === 4 && e.filter(x => x[1] === 'shift').length === 2);
  const seen = new Set(); for (const k in A.COMBOS) { const [x, y] = k.split('+'), p = A.FIGHTERS.find(q => q.el === x), q = A.FIGHTERS.find(z => z.el === y); f = stage([U(p.id, 0), U(q.id, 1)], [U('bastion', 0), U('reef', 1), U('ember', 4)]); f.units[0].en = f.units[1].en = 100; f.cast(0); if (f.next(1) === k) f.cast(1).forEach(z => z[1] === 'combo' && seen.add(z[5])); } check('all 15 combos fire from a chain', seen.size === 15);
  let bads = []; for (const m in A.MOVES) for (const q in A.MODS) { A.setCaptain({ key: m, mod: q }); f = stage([U('cap', 1, { second: 'stun' }), U('reef', 0)], [U('bastion', 1), U('ember', 4)]); f.units.forEach(u => { u.hp *= .6; }); f.units.filter(u => !u.side).forEach(u => { u.en = 100; }); const c = f.units.find(u => u.id === 'cap').n, l = f.cast(c); if (l.length < 2) bads.push(m + '/' + q); f.units[c].en = 100; if (!f.cast(c, null, true).some(x => x[1] === 'move' && x[8])) bads.push('second ' + m); } A.setCaptain(A.CAPTAIN); check('14 captain moves with 6 modifiers all do something', !bads.length, bads.join(' '));
  bads = []; for (const c of A.CAMP) { const run = A.newRun(7); run.gold = 20; run.round = 3; run.lives = 2; run.team[0] = U('ren', 0); run.team[2] = U('ember', 2, { form: 2, path: 0 }); const at = c.id === 'talk' ? 2 : 0, was = J(run); run.camp = [c.id]; if (!A.camp(run, c.id, 'team', at) || J(run) === was || run.camp) bads.push(c.id); else { const f = A.begin(run); while (!f.over()) f.step(); A.next(run, true); if (Object.keys(run.mods).length) bads.push(c.id + ' stays'); } } check('all camp events work and next-match gifts end', !bads.length, bads.join(' '));
  const run = A.newRun(11); run.gold = 99; run.shop = ['ren', 'ren', 'ren', 'ren', 'pip']; const got = [0, 1, 2, 3].map(k => A.buy(run, k)); const ren = units(run).filter(u => u.id === 'ren'); check('four copies make a final form, path asked once', got.every(Boolean) && ren.length === 1 && ren[0].form === 3 && A.needPath(run).length === 1 && slots(run.team));
  const w = A.needPath(run)[0]; check('a path is chosen once', A.setPath(run, w.where, w.i, 1) && !A.setPath(run, w.where, w.i, 0) && !A.needPath(run).length); const ci = run.team.findIndex(u => u && u.id === 'cap'); check('the captain cannot be sold or benched', !A.sell(run, 'team', ci) && !A.place(run, 'team', ci, 'bench', 0)); check('place swaps two cells', A.place(run, 'team', ci, 'team', w.i) && run.team[w.i].id === 'cap' && slots(run.team));
  const r2 = A.newRun(3); A.next(r2, true); A.next(r2, true); A.next(r2, false); check('rival remembers', A.foe(r2).leader === 'kuro' && r2.rival.met && !r2.rival.won && (() => { r2.round = 6; return A.foe(r2).again === 'lost' && A.foe(cp(r2)).name === A.foe(r2).name; })()); let last = true; for (let s = 1; s < 60; s++) { const l = A.schedule(s); if (l.length !== 8 || l[7] !== 'dark' || l[2] !== 'kuro' || l[5] !== 'kuro' || new Set(l).size !== 7) last = false; } check('leaders come in a new order, the mirror is last', last);
  let twice = 0, slow = 0, home = true, copies = true; const start = A.begin; A.begin = (r, a) => { const f = start(r, a), own = f.units.filter(u => !u.side).map(u => u.id), n = f.units.filter(u => u.side && own.includes(u.id)).length; if (r.round < 8) twice += n; else { if (n > 2) copies = false; if (f.arena !== 'crowd') home = false; } if (r.round < 3) { const step = f.step; f.step = () => { const e = step(); if (f.over()) slow = Math.max(slow, f.time); return e; }; } return f; };
  for (let i = 1; i <= (part ? 80 : 25); i++) for (const k of ['random', 'careless', 'sharp']) play(i * 57, k, i % 8, i % 3 === 0); A.begin = start; check('no fighter on both sides before the mirror, and only its two copies there', !twice && copies); check('the final is in the packed stadium', home); check('no match over 50 s in rounds 1 and 2', slow <= 50, `longest ${slow.toFixed(0)} s`);
  A.setCaptain({ key: 'heal', mod: 'echo' }); f = stage([U('cap', 1), U('reef', 0)], [U('bastion', 1)], { energy: 100 }); f.units.forEach(u => { u.hp = 1; u.cd = 99; }); const cp1 = f.units.find(u => u.id === 'cap'); f.units[2].en = 0; f.cast(cp1.n); const g1 = cp1.hp - 1; until(f, (f, e) => e.some(x => x[1] === 'echo')); check('an echo heals for 30%', Math.abs((cp1.hp - 1 - g1) / g1 - .3) < .01); A.setCaptain(A.CAPTAIN);
  check('every leader rule has a short label', A.LEADERS.every(l => l.short && l.short.length <= 14) && new A.Fight([U('ren', 1)], [U('l-mei', 1)], 1, 'gym', { rule: 'swap' }).rule.short === 'Rows swap');
  const p1 = J(play(77, 'decent')), p2 = J(play(77, 'decent')); check('same seed, same tournament', p1 === p2);
}
if (part !== 'none') { console.log(fails.length ? `${fails.length} failed: ${fails.join('; ')}` : 'all passed'); if (fails.length) process.exitCode = 1; }
