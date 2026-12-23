// Run: node draft/logic.test.js [runs] [part]   Bots play whole tournaments; part 1 = runs, 2 = fighter balance, 3 = captain and gear balance.
const A = require('./logic.js'), N = +process.argv[2] || 120, part = +process.argv[3] || 0;
const val = u => A.byId[u.id].cost * A.FORM[u.form] * 2, line = u => A.order[A.byId[u.id].tr];
const score = team => team.reduce((s, u) => s + val(u), 0) + Object.values(A.bonuses(team)).reduce((s, b) => s + [0, 5, 10][b.lv], 0) + (team.some(u => A.byId[u.id].tr === 'guard') ? 3 : 0);
function best(all, n) { let top = [], s = -1; const go = (i, t) => { if (t.length === Math.min(n, all.length)) { const v = score(t); if (v > s) { s = v; top = t.slice(); } return; } for (let j = i; j < all.length; j++) { t.push(all[j]); go(j + 1, t); t.pop(); } }; go(0, []); return top; }
const combo = f => { const me = f.units.filter(u => !u.side && u.hp > 0), rdy = me.filter(u => f.ready(u.n)); if (!rdy.length) return; const n = rdy.find(u => f.next(u.n)); if (n) return f.cast(n.n); if (new Set(rdy.map(u => u.f.el)).size > 1 || f.chain(0).left > 0 || rdy.some(u => u.en >= 135 || u.hp < u.max * .35)) f.cast(rdy[0].n); };
const pad = (a, n) => [...a, ...Array(n).fill(null)].slice(0, n);
function arrange(run) { const all = [...run.team, ...run.bench].filter(Boolean), t = best(all, A.teamSize(run.round)).sort((a, b) => line(a) - line(b)); run.team = pad(t, 5); run.bench = pad(all.filter(u => !t.includes(u)), A.BENCH); }
const chain = f => { const me = f.units.filter(u => u.side === 0 && u.hp > 0), rdy = me.filter(u => f.ready(u.n)), c = f.chain(0); if (!rdy.length) return; if (c.left > 0 || rdy.length >= Math.min(3, me.length) || rdy.some(u => u.en >= 135 || u.hp < u.max * .35)) f.cast(rdy.sort((a, b) => (a.f.move.kind === 'hit' || a.f.move.kind === 'all' || a.f.move.kind === 'multi') - (b.f.move.kind === 'hit' || b.f.move.kind === 'all' || b.f.move.kind === 'multi'))[0].n); };
function play(seed, smart, policy, rank = 0, hard = false) {
  const run = A.newRun(seed, rank), r = A.rng(seed * 3 + 7);
  while (run.round <= A.WINS && run.lives > 0) {
    for (let k = 0; k < 40; k++) {
      const can = run.shop.map((id, i) => i).filter(i => run.shop[i] && A.byId[run.shop[i]].cost <= run.gold);
      if (!smart) { if (!can.length) break; if (!run.bench.includes(null)) { const i = [0, 1, 2].filter(i => run.bench[i].id !== 'cap'); A.sell(run, 'bench', r.pick(i)); } if (!A.buy(run, r.pick(can))) break; continue; }
      const all = [...run.team, ...run.bench].filter(Boolean), now = score(best(all, A.teamSize(run.round)));
      let pick = -1, gain = .5; for (const i of can) { const id = run.shop[i]; let g = A.owned(run, id) ? 6 + A.byId[id].cost : score(best([...all, { id, form: 1 }], A.teamSize(run.round))) - now; g /= Math.sqrt(A.byId[id].cost); if (g > gain) { gain = g; pick = i; } }
      if (pick >= 0) { if (!run.bench.includes(null) && !A.owned(run, run.shop[pick])) { const w = run.bench.map((u, i) => [u.id === 'cap' ? 99 : val(u), i]).sort((a, b) => a[0] - b[0])[0][1]; A.sell(run, 'bench', w); } if (!A.buy(run, pick)) break; arrange(run); }
      else if (run.gold >= 4) { run.gold -= A.ROLL; A.roll(run); } else break;
    }
    if (smart) arrange(run); else { const all = [...run.team, ...run.bench].filter(Boolean); run.team = pad(all.slice(0, A.teamSize(run.round)), 5); run.bench = pad(all.slice(A.teamSize(run.round)), 3); }
    while (run.bag.length) { const i = run.team.map((u, i) => u && !u.gear ? i : -1).filter(i => i >= 0); if (!i.length) break; A.equip(run, 0, 'team', smart ? i.sort((a, b) => val(run.team[b]) - val(run.team[a]))[0] : r.pick(i)); }
    run.hard = hard && A.canHard(run.round); const o = A.opponent(seed, run.round, rank, run.hard), b = A.simulate(run.team, o.team, o.power, o.arena.id, policy, run.tech), z = play.rounds[run.round] ||= [0, 0, 0]; z[b.win ? 0 : 1]++; z[2] += b.time; play.long = Math.max(play.long || 0, b.time);
    A.next(run, b.win); A.take(run, run.offer[smart ? 0 : 2]); if (run.learn) A.learn(run, r.pick(run.learn));
  }
  return run;
}
const pct = (a, b) => Math.round(a / b * 100);
if (!part || part === 1) for (const [name, smart, pol, rank, hard] of [['aims for combos', 1, combo, 0], ['combos, always hard', 1, combo, 0, true], ['combos, rank 5', 1, combo, 5], ['buys at random', 0, null, 0], ['drafts for bonuses, auto', 1, null, 0], ['drafts and chains specials', 1, chain, 0], ['same, rank 5', 1, chain, 5]]) {
  play.rounds = {}; let champ = 0, reach = 0; for (let i = 1; i <= N; i++) { const r = play(i * 101, smart, pol, rank, hard); champ += r.round > A.WINS; reach += r.round; }
  console.log(name.padEnd(28), `champion ${pct(champ, N)}%  average round ${(reach / N).toFixed(1)}  `, Object.entries(play.rounds).map(([k, [w, l, t]]) => `${k}:${pct(w, w + l)}%/${(t / (w + l)).toFixed(0)}s`).join(' '));
}
module.exports = { play, combo, chain, A };
const r = A.rng(5), mk = n => { let t; do t = Array.from({ length: 4 }, () => r.pick(A.FIGHTERS)); while (new Set(t).size < 4 || t.reduce((s, f) => s + f.cost, 0) !== n); return t.sort((a, b) => A.order[a.tr] - A.order[b.tr]).map(f => ({ id: f.id, form: 1 })); };
const table = st => Object.entries(st).map(([k, [n, w]]) => [k, pct(w, n)]).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', ');
if (!part || part === 2) { const st = {}; for (let i = 0; i < N * 60; i++) { const a = mk(12), b = mk(12), w = A.simulate(a, b, 1, 'gym').win; if (i < 40 && A.simulate(a, b, 1, 'gym').win !== w) console.log('NOT THE SAME TWICE'); for (const [t, x] of [[a, w], [b, !w]]) t.forEach(u => { (st[u.id] ||= [0, 0])[0]++; st[u.id][1] += x; }); } console.log('fighters:', table(st)); }
if (!part || part === 3) {
  const g = {}, c = {}; for (let i = 0; i < N * 60; i++) { const a = mk(12), b = mk(12), q = r.pick(A.GEAR).id, k = Math.floor(r() * 4); a[k] = { ...a[k], gear: q }; (g[q] ||= [0, 0])[0]++; g[q][1] += A.simulate(a, b, 1, 'gym').win; }
  console.log('gear:', table(g));
  for (let i = 0; i < N * 40; i++) { const s = r.pick(Object.keys(A.STYLES)), m = r.pick(Object.keys(A.MOVES)); A.setCaptain({ ...A.CAPTAIN, style: s, key: m, el: r.pick(Object.keys(A.ELEMENTS)), tr: r.pick(Object.keys(A.TROPES)) }); const a = mk(12), b = mk(12); a[s === 'tank' ? 0 : s === 'shadow' ? 3 : 1] = { id: 'cap', form: 1 }; const w = A.simulate(a, b, 1, 'gym').win; for (const q of [s, m]) { (c[q] ||= [0, 0])[0]++; c[q][1] += w; } }
  console.log('captain:', table(c));
}
