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
  ];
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
  const known = n => SIGNS.slice(0, Math.min(SIGNS.length, n + 1));
  const oil = run => OIL + 12 * has(run, 'oil');

  function face(r) {
    const old = r() < .35, hat = r.pick([0, 0, 0, 1, 2]), hair = r.pick(hat ? [0, 1, 2] : [0, 1, 1, 2, 2, 3, 4]);
    return { w: r.range(.35, .45), jaw: r.range(.78, 1.15), nose: r.range(.045, .085), len: r.range(.0, .1), brow: r.range(.035, .085), eye: r.range(.1, .125), hair, hat, beard: r() < .3 && hair !== 3 ? 1 : 0, tone: old ? .95 : r.pick([.06, .06, .3]), skin: r.range(.6, .9), cloth: r.int(3), tall: r.range(-.08, .08) };
  }
  function night(run) {
    const n = run.night, r = rng(run.seed * 31 + n * 7919), size = COUNT[Math.min(n, LAST) - 1], pool = known(n);
    let m = Math.floor(size / 2) + (size % 2 ? r.int(2) : r.int(3) - 1); m = Math.max(1, Math.min(size - 1, m));
    const roles = r.shuffle(Array.from({ length: size }, (_, i) => i < m));
    const names = r.shuffle(NAMES), jobs = r.shuffle(JOBS), lines = r.shuffle(LINES);
    let first = true;
    return roles.map((monster, i) => {
      const f = face(r), scarred = pool.some(s => s.id === 'scar') && r() < .6;
      let signs = [];
      if (monster) {
        const newest = pool[pool.length - 1].id;
        signs = r.shuffle(pool.map(s => s.id)).slice(0, n < 3 ? 2 : r() < .45 ? 2 : 1);
        if (first && !signs.includes(newest)) signs[0] = newest;
        first = false;
      }
      const side = signs.includes('scar') || scarred ? r.pick([-1, 1]) : 0;
      return { name: names[i], job: jobs[i], line: lines[i], monster, signs, face: f, list: side, scar: signs.includes('scar') ? -side : side, growl: monster && r() < 1 - Math.pow(.5, has(run, 'dog')) };
    });
  }
  // One decision. `left` is the share of lamp oil remaining, 0 to 1.
  function judge(run, v, letIn, left) {
    const ok = letIn !== v.monster, out = { ok, letIn, points: 0, lost: null, salt: false };
    if (ok) {
      run.streak++; run.right++; run.best = Math.max(run.best, run.streak); if (v.monster) run.caught++;
      out.points = 10 * Math.min(5, 1 + Math.floor(run.streak / 3)) * (left > .5 ? Math.pow(2, has(run, 'gambler')) : 1);
      run.score += out.points; return out;
    }
    run.streak = 0;
    if (v.monster && has(run, 'salt')) { run.gifts.salt--; out.salt = true; return out; }
    run.candles--;
    if (v.monster) { const own = Object.keys(run.gifts).filter(k => run.gifts[k] > 0); if (own.length) { out.lost = own[(run.seed + run.right) % own.length]; run.gifts[out.lost]--; } }
    return out;
  }
  function offers(run) {
    const r = rng(run.seed * 17 + run.night * 104729);
    return r.shuffle(GIFTS.filter(g => (g.id !== 'candle' || run.candles < 3) && !(['bell', 'digger'].includes(g.id) && has(run, g.id)) && has(run, g.id) < 3)).slice(0, 3);
  }
  function take(run, id) { if (id === 'candle') run.candles++; else run.gifts[id] = has(run, id) + 1; }
  root.Door = { SIGNS, GIFTS, LAST, rng, newRun, night, judge, offers, take, known, has, oil, face };
})(typeof window === 'undefined' ? globalThis : window);
