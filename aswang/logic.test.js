// Run: node aswang/logic.test.js
const B = require('./logic.js');
for (const level of Object.keys(B.LEVELS)) {
  const N = 1500, words = {}, kinds = {}, who = {}; let slow = 0, bad = 0, homeLie = 0;
  for (let i = 0; i < N; i++) {
    const t = Date.now(), c = B.generate('test' + i, level); slow = Math.max(slow, Date.now() - t);
    const w = B.byWords(c), left = w.filter(v => B.byTraces(c).includes(v));
    // Talking to everyone plus the scene and two hinted places must fit in the night.
    const cost = c.cast.length + 3;
    if (left.length !== 1 || left[0] !== c.aswang || cost > B.LEVELS[level].budget || Object.keys(c.hint).length !== 2) bad++;
    if (JSON.stringify(c) !== JSON.stringify(B.generate('test' + i, level))) bad++;
    words[w.length] = (words[w.length] || 0) + 1; kinds[c.kind] = (kinds[c.kind] || 0) + 1; who[c.aswang] = (who[c.aswang] || 0) + 1;
    if (c.claim[c.aswang][c.slot] === 'bahay') homeLie++;
  }
  console.log(level, { bad, slowestMs: slow, suspectsLeftByWords: words, kinds, homeLie: (homeLie / N).toFixed(2), who });
  if (bad) process.exitCode = 1;
}
