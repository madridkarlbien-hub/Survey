// Run: node couch/rounds.test.js   Bots play each round 1,500 times as nice/nice, mean/nice, mean/mean.
const only = (process.argv[2] || '').split(',').filter(Boolean), { ROUNDS, rng } = require('./rounds.js');
let fail = 0;
for (const [id, R] of Object.entries(ROUNDS)) { if (only.length && !only.includes(id)) continue;
  const row = {};
  for (const [label, g] of [['nice+nice', [0, 0]], ['mean+nice', [1, 0]], ['mean+mean', [1, 1]]]) {
    let pot = 0, a = 0, b = 0, t = 0, tr = 0; const N = 1500;
    for (let i = 0; i < N; i++) {
      const s = R.make(rng(i * 7 + 1)), bots = g.map(x => ({ greed: x })), down = [false, false]; let k = 0;
      while (!s.over && k++ < 4000) { for (const p of [0, 1]) { const w = R.bot(s, p, bots[p]); if (w && !down[p]) R.press(s, p); if (!w && down[p]) R.release(s, p); down[p] = w; } if (!s.over) R.tick(s, 1 / 60); }
      if (!s.over || s.over.pts.some(Number.isNaN)) { fail++; continue; }
      pot += s.over.pot; a += s.over.pts[0]; b += s.over.pts[1]; t += s.t; tr += s.over.traitor !== null;
    }
    row[label] = `pot ${(pot / N).toFixed(1)}  A ${(a / N).toFixed(1)}  B ${(b / N).toFixed(1)}  ${(t / N).toFixed(0)}s`;
  }
  console.log(id, row);
}
console.log('unfinished or broken rounds:', fail); process.exitCode = fail ? 1 : 0;
