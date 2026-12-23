// Seven Moons: rules only, no page code, so bots can play it in node. Author: Karl Bien Madrid
(function (root) {
'use strict';
const STEP = 6, GAP = 36, NECK = 34, W = 1500, H = 1100, TURN = 4.2, SPEED = 185;
const BANDS = {
  plain: ['Plain', 0, 'Does nothing yet. Makes you longer.'],
  fang: ['Fang', 8, '+2 bite.'], ember: ['Ember', 9, 'The loop burns for 3 seconds.'], tide: ['Tide', 8, 'Pulls in spirits just outside the loop.'],
  thunder: ['Thunder', 12, 'Lightning hits 2 spirits outside the loop.'], pearl: ['Pearl', 7, '+1 pearl for every 3 spirits swallowed.'], drum: ['Drum', 9, '+1 bite for every loop in a row, up to 5.'],
  moss: ['Moss', 10, 'Every 14 spirits it swallows heal a heart.'], comet: ['Comet', 12, 'Throws a star at the strongest spirit.'], frost: ['Frost', 8, 'Slows every spirit near you.'],
  hunger: ['Hunger', 11, '+1 bite for every 30 spirits this run, up to 7.'], gong: ['Gong', 12, 'The band behind it works twice.'], mirror: ['Mirror', 11, 'Copies the band in front of it.'],
  thorn: ['Thorn', 7, 'Always on. Hurts spirits that touch this band.'], shell: ['Shell', 11, 'Always on. Blocks a hit every 14 seconds.'], lantern: ['Lantern', 8, 'Always on. Spirits chase this band, not your head.'], heart: ['Heart', 13, 'Always on. One more heart.'],
};
const FOES = {
  santelmo: { name: 'Santelmo', hp: 1, r: 13, v: 30, from: 1, w: 9, text: 'Lost fire over the water. Harmless until it flares red.' },
  nuno: { name: 'Nuno', hp: 5, r: 18, v: 0, from: 2, w: 2, text: 'An old one in a mound. Throws curses.' },
  manananggal: { name: 'Manananggal', hp: 4, r: 18, v: 95, from: 3, w: 3, text: 'Half a body with wings. Waits, then dives.' },
  tikbalang: { name: 'Tikbalang', hp: 7, r: 20, v: 60, from: 4, w: 2, text: 'Horse-headed. Stamps, then charges in a line.' },
  kapre: { name: 'Kapre', hp: 17, r: 30, v: 34, from: 5, w: 1, text: 'A giant with a cigar. Slow, and hard to swallow.' },
  sigbin: { name: 'Sigbin', hp: 5, r: 16, v: 105, from: 5, w: 3, text: 'You only see it when it is close.' },
  sirena: { name: 'Sirena', hp: 6, r: 17, v: 60, from: 4, w: 2, text: 'Her song turns your head toward her.' },
  sarimanok: { name: 'Sarimanok', hp: 1, r: 15, v: 150, from: 2, w: 0, text: 'A lucky bird. It never hurts you, and it does not stay long. Worth 8 pearls.' },
};
const MOONS = { still: ['The First Moon', 'It has never been hunted before.'], twin: ['The Twin Moon', 'Bite it hard and there are two.'], ring: ['The Ringing Moon', 'It throws rings of light.'], shy: ['The Shy Moon', 'It moves away after every bite.'], pull: ['The Heavy Moon', 'It drags the sea toward itself.'], dark: ['The Dark Moon', 'It puts out the light.'], last: ['The Last Moon', 'Haliya guards it with two blades.'] };
// One of these after every moon. They change the rules for the rest of the hunt.
const STONES = {
  tail: ['Tail Stone', 'Your last three bands work in every loop.'], small: ['Small Sky', 'Loops of 8 bands or fewer work twice.'], big: ['Big Sky', 'Loops of 12 bands or more bite twice as hard.'], pair: ['Pair Stone', 'Two of the same band side by side: +3 bite.'],
  memory: ['Long Memory', 'Loops count as in a row for 10 seconds, even after an empty one.'], jaw: ['Loose Jaw', 'You turn tighter.'], skin: ['Thick Skin', 'The first hit under every moon does nothing.'], cold: ['Cold Water', 'Lost fires flare half as long.'],
  belly: ['Full Belly', 'Swallow 5 or more at once to heal half a heart.'], trade: ['Old Friends', 'Bands cost 2 pearls less.'], luck: ['Lucky Feather', 'The Sarimanok comes every time.'], long: ['Old Skin', 'Three more bands of length.'],
};
const P = n => Array(n).fill('plain'), SERPENTS = {
  bakunawa: { name: 'Bakunawa', text: 'The one from the stories. No weakness.', need: 0, hearts: 10, bands: ['fang', 'plain', 'plain', 'tide', ...P(8)] },
  reef: { name: 'Reef Serpent', text: 'Its sides do the hurting.', need: 2, hearts: 10, bands: ['fang', 'plain', 'plain', 'thorn', 'plain', 'lantern', 'thorn', ...P(5)] },
  storm: { name: 'Storm Serpent', text: 'Short and loud. Harder to close a loop.', need: 4, hearts: 10, bands: ['thunder', 'drum', 'fang', ...P(7)] },
  old: { name: 'The Old One', text: 'Very long. Huge loops, but slow to close.', need: 7, hearts: 12, bands: ['fang', 'gong', 'ember', 'tide', ...P(10)] },
};
// Each tide adds to the ones before it.
const TIDES = ['Calm water.', 'Spirits are 20% tougher.', 'Bands cost 1 pearl more.', 'Moons are 25% tougher.', 'You heal less between moons.', 'Spirits are 12% faster.', 'You start with one heart less.'];
function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.int = n => Math.floor(f() * n); f.pick = l => l[f.int(l.length)]; f.shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = f.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return f; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---- the run between nights ---- */
const newRun = (seed, serpent = 'bakunawa', tide = 0) => { const s = SERPENTS[serpent]; return { v: 1, seed, serpent, tide, stones: [], offer: null, base: s.hearts - (tide >= 6 ? 2 : 0), moon: 1, hearts: s.hearts - (tide >= 6 ? 2 : 0), pearls: 0, eaten: 0, best: 0, moss: 0, bands: [...s.bands], shop: null, rolls: 0 }; };
const count = (run, id) => run.bands.filter(b => b === id).length, maxHearts = run => (run.base || 10) + 2 * count(run, 'heart') /* in halves */;
const moonOf = run => run.moon === 1 ? 'still' : run.moon >= 7 ? 'last' : rng(run.seed + 5).shuffle(['twin', 'ring', 'shy', 'pull', 'dark'])[run.moon - 2];
function stock(run) { const r = rng(run.seed * 7 + run.moon * 101 + run.rolls * 13), have = [...new Set(run.bands)]; run.shop = r.shuffle(Object.keys(BANDS).filter(k => k !== 'plain' && !(k === 'heart' && count(run, 'heart') > 2) && !(k === 'shell' && count(run, 'shell') > 1))).slice(0, 4); if (have.length > 3 && r() < .5) run.shop[3] = r.pick(have.filter(k => k !== 'plain' && k !== 'heart' && !run.shop.includes(k)).concat(run.shop[3])); }
const got = (run, id) => !!run.stones && run.stones.includes(id), price = (run, id) => Math.max(1, BANDS[id][1] + ((run.tide || 0) >= 2 ? 1 : 0) - (got(run, 'trade') ? 2 : 0));
function stones(run) { const r = rng(run.seed * 19 + run.moon * 211), l = Object.keys(STONES).filter(k => !got(run, k)); run.offer = r.shuffle(l).slice(0, 3); }
function take(run, id) { if (!run.offer || !run.offer.includes(id)) return false; run.stones = [...(run.stones || []), id]; run.offer = null; if (id === 'long') run.bands.push('plain', 'plain', 'plain'); return true; }
// A bought band takes the place of the first plain one, or makes you longer.
function buy(run, i) { const id = run.shop[i]; if (!id || run.pearls < price(run, id)) return false; run.pearls -= price(run, id); run.shop[i] = null; const p = run.bands.indexOf('plain'); if (p >= 0) run.bands[p] = id; else run.bands.push(id); if (id === 'heart') run.hearts += 2; return true; }
const sellFor = id => Math.floor(BANDS[id][1] / 2);
function sell(run, i) { const id = run.bands[i]; if (!id || id === 'plain' || id === 'heart') return false; run.pearls += sellFor(id); run.bands[i] = 'plain'; return true; }
function swap(run, i, j) { [run.bands[i], run.bands[j]] = [run.bands[j], run.bands[i]]; }
function roll(run) { if (run.pearls < 3) return false; run.pearls -= 3; run.rolls++; stock(run); return true; }

/* ---- one night on the water ---- */
function Night(run) {
  const g = this, r = rng(run.seed * 31 + run.moon * 977), M = run.moon, tide = run.tide || 0, hpUp = (1 + .22 * (M - 1)) * (tide >= 1 ? 1.2 : 1), turn = TURN + (got(run, 'jaw') ? 1 : 0), bird = rng(run.seed * 3 + M)() < (got(run, 'luck') ? 1 : .55) && M > 1 ? 9 + r() * 12 : 1e9; let id = 0, spawn = .4;
  Object.assign(g, { run, x: W / 2, y: H / 2, a: 0, want: 0, path: [], foes: [], shots: [], fires: [], t: 0, safe: 1.5, fed: 0, quota: 14 + 5 * M, kind: moonOf(run), moon: null, chain: 0, last: -9, clear: true, gone: 0, fast: 0, shell: 0, slow: 0, log: [], over: null, W, H, free: got(run, 'skin'), birdAt: bird, pull: 0 });
  g.len = () => NECK + run.bands.length * GAP; for (let i = 0; i * STEP < g.len() + 60; i++) g.path.push({ x: g.x - i * STEP, y: g.y });
  g.band = i => g.path[Math.min(g.path.length - 1, Math.round((NECK + i * GAP) / STEP))];
  const say = (...e) => g.log.push(e);
  const add = (k, x, y, more) => { const F = FOES[k], f = { id: ++id, k, x, y, hp: Math.ceil(F.hp * hpUp), r: F.r, v: F.v * (1 + .03 * M) * (tide >= 5 ? 1.12 : 1), a: r() * 6.28, t: r() * 2, s: 0, hit: 0, ...more }; f.max = f.hp; g.foes.push(f); return f; };
  g.add = add;
  function arrive() { const list = Object.keys(FOES).filter(k => FOES[k].w && FOES[k].from <= M), tot = list.reduce((s, k) => s + FOES[k].w, 0); let q = r() * tot, k = list[0]; for (const z of list) { q -= FOES[z].w; if (q <= 0) { k = z; break; } } const a = r() * 6.28, d = 380 + r() * 160, x = Math.max(40, Math.min(W - 40, g.x + Math.cos(a) * d)), y = Math.max(40, Math.min(H - 40, g.y + Math.sin(a) * d)); if (Math.hypot(x - g.x, y - g.y) < 200) return; if (k === 'santelmo') { const n = 2 + r.int(3); for (let i = 0; i < n; i++) add(k, x + r() * 70 - 35, y + r() * 70 - 35); } else add(k, x, y); }
  function rise() { const a = g.a + Math.PI, x = Math.max(200, Math.min(W - 200, g.x + Math.cos(a) * 330)), y = Math.max(200, Math.min(H - 200, g.y + Math.sin(a) * 330)), hp = Math.round(16 * (1 + .62 * (M - 1)) * (tide >= 3 ? 1.25 : 1)); const m = { id: ++id, k: 'moon', boss: true, kind: g.kind, x, y, hp, max: hp, r: 40, v: 16 + 2 * M, a: r() * 6.28, t: 0, s: 0, hit: 0 }; g.foes.push(m); g.moon = m; if (g.kind === 'last') g.foes.push({ id: ++id, k: 'haliya', x: x + 80, y, hp: 60, max: 60, r: 22, v: 105, a: 0, t: 0, s: 0, hit: 0, guard: true }); say('rise', g.kind); }
  function hurt(f, n, why) { if (f.dead) return; f.hp -= n; f.hit = .25; say('hurt', f.x, f.y, Math.round(n), why); if (f.hp <= 0) die(f); else if (f.boss && f.kind === 'twin' && !f.half && f.hp <= f.max / 2) { f.half = true; f.r = 34; const o = { ...f, id: ++id, x: f.x + 90, a: f.a + 3, hp: f.hp }; g.foes.push(o); say('split', f.x, f.y); } }
  function die(f) { f.dead = true; if (f.guard) return say('swallow', f.x, f.y, f.k); if (f.boss) { say('moon', f.x, f.y); if (!g.foes.some(o => o.boss && !o.dead)) { g.over = 'won'; run.pearls += 6 + M; } return; } g.fed++; run.eaten++; run.pearls += f.k === 'sarimanok' ? 8 : 1; if (f.k === 'sarimanok') say('bird', f.x, f.y); say('swallow', f.x, f.y, f.k); }
  function bite(why) { if (g.safe > 0 || g.over) return; if (g.free) { g.free = false; g.safe = 1; return say('block', g.x, g.y); } if (count(run, 'shell') && g.shell <= 0) { g.shell = 14 / count(run, 'shell'); g.safe = 1; return say('block', g.x, g.y); } run.hearts -= why === 'santelmo' ? 1 : 2; g.safe = 1.6; g.chain = 0; say('ouch', g.x, g.y, why); if (run.hearts <= 0) g.over = 'lost'; }
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  function coil(k) {
    const poly = g.path.slice(0, k + 1), n = Math.max(1, Math.min(run.bands.length, Math.floor((k * STEP - NECK) / GAP + 1))), cx = poly.reduce((s, p) => s + p.x, 0) / poly.length, cy = poly.reduce((s, p) => s + p.y, 0) / poly.length, c = { x: cx, y: cy };
    g.chain = g.t - g.last < (got(run, 'memory') ? 10 : 5) ? g.chain + 1 : 1; g.last = g.t; let dmg = 1 + n * .12, reach = 0, fire = 0, bolts = 0, stars = 0, pearl = 0, moss = 0; const used = [], all = Array.from({ length: n }, (_, i) => i); if (got(run, 'tail')) for (let i = Math.max(n, run.bands.length - 3); i < run.bands.length; i++) all.push(i); const twice = got(run, 'small') && n <= 8 ? 2 : 1;
    for (const i of all) { if (i && run.bands[i] !== 'plain' && run.bands[i] === run.bands[i - 1] && got(run, 'pair')) dmg += 3; let b = run.bands[i], q = i; while (b === 'mirror' && q > 0) b = run.bands[--q]; const times = (i && run.bands[i - 1] === 'gong' ? 2 : 1) * twice; if (b !== 'plain') used.push(i);
      for (let z = 0; z < times; z++) { if (b === 'fang') dmg += 2; if (b === 'ember') fire++; if (b === 'tide') reach += 38; if (b === 'thunder') bolts += 2; if (b === 'pearl') pearl++; if (b === 'drum') dmg += Math.min(5, g.chain); if (b === 'moss') moss++; if (b === 'comet') stars++; if (b === 'frost') g.slow = Math.min(6, Math.max(g.slow, 0) + 2.5); if (b === 'hunger') dmg += Math.min(7, Math.floor(run.eaten / 30)); } }
    if (n >= 12 && got(run, 'big')) dmg *= 2;
    const hits = g.foes.filter(f => !f.dead && (inside(f, poly) || reach && dist(f, c) < reach + Math.sqrt(poly.length) * 7)), before = run.eaten; say('coil', poly, n, hits.length, used, dmg);
    for (const f of hits) { hurt(f, dmg, 'bite'); if (f.boss && !f.dead) { if (f.kind === 'shy') { f.x = 160 + r() * (W - 320); f.y = 160 + r() * (H - 320); say('blink', f.x, f.y); } } }
    const ate = run.eaten - before; if (ate) { run.best = Math.max(run.best, ate); if (ate >= 5 && got(run, 'belly') && run.hearts < maxHearts(run)) { run.hearts++; say('heal', g.x, g.y, 1); } if (pearl) run.pearls += Math.floor(ate * pearl / 3); if (moss) { run.moss += ate * moss; while (run.moss >= 14) { run.moss -= 14; if (run.hearts < maxHearts(run)) { run.hearts = Math.min(maxHearts(run), run.hearts + 2); say('heal', g.x, g.y); } } } }
    if (fire) g.fires.push({ poly, t: 3, n: fire * (1.5 + M * .5), tick: 0 }); const out = g.foes.filter(f => !f.dead && !hits.includes(f)).sort((a, b) => dist(a, g) - dist(b, g));
    for (let i = 0; i < bolts && out.length; i++) { const f = out[i % out.length]; say('bolt', f.x, f.y); hurt(f, 3 + M * .7, 'bolt'); } for (let i = 0; i < stars; i++) g.shots.push({ mine: true, x: g.x, y: g.y, vx: Math.cos(g.a + i) * 260, vy: Math.sin(g.a + i) * 260, t: 4, d: 5 + M * 1.2 });
    if (!hits.length && !got(run, 'memory')) g.chain = 0;
  }
  const shoot = (f, a, v) => g.shots.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 5 });
  g.tick = dt => {
    if (g.over) return; g.t += dt; for (const k of ['safe', 'fast', 'shell', 'slow']) g[k] = Math.max(0, g[k] - dt);
    const d = wrap(g.want - g.a); g.a = wrap(g.a + Math.max(-turn * dt, Math.min(turn * dt, d)) + g.pull * dt); g.pull = 0; let vx = Math.cos(g.a) * SPEED, vy = Math.sin(g.a) * SPEED; if (g.moon && g.kind === 'pull') { const m = g.foes.find(f => f.boss && !f.dead); if (m) { const q = dist(m, g) || 1; vx += (m.x - g.x) / q * 42; vy += (m.y - g.y) / q * 42; } }
    g.x = Math.max(16, Math.min(W - 16, g.x + vx * dt)); g.y = Math.max(16, Math.min(H - 16, g.y + vy * dt));
    let p = g.path[0]; while (Math.hypot(g.x - p.x, g.y - p.y) >= STEP) { g.gone += STEP; const q = Math.hypot(g.x - p.x, g.y - p.y); p = { x: p.x + (g.x - p.x) / q * STEP, y: p.y + (g.y - p.y) / q * STEP }; g.path.unshift(p); } g.path.length = Math.min(g.path.length, Math.ceil(g.len() / STEP) + 1);
    let near = 1e9, k = -1; for (let i = 26; i < g.path.length; i++) { const q = Math.hypot(g.path[i].x - g.x, g.path[i].y - g.y); if (q < near) { near = q; k = i; } } if (near > 24) g.clear = true; else if (near < 13 && (g.clear || g.gone > k * STEP)) { g.clear = false; g.gone = 0; coil(k); }
    if (g.t > g.birdAt) { g.birdAt = 1e9; const a = g.a + r() * 2 - 1; add('sarimanok', Math.max(60, Math.min(W - 60, g.x + Math.cos(a) * 260)), Math.max(60, Math.min(H - 60, g.y + Math.sin(a) * 260)), { t: 0 }); say('omen'); }
    spawn -= dt; const want = (g.moon ? 3 : 8) + M * 1.1; if (spawn <= 0) { spawn = .45; if (g.foes.filter(f => !f.boss && !f.guard).length < want) arrive(); } if (!g.moon && g.fed >= g.quota) rise();
    const lamps = run.bands.map((b, i) => b === 'lantern' ? i : -1).filter(i => i >= 0), thorns = run.bands.map((b, i) => b === 'thorn' ? i : -1).filter(i => i >= 0);
    for (const f of g.foes) { if (f.dead) continue; if (!f.boss && !f.guard && f.k !== 'sarimanok' && dist(f, g) > 780) { const a = g.a + r() * 2.4 - 1.2; f.x = Math.max(30, Math.min(W - 30, g.x + Math.cos(a) * 480)); f.y = Math.max(30, Math.min(H - 30, g.y + Math.sin(a) * 480)); } f.t += dt; f.hit = Math.max(0, f.hit - dt); let to = g; if (lamps.length && !f.boss && !f.guard) to = g.band(lamps[f.id % lamps.length]); const a = Math.atan2(to.y - f.y, to.x - f.x), q = Math.hypot(to.x - f.x, to.y - f.y), z = g.slow > 0 && !f.boss ? .45 : 1; let v = f.v * z, dir = a;
      if (f.k === 'santelmo') f.hot = (f.t + f.id * .37) % 7 > (got(run, 'cold') ? 6 : M === 1 ? 5.8 : 5); if (f.k === 'santelmo') dir += Math.sin(f.t * 2.2 + f.id) * 1.3; else if (f.k === 'nuno') { v = 0; if (f.t > 3.2 && q < 520) { f.t = 0; shoot(f, a, 165); } }
      else if (f.k === 'manananggal') { if (f.s === 0) { dir = q > 230 ? a : a + 1.6; if (f.t > 3 && q < 330) { f.s = 1; f.t = 0; } } else if (f.s === 1) { v = 0; if (f.t > .55) { f.s = 2; f.t = 0; f.a = a; } } else { dir = f.a; v = 330 * z; if (f.t > 1) { f.s = 0; f.t = 0; } } }
      else if (f.k === 'tikbalang') { if (f.s === 0) { if (f.t > 2.4 && q < 420) { f.s = 1; f.t = 0; } } else if (f.s === 1) { v = 0; f.a = f.t < .5 ? a : f.a; if (f.t > .8) { f.s = 2; f.t = 0; } } else { dir = f.a; v = 430 * z; if (f.t > .95) { f.s = 0; f.t = 0; } } }
      else if (f.k === 'kapre') { if (f.t > 4) { f.t = 0; for (const o of [-.35, 0, .35]) shoot(f, a + o, 130); } } else if (f.k === 'sigbin') dir = q > 150 ? a + Math.sin(f.id) * .7 : a;
      else if (f.k === 'sirena') { dir = q > 260 ? a : a + 1.8; f.sing = f.t > 3.4; if (f.sing) { v = 0; if (q < 340) { const h = wrap(Math.atan2(f.y - g.y, f.x - g.x) - g.a); g.pull += Math.max(-1, Math.min(1, h)) * 2.1; } if (f.t > 5.2) f.t = 0; } }
      else if (f.k === 'sarimanok') { dir = a + Math.PI + Math.sin(f.t * 2) * .8; if (q > 330) v *= .35; if (f.x < 90 || f.x > W - 90 || f.y < 90 || f.y > H - 90) dir = Math.atan2(H / 2 - f.y, W / 2 - f.x) + .5; if (f.t > 15) { f.dead = true; say('puff', f.x, f.y); continue; } }
      else if (f.k === 'haliya') { if (f.t > 3.4) { v = 380; dir = f.a; if (f.t > 4.2) f.t = 0; } else if (f.t > 2.8) { v = 0; f.a = a; } }
      else if (f.boss) { dir = f.a; if (r() < dt * .6) f.a += r() * 2 - 1; if (f.x < 150 || f.x > W - 150 || f.y < 150 || f.y > H - 150) f.a = Math.atan2(H / 2 - f.y, W / 2 - f.x); f.s += dt; const e = { ring: 2.7, last: 3.6, dark: 2.4, still: 99, twin: 4, shy: 3.2, pull: 3.4 }[f.kind]; if (f.s > e) { f.s = 0; const n = f.kind === 'ring' ? 11 : f.kind === 'last' ? 9 : 4; if (n < 5) for (let i = 0; i < n; i++) shoot(f, a + (i - (n - 1) / 2) * .28, 170); else for (let i = 0; i < n; i++) shoot(f, i / n * 6.283 + f.t, 145); say('ring', f.x, f.y); } }
      f.x = Math.max(f.r, Math.min(W - f.r, f.x + Math.cos(dir) * v * dt)); f.y = Math.max(f.r, Math.min(H - f.r, f.y + Math.sin(dir) * v * dt)); f.look = dir;
      // Your body is a wall to anything small that is not diving.
      if (!f.boss && !f.guard && f.s !== 2) for (let i = 5; i < g.path.length; i += 2) { const b = g.path[i], ex = f.x - b.x, ey = f.y - b.y, m = Math.hypot(ex, ey), lim = f.r * .6 + 9; if (m < lim && m > 0) { f.x += ex / m * (lim - m); f.y += ey / m * (lim - m); } }
      for (const i of thorns) { const b = g.band(i); if (Math.hypot(b.x - f.x, b.y - f.y) < f.r + 20 && !(f.thorn > g.t)) { f.thorn = g.t + .5; hurt(f, 1.5 + M * .6, 'thorn'); } }
      if (!f.dead && f.k !== 'sarimanok' && dist(f, g) < f.r * .75 + 5 && !(f.k === 'santelmo' && !f.hot)) { bite(f.k); if (f.k === 'santelmo' && !f.dead) { f.dead = true; g.fed++; say('puff', f.x, f.y); } } if (g.over) return; }
    for (const s of g.shots) { s.t -= dt; if (s.mine) { const f = g.foes.filter(f => !f.dead).sort((a, b) => b.hp - a.hp)[0]; if (!f) continue; const a = Math.atan2(f.y - s.y, f.x - s.x); s.vx += Math.cos(a) * 900 * dt; s.vy += Math.sin(a) * 900 * dt; const q = Math.hypot(s.vx, s.vy); if (q > 420) { s.vx *= 420 / q; s.vy *= 420 / q; } if (dist(s, f) < f.r + 10) { s.t = 0; hurt(f, s.d, 'star'); } } else if (dist(s, g) < 11) { s.t = 0; bite('curse'); } s.x += s.vx * dt; s.y += s.vy * dt; if (g.over) return; } g.shots = g.shots.filter(s => s.t > 0);
    for (const f of g.fires) { f.t -= dt; f.tick -= dt; if (f.tick <= 0) { f.tick = .5; for (const e of g.foes) if (!e.dead && inside(e, f.poly)) hurt(e, f.n / 2, 'fire'); } if (g.over) return; } g.fires = g.fires.filter(f => f.t > 0); g.foes = g.foes.filter(f => !f.dead);
  };
}
function next(run) { run.moon++; run.hearts = Math.min(maxHearts(run), run.hearts + ((run.tide || 0) >= 4 ? 2 : 4)); stock(run); stones(run); }
const api = { STONES, SERPENTS, TIDES, got, price, take, BANDS, FOES, MOONS, W, H, GAP, NECK, STEP, rng, newRun, Night, stock, buy, sell, swap, roll, next, moonOf, sellFor, maxHearts, count };
if (typeof module !== 'undefined') module.exports = api; else root.Sea = api;
})(typeof window !== 'undefined' ? window : globalThis);
