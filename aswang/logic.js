// Author: Karl Bien Madrid
// The Monster Next Door: rules only, no page code, so it can be tested in node.
(function (root) {
  const SIGNS = [
    { id: 'lip', name: 'No groove', text: 'People have a groove between nose and lip. Monsters forget it.', miss: 'had no groove under the nose' },
    { id: 'shadow', name: 'Wrong shadow', text: 'Look at the wall behind them. A shadow cannot hide its horns.', miss: 'had horns in the shadow' },
    { id: 'seam', name: 'Red thread', text: 'Light the neck. Some of them come apart, and are sewn back on.', miss: 'had red thread around the neck' },
    { id: 'breath', name: 'No breath', text: 'It is freezing out. The living breathe fog.', miss: 'was not breathing' },
    { id: 'eyes', name: 'Backward eyes', text: 'Move your lamp. The glint in their eyes should follow it, not run away.', miss: 'had eyes that ran from the light' },
    { id: 'teeth', name: 'Needle teeth', text: 'Watch the mouth when they talk.', miss: 'had needle teeth' },
    { id: 'scar', name: 'Wrong scar', text: 'Your list says which cheek is scarred. Copies get it backward.', miss: 'had the scar on the wrong cheek' },
    { id: 'blink', name: 'Never blinks', text: 'People blink every few seconds. Count to five.', miss: 'never blinked' },
    { id: 'third', name: 'Third eye', text: 'Light the forehead. If something is hiding there, it opens.', miss: 'had an eye in its forehead' },
    { id: 'hand', name: 'A hand', text: 'Check the shoulders. Nobody should be standing behind them.', miss: 'had long fingers on its shoulder' },
  ];
  const GIFTS = [
    { id: 'oil', name: 'Lamp oil', text: 'Your lamp lasts 12 seconds longer every night.' },
    { id: 'glass', name: 'Polished glass', text: 'Your light spreads wider.' },
    { id: 'dog', name: 'Old dog', text: 'Growls at half of all monsters. Never at people. A second dog hears more.' },
    { id: 'bell', name: 'Church bell', text: 'Ring it once a night. If the visitor is a monster, its eyes flash red.' },
    { id: 'salt', name: 'Line of salt', text: 'Stops the next monster you let in. Used up when it works.' },
    { id: 'candle', name: 'Fresh candle', text: 'Get one candle back.' },
    { id: 'digger', name: 'Gravedigger', text: 'Tells you how many monsters are coming tonight.' },
    { id: 'gambler', name: 'Gambler', text: 'Right calls score double while the lamp is more than half full.' },
    { id: 'chalk', name: 'Chalk', text: 'Crosses out two signs each visitor does not have.' },
    { id: 'clock', name: 'Slow clock', text: 'Your lamp burns nothing for the first 4 seconds of every visitor.' },
    { id: 'ember', name: 'Ember', text: 'Every right call gives back 3 seconds of oil.' },
    { id: 'lantern', name: 'Old lantern', text: 'Monsters show one more sign.' },
    { id: 'tall', name: 'Tall candle', text: 'One more candle, on top of the usual three.' },
    { id: 'purse', name: 'Heavy purse', text: 'A night with no mistakes is worth 60 more.' },
  ];
  // What the night itself does. From the second night on.
  const OMENS = {
    fog: ['Fog', 'Your light does not reach as far.'], storm: ['Storm', 'Lightning shows everything, for a moment.'], wind: ['High wind', 'It keeps pushing your lamp around.'],
    moon: ['Blood moon', 'More monsters than people. Points count double.'], rush: ['Restless', 'Nobody waits longer than 12 seconds.'],
  };
  // Some callers offer something. It only counts if they really are who they say.
  const TRADES = { doctor: ['the doctor', 'one candle back'], lamplighter: ['the lamplighter', '15 seconds of oil'], hunter: ['the hunter', 'a line of salt'], peddler: ['the peddler', 'a gift from the cart'] };
  const NAMES = 'Agnes,Bram,Cora,Dov,Edith,Fenn,Greta,Hale,Ines,Jory,Katya,Lorne,Maud,Nils,Odette,Piers,Quill,Rhea,Silas,Tove,Ulric,Vera,Wendel,Ysolde,Anselm,Bettina,Corvin,Dagny,Emil,Freya,Gideon,Hester,Ivo,Judith,Klaus,Lottie,Magnus,Nora,Otto,Petra'.split(',');
  const JOBS = 'the baker,the cooper,the midwife,the tailor,the ferryman,the miller,the schoolteacher,the butcher,the beekeeper,the clockmaker,the shepherd,the chandler,the widow,the fiddler,the tanner,the locksmith'.split(',');
  const LINES = ['Please. I heard something in the field.', 'You know me. I sold you those boots.', 'My door is open and I did not open it.', 'Is it warm in there? It looks warm.', 'I left my brother out there. Do not ask.', 'Something called my name from the well.', 'I will sleep on the floor. I do not take up much room.', 'Why are you holding the lamp like that?', 'I ran the whole way. Can you not tell?', 'How many of you are in there?', 'Do not make me stand here. It is behind the fence.', 'I brought bread. See? Bread.', 'My dog will not come near me tonight.', 'You let the others in. I watched you.', 'It wore my mother\'s coat.', 'Say something. You are frightening me.', 'I am so cold I cannot feel my face.', 'I am who I say I am.', 'Hurry. The lamp is going down.', 'I knocked at three houses. Nobody lives there now.', 'Do I look strange to you?', 'I only need to be asked in.', 'There were four of us at supper.', 'Can I come in? It is a simple question.'];
  const COUNT = [3, 4, 5, 5, 6, 6, 7], LAST = 7, OIL = 60;

  function rng(seed) {
    let a = seed >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = n => Math.floor(f() * n); f.pick = a => a[f.int(a.length)]; f.range = (a, b) => a + f() * (b - a);
    f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = f.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return f;
  }
  const newRun = seed => ({ seed, night: 1, candles: 3, score: 0, streak: 0, best: 0, gifts: {}, right: 0, caught: 0 });
  const has = (run, id) => run.gifts[id] || 0;
  // Every village teaches the signs in its own order, so no two runs start alike.
  const order = run => { const r = rng(run.seed * 13 + 77), s = r.shuffle(SIGNS.filter(x => x.id !== 'lip')); return [SIGNS[0], ...s]; };
  const known = run => order(run).slice(0, Math.min(SIGNS.length, run.night + 1));
  const omen = run => { if (run.night < 2) return null; const k = rng(run.seed * 5 + 3).shuffle(Object.keys(OMENS)), i = run.night - 2; return i % 6 === 2 ? null : k[(i - (i > 2)) % 5]; };
  const max = run => 3 + has(run, 'tall');
  const oil = run => Math.max(30, OIL + 12 * has(run, 'oil') - 3 * Math.max(0, run.night - LAST));

  function face(r) {
    const old = r() < .35, hat = r.pick([0, 0, 0, 1, 2]), hair = r.pick(hat ? [0, 1, 2] : [0, 1, 1, 2, 2, 3, 4]);
    return { w: r.range(.35, .45), jaw: r.range(.78, 1.15), nose: r.range(.045, .085), len: r.range(.0, .1), brow: r.range(.035, .085), eye: r.range(.1, .125), hair, hat, beard: r() < .3 && hair !== 3 ? 1 : 0, tone: old ? .95 : r.pick([.06, .06, .3]), skin: r.range(.6, .9), cloth: r.int(3), tall: r.range(-.08, .08) };
  }
  function night(run) {
    const n = run.night, r = rng(run.seed * 31 + n * 7919), size = COUNT[Math.min(n, LAST) - 1], pool = known(run), om = omen(run);
    let m = Math.floor(size / 2) + (size % 2 ? r.int(2) : r.int(3) - 1); if (om === 'moon') m = Math.ceil(size * .67); m = Math.max(1, Math.min(size - 1, m));
    const roles = r.shuffle(Array.from({ length: size }, (_, i) => i < m));
    const names = r.shuffle(NAMES), jobs = r.shuffle(JOBS), lines = r.shuffle(LINES);
    let first = true;
    const out = roles.map((monster, i) => {
      const f = face(r), scarred = pool.some(s => s.id === 'scar') && r() < .6;
      let signs = [];
      if (monster) {
        const newest = pool[pool.length - 1].id;
        signs = r.shuffle(pool.map(s => s.id)).slice(0, (n < 3 ? 2 : n <= LAST && r() < .45 ? 2 : 1) + has(run, 'lantern'));
        if (first && !signs.includes(newest)) signs[0] = newest;
        first = false;
      }
      const side = signs.includes('scar') || scarred ? r.pick([-1, 1]) : 0;
      return { name: names[i], job: jobs[i], line: lines[i], monster, signs, face: f, list: side, scar: signs.includes('scar') ? -side : side, growl: monster && r() < 1 - Math.pow(.5, has(run, 'dog')) };
    });
    if (n > 1 && r() < .6) { const v = out[r.int(size)], k = r.pick(Object.keys(TRADES).filter(k => k !== 'doctor' || run.candles < max(run))); v.trade = k; v.job = TRADES[k][0]; }
    if (n > 2 && r() < .45) { const a = out.findIndex(v => v.monster && !v.trade), b = out.findIndex(v => !v.monster && !v.trade); if (a >= 0 && b >= 0) { const M = out[a], P = out[b]; for (const k of ['name', 'job', 'face', 'list']) P[k] = M[k]; P.scar = P.list; M.twin = P.twin = true; const c = Math.min(a, b), d = Math.max(a, b); out.splice(c + 1, 0, out.splice(d, 1)[0]); out[c + 1].second = true; } }
    if (has(run, 'chalk')) for (const v of out) v.chalk = r.shuffle(pool.map(s => s.id).filter(x => !v.signs.includes(x))).slice(0, 2 * has(run, 'chalk'));
    return out;
  }
  // One decision. `left` is the share of lamp oil remaining, 0 to 1.
  function judge(run, v, letIn, left) {
    const ok = letIn !== v.monster, out = { ok, letIn, points: 0, lost: null, salt: false };
    if (ok) {
      run.streak++; run.right++; run.best = Math.max(run.best, run.streak); if (v.monster) run.caught++;
      out.points = 10 * Math.min(5, 1 + Math.floor(run.streak / 3)) * (left > .5 ? Math.pow(2, has(run, 'gambler')) : 1) * (omen(run) === 'moon' ? 2 : 1);
      if (letIn && v.trade) { out.trade = v.trade; if (v.trade === 'doctor') run.candles = Math.min(max(run), run.candles + 1); if (v.trade === 'hunter') run.gifts.salt = has(run, 'salt') + 1; if (v.trade === 'peddler') { const g = offers({ ...run, seed: run.seed + 991 }).find(x => x.id !== 'candle'); if (g) { take(run, g.id); out.got = g.id; } } }
      run.score += out.points; return out;
    }
    run.streak = 0;
    if (v.monster && has(run, 'salt')) { run.gifts.salt--; out.salt = true; return out; }
    run.candles--;
    if (v.monster) { const own = Object.keys(run.gifts).filter(k => run.gifts[k] > 0 && k !== 'tall'); if (own.length) { out.lost = own[(run.seed + run.right) % own.length]; run.gifts[out.lost]--; } run.candles = Math.min(run.candles, max(run)); }
    return out;
  }
  function offers(run) {
    const r = rng(run.seed * 17 + run.night * 104729);
    return r.shuffle(GIFTS.filter(g => (g.id !== 'candle' || run.candles < max(run)) && !(['bell', 'digger', 'lantern', 'tall', 'clock'].includes(g.id) && has(run, g.id)) && has(run, g.id) < 3)).slice(0, 3);
  }
  function take(run, id) { if (id === 'candle') run.candles++; else { run.gifts[id] = has(run, id) + 1; if (id === 'tall') run.candles++; } }
  root.Door = { SIGNS, GIFTS, OMENS, TRADES, order, omen, max, LAST, rng, newRun, night, judge, offers, take, known, has, oil, face };
})(typeof window === 'undefined' ? globalThis : window);
