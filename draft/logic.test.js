// Run: node draft/logic.test.js [runs]   Two bots play whole tournaments: one buys at random, one drafts for bonuses.
const A = require('./logic.js'), N = +process.argv[2] || 250;
const val = u => A.byId[u.id].cost * A.FORM[u.form] * 2;
const score = team => team.reduce((s, u) => s + val(u), 0) + Object.values(A.bonuses(team)).reduce((s, b) => s + [0, 5, 10][b.lv], 0) + (team.some(u => A.byId[u.id].tr === 'kalasag') ? 3 : 0);
const line = u => ({ kalasag: 0, bida: 1, karibal: 2, pilyo: 3, sensei: 4 })[A.byId[u.id].tr];
function best(all, n) { let top = null, s = -1; const go = (i, t) => { if (t.length === Math.min(n, all.length)) { const v = score(t); if (v > s) { s = v; top = t.slice(); } return; } for (let j = i; j < all.length; j++) { t.push(all[j]); go(j + 1, t); t.pop(); } }; go(0, []); return top; }
function arrange(run) { const all = [...run.team, ...run.bench].filter(Boolean), t = best(all, A.teamSize(run.round)).sort((a, b) => line(a) - line(b)), rest = all.filter(u => !t.includes(u)); run.team = [...t, ...Array(5).fill(null)].slice(0, 5); run.bench = [...rest, ...Array(A.BENCH).fill(null)].slice(0, A.BENCH); }
function play(seed, smart) {
  const run = A.newRun(seed), r = A.rng(seed * 3 + 7);
  while (run.round <= A.WINS && run.lives > 0) {
    for (let k = 0; k < 40; k++) {
      const can = run.shop.map((id, i) => i).filter(i => run.shop[i] && A.byId[run.shop[i]].cost <= run.gold);
      if (!smart) { if (!can.length) break; const full = !run.bench.includes(null); if (full) { const i = r.pick([0, 1, 2]); run.gold += A.sellFor(run.bench[i]); run.bench[i] = null; } if (!A.buy(run, r.pick(can))) break; continue; }
      const all = [...run.team, ...run.bench].filter(Boolean), now = score(best(all, A.teamSize(run.round)) || []);
      let pick = -1, gain = .5; for (const i of can) { const id = run.shop[i]; let g; if (A.owned(run, id)) g = 6 + A.byId[id].cost; else { const t = score(best([...all, { id, form: 1 }], A.teamSize(run.round))); g = t - now; } g /= Math.sqrt(A.byId[id].cost); if (g > gain) { gain = g; pick = i; } }
      if (pick >= 0) { if (!run.bench.includes(null)) { const w = run.bench.map((u, i) => [val(u), i]).sort((a, b) => a[0] - b[0])[0][1]; if (!A.owned(run, run.shop[pick])) { run.gold += A.sellFor(run.bench[w]); run.bench[w] = null; } } if (!A.buy(run, pick)) break; arrange(run); }
      else if (run.gold >= 4) { run.gold -= A.ROLL; A.roll(run); } else break;
    }
    if (smart) arrange(run); else { const all = [...run.team, ...run.bench].filter(Boolean); run.team = [...all.slice(0, A.teamSize(run.round)), ...Array(5).fill(null)].slice(0, 5); run.bench = [...all.slice(A.teamSize(run.round)), null, null, null].slice(0, 3); }
    const o = A.opponent(seed, run.round), b = A.battle(run.team, o.team, o.power);
    (play.rounds[run.round] ||= [0, 0, 0])[b.win ? 0 : 1]++; play.rounds[run.round][2] += b.time; if (smart) run.team.filter(Boolean).forEach(u => { const x = play.used[u.id] ||= [0, 0]; x[0]++; x[1] += b.win; });
    A.next(run, b.win);
  }
  return run;
}
for (const smart of [false, true]) {
  play.rounds = {}; play.used = {}; let champ = 0, reach = 0; for (let i = 1; i <= N; i++) { const r = play(i * 101, smart); champ += r.round > A.WINS; reach += r.round; }
  console.log(smart ? 'drafts for bonuses' : 'buys at random', `champion ${(champ / N * 100).toFixed(0)}%  average round ${(reach / N).toFixed(1)}`);
  console.log('  win rate and length by round:', Object.entries(play.rounds).map(([k, [w, l, t]]) => `${k}:${(w / (w + l) * 100).toFixed(0)}%/${(t / (w + l)).toFixed(0)}s`).join(' '));
}
// Even fights: every fighter in random teams of equal cost, to spot anyone too strong or too weak.
const r = A.rng(5), st = {}; let same = true;
for (let i = 0; i < N * 24; i++) { const mk = () => { let t; do t = Array.from({ length: 4 }, () => r.pick(A.FIGHTERS)); while (new Set(t).size < 4 || t.reduce((s, f) => s + f.cost, 0) !== 12); return t.sort((a, b) => line(a) - line(b)).map(f => ({ id: f.id, form: 1 })); }; const a = mk(), b = mk(), w = A.battle(a, b).win; if (i < 40 && A.battle(a, b).win !== w) same = false; for (const [t, x] of [[a, w], [b, !w]]) t.forEach(u => { (st[u.id] ||= [0, 0])[0]++; st[u.id][1] += x; }); }
console.log('fighter win rates:', Object.entries(st).map(([k, [n, w]]) => [k, Math.round(w / n * 100)]).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', ')); console.log('same fight, same result:', same);
