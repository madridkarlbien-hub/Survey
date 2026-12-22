// Tournament Arc: fighters, team bonuses, shop and the battle engine. No page code, no dice in battle.
// Author: Karl Bien Madrid
(function (root) {
'use strict';
const ELEMENTS = {
  apoy: { name: 'Fire', color: '#e8321f', at: [2, 4], text: ['Fire fighters burn what they hit for 6% of its health over 3 seconds', 'The whole team burns for 12%'] },
  kidlat: { name: 'Lightning', color: '#f0b400', at: [2, 4], text: ['Lightning fighters attack 30% faster', 'The whole team attacks 45% faster'] },
  tubig: { name: 'Water', color: '#1478d4', at: [2, 4], text: ['The team heals 2% every second', 'The team heals 4% every second'] },
  hangin: { name: 'Wind', color: '#0f9a68', at: [2, 4], text: ['Wind fighters dodge the first 2 hits', 'The whole team dodges the first 3 hits'] },
  anino: { name: 'Shadow', color: '#6b3cc4', at: [2, 4], text: ['Shadow fighters heal for 25% of the damage they deal', 'The whole team heals for 35%'] },
};
const TROPES = {
  bida: { name: 'Hero', at: [2, 3], text: ['When a teammate falls, heroes heal 20% and gain 35% attack', 'They heal 35% and gain 60% attack'] },
  karibal: { name: 'Rival', at: [2, 3], text: ['Rivals deal 30% more damage to anyone stronger than them', 'Rivals deal 50% more damage to everyone'] },
  sensei: { name: 'Mentor', at: [2, 3], text: ['The team starts with 30 energy', 'The team starts with 60 energy'] },
  kalasag: { name: 'Guardian', at: [2, 3], text: ['The first two in line get a 25% health shield', 'The whole team gets a 30% shield'] },
  pilyo: { name: 'Trickster', at: [2, 3], text: ['Enemies gain energy 20% slower', 'Enemies gain energy 40% slower'] },
};
// hp, atk, spd (attacks a second). aim: front or back. move: what the special does.
const F = (id, name, el, tr, cost, hp, atk, spd, aim, move, say, look) => ({ id, name, el, tr, cost, hp, atk, spd, aim, move, say, look });
const FIGHTERS = [
  F('alab', 'Alab', 'apoy', 'bida', 2, 580, 48, .8, 'front', { name: 'Fist of the Sun', kind: 'hit', x: 4.2, text: 'One huge punch to the front enemy' }, 'I promised I would win!', { hair: 'spike', eye: 'big', top: 'gi', extra: 'band' }),
  F('kaien', 'Kaien', 'apoy', 'karibal', 3, 590, 63, .9, 'front', { name: 'Twin Ember Slash', kind: 'multi', n: 2, x: 2.7, text: 'Cuts the first two enemies' }, 'Do not fall before I defeat you.', { hair: 'sweep', eye: 'sharp', top: 'coat', extra: 'scar' }),
  F('baga', 'Granny Ember', 'apoy', 'sensei', 4, 640, 62, .7, 'back', { name: 'Ring of Embers', kind: 'all', x: 1.75, text: 'Burns every enemy' }, 'In my day, we trained inside the volcano.', { hair: 'bun', eye: 'calm', top: 'robe', extra: 'pipe' }),
  F('bulkan', 'Bulkan', 'apoy', 'kalasag', 3, 1040, 45, .6, 'front', { name: 'Magma Wall', kind: 'shield', who: 'self', x: .34, text: 'Gives himself a large shield' }, 'Hit me again. I was not ready.', { hair: 'mane', eye: 'small', top: 'armor', extra: 'horns' }),
  F('kislap', 'Kislap', 'kidlat', 'bida', 3, 520, 49, 1.1, 'back', { name: 'Thousand-Step Dash', kind: 'hit', aim: 'back', x: 4.1, text: 'Strikes the enemy at the back' }, 'Too slow! Try again!', { hair: 'tails', eye: 'big', top: 'sport', extra: 'goggles' }),
  F('raiga', 'Raiga', 'kidlat', 'karibal', 4, 600, 76, .85, 'front', { name: 'Zero-Second Draw', kind: 'hit', aim: 'weak', x: 4.6, text: 'Cuts down the enemy with the least health' }, 'It is already over.', { hair: 'pony', eye: 'sharp', top: 'coat', extra: 'patch' }),
  F('chispa', 'Chispa', 'kidlat', 'pilyo', 2, 490, 44, 1.05, 'back', { name: 'Static Prank', kind: 'stun', aim: 'strong', x: 2.0, sec: 2.2, text: 'Stuns the strongest enemy' }, 'Shake my hand? Come on, shake it.', { hair: 'bob', eye: 'wink', top: 'hood', extra: 'bolt' }),
  F('dagit', 'Master Dagit', 'kidlat', 'sensei', 3, 660, 56, .8, 'back', { name: 'Overcharge', kind: 'energy', x: 30, text: 'Gives every teammate 30 energy' }, 'You were never training. You were ready.', { hair: 'bald', eye: 'calm', top: 'robe', extra: 'beard' }),
  F('agos', 'Agos', 'tubig', 'bida', 3, 680, 54, .8, 'front', { name: 'Rising Tide Kick', kind: 'all', x: 1.6, text: 'Hits every enemy' }, 'The sea never gives up. Neither do I.', { hair: 'long', eye: 'big', top: 'sport', extra: 'shell' }),
  F('mutya', 'Mutya', 'tubig', 'sensei', 4, 660, 56, .8, 'back', { name: 'Moon Pool', kind: 'heal', x: .2, text: 'Heals the whole team for 20%' }, 'Breathe. You still have one more in you.', { hair: 'long', eye: 'calm', top: 'robe', extra: 'moon' }),
  F('dagat', 'Dagat', 'tubig', 'kalasag', 2, 930, 39, .6, 'front', { name: 'Reef Shell', kind: 'shield', who: 'all', x: .12, text: 'Shields the whole team' }, 'Stay behind me. Snacks are in the bag.', { hair: 'mohawk', eye: 'small', top: 'armor', extra: 'plaster' }),
  F('ulan', 'Ulan', 'tubig', 'pilyo', 3, 560, 52, .9, 'back', { name: 'Rain Mirror', kind: 'drain', x: 45, text: 'Takes 45 energy from every enemy' }, 'Which one is me? Guess wrong.', { hair: 'bob', eye: 'half', top: 'coat', extra: 'umbrella' }),
  F('habagat', 'Habagat', 'hangin', 'bida', 4, 680, 61, 1, 'front', { name: 'Hundred-Gale Combo', kind: 'multi', n: 5, x: 1.7, text: 'Kicks up to five enemies in line' }, 'Everyone lent me their strength!', { hair: 'spike', eye: 'big', top: 'gi', extra: 'scarf' }),
  F('hayate', 'Hayate', 'hangin', 'karibal', 2, 490, 54, .95, 'back', { name: 'Crescent Cut', kind: 'hit', aim: 'back', x: 3.8, text: 'Cuts the enemy at the back' }, 'We are not friends. Stand up.', { hair: 'sweep', eye: 'sharp', top: 'hood', extra: 'mask' }),
  F('bundok', 'Bundok', 'hangin', 'kalasag', 3, 1050, 44, .55, 'front', { name: 'Eye of the Storm', kind: 'shield', who: 'front', x: .3, text: 'Shields the first two in line' }, 'The mountain does not chase the wind.', { hair: 'bald', eye: 'small', top: 'gi', extra: 'beads' }),
  F('pipit', 'Pipit', 'hangin', 'pilyo', 2, 520, 48, 1.1, 'back', { name: 'Feather Swap', kind: 'dodge', x: 1, text: 'Every teammate dodges one more hit' }, 'Missed me! Missed me again!', { hair: 'tails', eye: 'wink', top: 'hood', extra: 'feather' }),
  F('dilim', 'Dilim', 'anino', 'karibal', 3, 640, 68, .85, 'front', { name: 'Nightfall Edge', kind: 'hit', x: 3.9, leech: .5, text: 'A heavy cut that heals him for half' }, 'I left the light behind for this.', { hair: 'long', eye: 'half', top: 'coat', extra: 'scar' }),
  F('lamat', 'Professor Lamat', 'anino', 'sensei', 3, 580, 50, .8, 'back', { name: 'Cursed Lesson', kind: 'weaken', x: .22, text: 'Every enemy loses 22% attack' }, 'Lesson one. You have already lost.', { hair: 'sweep', eye: 'glass', top: 'suit', extra: 'book' }),
  F('bakal', 'Bakal', 'anino', 'kalasag', 4, 1220, 56, .6, 'front', { name: 'Iron Hunger', kind: 'feast', x: 2.2, heal: .3, text: 'Hits the front enemy and heals himself 30%' }, 'I do not break. I wait.', { hair: 'mane', eye: 'glow', top: 'armor', extra: 'horns' }),
  F('multo', 'Multo', 'anino', 'pilyo', 2, 500, 48, .95, 'back', { name: 'Peekaboo', kind: 'stun', aim: 'charged', x: 2.0, sec: 2.2, text: 'Stuns the enemy closest to a special move' }, 'Do not look behind you.', { hair: 'bob', eye: 'half', top: 'robe', extra: 'flame' }),
];
const byId = Object.fromEntries(FIGHTERS.map(f => [f.id, f]));
const FORM = [0, 1, 1.75, 2.9];
const WINS = 8, LIVES = 3, ROLL = 1, SHOP = 5, BENCH = 3;
const teamSize = round => Math.min(5, 3 + Math.floor((round - 1) / 2)), income = round => round === 1 ? 9 : 7 + Math.floor(round / 2);
const sellFor = u => Math.max(1, byId[u.id].cost * [0, 1, 2, 4][u.form] - 1);

function rng(n) { let a = n >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.pick = x => x[Math.floor(f() * x.length)]; return f; }

function bonuses(team) {
  const ids = [...new Set(team.filter(Boolean).map(u => u.id))], out = {};
  for (const [key, set] of [['el', ELEMENTS], ['tr', TROPES]]) for (const k in set) { const n = ids.filter(i => byId[i][key] === k).length; if (n) out[k] = { n, lv: n >= set[k].at[1] ? 2 : n >= set[k].at[0] ? 1 : 0 }; }
  return out;
}

const SCHOOLS = [ // who waits at each stage. Two choices each, so runs differ.
  [['Corner Boxing Club', ['dagat', 'alab', 'chispa']], ['Backstreet Tricksters', ['dagat', 'pipit', 'multo']]],
  [['Riverside Dojo', ['dagat', 'alab', 'ulan']], ['Hidden Wind Clan', ['bundok', 'hayate', 'pipit']]],
  [['Ember Academy', ['bulkan', 'alab', 'kaien', 'chispa']], ['Night Class 3-D', ['dagat', 'dilim', 'lamat', 'multo']]],
  [['Thunder Institute', ['dagat', 'kislap', 'chispa', 'dagit']], ['The Rivals League', ['bulkan', 'kaien', 'dilim', 'hayate']]],
  [['Order of the Shield', ['bulkan', 'bundok', 'dagat', 'agos', 'mutya']], ['Storm Sky Temple', ['bundok', 'habagat', 'hayate', 'pipit', 'dagit']]],
  [['Moon Pool Shrine', ['dagat', 'agos', 'ulan', 'mutya', 'dagit']], ['Volcano Heart', ['bulkan', 'alab', 'kaien', 'baga', 'lamat']]],
  [['The Former Champions', ['bakal', 'raiga', 'kislap', 'dagit', 'chispa']], ['Black Sun Society', ['bakal', 'dilim', 'raiga', 'lamat', 'multo']]],
  [['The Final Rival', ['bakal', 'dilim', 'raiga', 'kaien', 'mutya']], ['The Final Rival', ['bakal', 'bundok', 'habagat', 'hayate', 'baga']]],
];
const POWER = [.82, .95, 1, 1.12, 1.14, 1.2, 1.22, 1.3];
function opponent(seed, round) {
  const r = rng(seed * 31 + round * 977), [name, ids] = r.pick(SCHOOLS[round - 1]);
  const strong = [0, 0, 0, 0, 1, 2, 2, 3][round - 1]; // how many are in their second form
  return { name, power: POWER[round - 1], team: ids.map((id, i) => ({ id, form: i < strong ? 2 : 1 })) };
}
function shop(r, round) { const w = { 2: Math.max(4, 11 - round), 3: 6, 4: Math.min(6, round) }, bag = FIGHTERS.flatMap(f => Array(w[f.cost]).fill(f.id)); return Array.from({ length: SHOP }, () => r.pick(bag)); }

/* ---- battle. Returns { win, log, units }. Each log entry: [time, type, ...]. ---- */
function battle(mine, theirs, power = 1) {
  const log = [], U = [], B = [bonuses(mine), bonuses(theirs)], lv = (s, k) => B[s][k] ? B[s][k].lv : 0; let t = 0;
  [[mine, 1], [theirs, power]].forEach(([team, pw], side) => team.filter(Boolean).forEach((u, i) => {
    const f = byId[u.id], m = FORM[u.form] * pw, hp = Math.round(f.hp * m), k = lv(side, 'kidlat'), h = lv(side, 'hangin'), g = lv(side, 'kalasag');
    U.push({ n: U.length, side, i, f, form: u.form, max: hp, hp, atk: f.atk * m, spd: f.spd * (k === 2 ? 1.45 : k && f.el === 'kidlat' ? 1.3 : 1), cd: .5 + i * .13 + side * .05, en: [0, 30, 60][lv(side, 'sensei')], sh: g === 2 ? hp * .3 : g && i < 2 ? hp * .25 : 0, dodge: h === 2 ? 3 : h && f.el === 'hangin' ? 2 : 0, stun: 0, burn: [], pow: 1 });
  }));
  const start = U.map(u => ({ n: u.n, side: u.side, i: u.i, id: u.f.id, form: u.form, max: u.max, sh: Math.round(u.sh), en: u.en }));
  const live = s => U.filter(u => u.side === s && u.hp > 0), put = (...a) => log.push([+t.toFixed(2), ...a]), stat = u => put('stat', u.n, Math.max(0, Math.round(u.hp)), Math.round(u.sh), Math.min(100, Math.round(u.en)));
  const gain = (u, n) => { u.en = Math.min(100, u.en + n * [1, .8, .6][lv(1 - u.side, 'pilyo')]); };
  const rage = 1 / 30; // after 30 seconds everyone hits harder, so no fight drags on
  const might = u => u.atk * u.pow * (1 + Math.max(0, t - 30) * rage * 2);
  const heal = (u, n) => { if (u.hp > 0) u.hp = Math.min(u.max, u.hp + n); };
  function fall(u) {
    u.hp = 0; put('fall', u.n); const b = lv(u.side, 'bida');
    if (b) { const up = live(u.side).filter(x => x.f.tr === 'bida'); up.forEach(x => { heal(x, x.max * [0, .2, .35][b]); x.pow *= 1 + [0, .35, .6][b]; stat(x); }); if (up.length) put('bond', up.map(x => x.n)); }
  }
  function hurt(a, u, n, kind) {
    if (u.hp <= 0) return;
    if (a && kind !== 'burn' && u.dodge > 0) { u.dodge--; put('dodge', u.n); return; }
    if (a && a.f.tr === 'karibal') { const k = lv(a.side, 'karibal'); if (k === 2) n *= 1.5; else if (k && u.atk * u.pow > a.atk * a.pow || k && u.hp > a.hp) n *= 1.3; }
    const s = Math.min(u.sh, n); u.sh -= s; u.hp -= n - s; put('hit', a ? a.n : -1, u.n, Math.round(n), kind);
    if (a) {
      const l = lv(a.side, 'anino'), le = l === 2 ? .35 : l && a.f.el === 'anino' ? .25 : 0; if (le) heal(a, n * le);
      const b = lv(a.side, 'apoy'); if (kind !== 'burn' && (b === 2 || b && a.f.el === 'apoy')) { const pct = b === 2 ? .12 : .06; if (u.burn.length < 3) u.burn.push({ left: 3, n: Math.min(u.max * pct, a.atk * 5 * pct * 10) / 3 }); }
      gain(u, 6); stat(a);
    }
    stat(u); if (u.hp <= 0) fall(u);
  }
  const aim = (u, how) => { const e = live(1 - u.side); if (!e.length) return null; return how === 'back' ? e[e.length - 1] : how === 'weak' ? e.reduce((a, b) => b.hp < a.hp ? b : a) : how === 'strong' ? e.reduce((a, b) => b.atk * b.pow > a.atk * a.pow ? b : a) : how === 'charged' ? e.reduce((a, b) => b.en > a.en ? b : a) : e[0]; };
  function special(u) {
    const m = u.f.move, p = might(u), foes = live(1 - u.side), pals = live(u.side); u.en = 0; put('move', u.n, m.name); stat(u);
    if (m.kind === 'hit') { const e = aim(u, m.aim); hurt(u, e, p * m.x, 'big'); if (m.leech) heal(u, p * m.x * m.leech); }
    if (m.kind === 'multi') foes.slice(0, m.n).forEach(e => hurt(u, e, p * m.x, 'big'));
    if (m.kind === 'all') foes.forEach(e => hurt(u, e, p * m.x, 'big'));
    if (m.kind === 'feast') { hurt(u, aim(u), p * m.x, 'big'); heal(u, u.max * m.heal); }
    if (m.kind === 'stun') { const e = aim(u, m.aim); hurt(u, e, p * m.x, 'big'); if (e.hp > 0) { e.stun = m.sec; put('stun', e.n, m.sec); } }
    if (m.kind === 'shield') pals.filter((x, i) => m.who === 'all' || m.who === 'self' && x === u || m.who === 'front' && i < 2).forEach(x => { x.sh += u.max * m.x; stat(x); });
    if (m.kind === 'heal') pals.forEach(x => { heal(x, x.max * m.x); put('heal', x.n); stat(x); });
    if (m.kind === 'energy') pals.forEach(x => { if (x !== u) { gain(x, m.x); stat(x); } });
    if (m.kind === 'drain') foes.forEach(x => { x.en = Math.max(0, x.en - m.x); stat(x); });
    if (m.kind === 'dodge') pals.forEach(x => { x.dodge += m.x; });
    if (m.kind === 'weaken') foes.forEach(x => { x.pow = Math.max(.4, x.pow - m.x); put('weak', x.n); });
    if (u.hp > 0) stat(u);
  }
  let sec = 0; const D = .05;
  while (t < 90 && live(0).length && live(1).length) {
    t += D; sec += D;
    if (sec >= 1) { sec -= 1;
      for (const u of U) { if (u.hp <= 0) continue; const w = lv(u.side, 'tubig'); if (w) { heal(u, u.max * [0, .02, .04][w]); stat(u); } }
      for (const u of U) { if (u.hp <= 0 || !u.burn.length) continue; const n = u.burn.reduce((s, b) => s + b.n, 0); u.burn.forEach(b => b.left--); u.burn = u.burn.filter(b => b.left > 0); hurt(null, u, n, 'burn'); } }
    for (const u of U) {
      if (u.hp <= 0) continue; if (u.stun > 0) { u.stun -= D; continue; }
      if (!live(1 - u.side).length) break;
      u.cd -= D; if (u.cd > 0) continue; u.cd += 1 / u.spd;
      if (u.en >= 100) special(u); else { put('swing', u.n); hurt(u, aim(u, u.f.aim), might(u), 'hit'); gain(u, 14); stat(u); }
    }
  }
  return { win: live(0).length > 0 && !live(1).length, time: t, log, units: start };
}

/* ---- owning fighters ---- */
// Two of the same form merge. Units live in run.team (5 slots) and run.bench.
function merge(run) {
  for (let again = true; again;) { again = false;
    const all = [['team', run.team], ['bench', run.bench]].flatMap(([k, a]) => a.map((u, i) => u && { a, i, u }).filter(Boolean));
    for (const x of all) { const y = all.find(o => o !== x && o.u.id === x.u.id && o.u.form === x.u.form); if (y && x.u.form < 3) { x.a[x.i] = { id: x.u.id, form: x.u.form + 1 }; y.a[y.i] = null; again = true; run.merged = x.u.id; break; } } }
}
const owned = (run, id, form = 1) => [...run.team, ...run.bench].some(u => u && u.id === id && u.form === form);
function buy(run, k) {
  const id = run.shop[k]; if (!id || run.gold < byId[id].cost) return false; const u = { id, form: 1 };
  const n = run.team.filter(Boolean).length; let a = run.team, i = n < teamSize(run.round) ? run.team.indexOf(null) : -1; if (i < 0) { a = run.bench; i = run.bench.indexOf(null); }
  if (i < 0) { if (!owned(run, id)) return false; const spot = [run.team, run.bench].find(x => x.some(o => o && o.id === id && o.form === 1)), j = spot.findIndex(o => o && o.id === id && o.form === 1); spot[j] = { id, form: 2 }; } else a[i] = u;
  run.gold -= byId[id].cost; run.shop[k] = null; merge(run); return true;
}
const newRun = seed => ({ seed, round: 1, lives: LIVES, gold: income(1), team: Array(5).fill(null), bench: Array(BENCH).fill(null), shop: shop(rng(seed + 1), 1), rolls: 1, lock: false });
function roll(run) { run.rolls++; run.shop = shop(rng(run.seed + run.rolls * 7919), run.round); }
function next(run, win) { if (win) run.round++; else run.lives--; run.gold += income(Math.min(run.round, WINS)); if (!run.lock) roll(run); run.lock = false; }

const api = { ELEMENTS, TROPES, FIGHTERS, byId, FORM, WINS, LIVES, ROLL, BENCH, teamSize, income, sellFor, bonuses, opponent, battle, newRun, buy, roll, next, merge, owned, rng };
if (typeof module !== 'undefined') module.exports = api; else root.Arc = api;
})(typeof window !== 'undefined' ? window : globalThis);
