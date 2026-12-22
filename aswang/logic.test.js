// Author: Karl Bien Madrid.  Run: node aswang/logic.test.js
require('./logic.js'); const D = globalThis.Door;
let bad = 0, n = 0;
for (let s = 1; s <= 3000; s++) for (let k = 1; k <= 7; k++) {
  const run = D.newRun(s); run.night = k; const v = D.night(run), pool = D.known(k).map(x => x.id); n += v.length;
  const m = v.filter(x => x.monster);
  if (!m.length || m.length === v.length || !m.some(x => x.signs.includes(pool[pool.length - 1]))) bad++;
  for (const x of v) if (x.monster ? !x.signs.length || new Set(x.signs).size !== x.signs.length || x.signs.some(i => !pool.includes(i)) : x.signs.length || x.growl || x.scar !== x.list) bad++;
}
console.log('visitors', n, 'unfair', bad);
for (const eye of [.5, .75, .88, .95, 1]) {
  let win = 0, nights = 0, score = 0;
  for (let s = 1; s <= 1500; s++) {
    const r = D.rng(s + 5), run = D.newRun(s); 
    while (run.candles > 0 && run.night <= 7) {
      for (const v of D.night(run)) { const seen = v.monster ? v.growl || (eye > .5 ? r() < eye : r() < .5) : eye > .5 ? r() > 1 - (1 - eye) / 3 ? false : false : r() < .5; D.judge(run, v, !seen, .6); if (run.candles <= 0) break; }
      if (run.candles <= 0) break; D.take(run, r.pick(D.offers(run)).id); run.night++;
    }
    if (run.candles > 0) win++; nights += Math.min(7, run.night); score += run.score;
  }
  console.log(eye === .5 ? 'coin flip   ' : `spots ${eye * 100}%  `, 'survives', (win / 15).toFixed(0) + '%', ' night', (nights / 1500).toFixed(1), ' score', Math.round(score / 1500));
}
