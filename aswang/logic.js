// Aswang sa Baryo: case generator and solver. No page code here, so it can be tested alone.
// Author: Karl Bien Madrid
(function (root) {
'use strict';

const SLOTS = ['8 PM', '10 PM', 'Midnight'];
const PLACES = {
  kapilya: { name: 'Chapel', at: 'at the chapel' },
  tindahan: { name: 'Store', at: 'at the sari-sari store' },
  balon: { name: 'Well', at: 'by the old well' },
  palayan: { name: 'Rice field', at: 'out in the rice field' },
  ilog: { name: 'River', at: 'down by the river' },
};
const HOME = 'bahay';

// Traits anyone can see: hair, footwear, and what they carry.
const TRAITS = {
  hair: { long: 'long hair', short: 'short hair' },
  feet: { bakya: 'wears bakya', tsinelas: 'wears tsinelas', yapak: 'goes barefoot' },
  scent: { tabako: 'smokes tabako', sampagita: 'wears sampagita', luya: 'carries luya' },
};

const PEOPLE = [
  { id: 'ising', name: 'Aling Ising', job: 'store owner', hair: 'long', feet: 'tsinelas', scent: 'luya', sex: 'f', skin: '#b9794f', cloth: '#b8485e', low: '#5d2f49', old: 0,
    hi: 'If you are not buying, talk fast.', chat: ['Everyone in this barrio owes me money. A monster would at least pay in blood.', 'I counted the eggs twice tonight. Two are missing.'] },
  { id: 'berto', name: 'Mang Berto', job: 'rice farmer', hair: 'short', feet: 'yapak', scent: 'tabako', sex: 'm', skin: '#8f5a38', cloth: '#d8c79a', low: '#54606b', old: 0, hat: 1,
    hi: 'My carabao will not stop shaking. She knows something.', chat: ['Forty years I have walked that field at night. Tonight I ran.', 'Do not whistle after dark. I told them. Nobody listens.'] },
  { id: 'sabel', name: 'Lola Sabel', job: 'hilot', hair: 'long', feet: 'bakya', scent: 'tabako', sex: 'f', skin: '#a56c48', cloth: '#e6e0cf', low: '#3f5f66', old: 1,
    hi: 'Sit, child. You are cold. They always feel cold when one is near.', chat: ['My mother chased one off with a broom. A broom! People were braver.', 'Young ones laugh at my oil. They are not laughing tonight.'] },
  { id: 'doro', name: 'Ka Doro', job: 'fisherman', hair: 'short', feet: 'yapak', scent: 'luya', sex: 'm', skin: '#7f4e30', cloth: '#4d86a0', low: '#2f3f55', old: 0,
    hi: 'The fish are all gone from the shallows. Every one.', chat: ['The river went quiet. Rivers do not go quiet.', 'I would rather face a typhoon than this.'] },
  { id: 'nena', name: 'Nena', job: 'seamstress', hair: 'long', feet: 'tsinelas', scent: 'sampagita', sex: 'f', skin: '#c48a60', cloth: '#e3a24b', low: '#8b3a3f', old: 0,
    hi: 'Please walk me home after this.', chat: ['Someone ordered a very wide blouse. Wide at the back. I thought nothing of it.', 'I pricked my finger and three people turned to look.'] },
  { id: 'tomas', name: 'Kapitan Tomas', job: 'barrio captain', hair: 'short', feet: 'bakya', scent: 'tabako', sex: 'm', skin: '#a8704a', cloth: '#f0ead8', low: '#2c3a3a', old: 1,
    hi: 'Find it quietly. I have an election in May.', chat: ['Officially, there is no aswang. Unofficially, bolt your door.', 'I signed the curfew myself. Then nobody followed it.'] },
  { id: 'pilar', name: 'Maestra Pilar', job: 'teacher', hair: 'short', feet: 'bakya', scent: 'sampagita', sex: 'f', skin: '#b67c55', cloth: '#7fa88c', low: '#34506a', old: 0,
    hi: 'I do not believe in aswang. I also did not sleep.', chat: ['The children drew the same creature. All of them. Different classrooms.', 'There is a rational explanation. I am waiting for you to find it.'] },
  { id: 'isko', name: 'Isko', job: 'tuba gatherer', hair: 'long', feet: 'yapak', scent: 'luya', sex: 'm', skin: '#8a5534', cloth: '#a33f35', low: '#c0a878', old: 0,
    hi: 'I see everything from up a coconut tree. Almost everything.', chat: ['Only one cup of tuba. Fine, four. But I know what I heard.', 'Something was sitting on top of my tree. My tree!'] },
  { id: 'luz', name: 'Tiya Luz', job: 'cook', hair: 'short', feet: 'tsinelas', scent: 'luya', sex: 'f', skin: '#ad7350', cloth: '#d97b5a', low: '#5b6b45', old: 1,
    hi: 'Eat first. Nobody catches a monster on an empty stomach.', chat: ['Someone sent back my dinuguan and asked for it less cooked.', 'I hung extra bawang. For flavor, I told my husband.'] },
  { id: 'badong', name: 'Badong', job: 'cockfighter', hair: 'long', feet: 'bakya', scent: 'tabako', sex: 'm', skin: '#965f3d', cloth: '#6b4f8a', low: '#3a2f3f', old: 0,
    hi: 'My best rooster crowed at nine in the evening. Bad luck, boss.', chat: ['I bet fifty pesos it is somebody we all like.', 'My rooster has beaten nine birds. Tonight he hid under the bed.'] },
  { id: 'rosa', name: 'Rosa', job: 'flower seller', hair: 'long', feet: 'yapak', scent: 'sampagita', sex: 'f', skin: '#bd835a', cloth: '#d9d3ea', low: '#a8566f', old: 0,
    hi: 'The sampagita closed early tonight. All of it, at once.', chat: ['I sold one garland tonight. The buyer would not touch it.', 'Flowers know before dogs do.'] },
  { id: 'andoy', name: 'Andoy', job: 'carpenter', hair: 'short', feet: 'tsinelas', scent: 'tabako', sex: 'm', skin: '#9c6541', cloth: '#6f8f4e', low: '#4a3a2c', old: 0,
    hi: 'I fixed four roofs this month. Same kind of hole every time.', chat: ['Who asks a carpenter to nail windows shut from the outside?', 'Give me something with bolts. I can fix bolts.'] },
];

// Each sign fits two creatures. Two signs together name exactly one.
const KINDS = {
  manananggal: { name: 'Manananggal', signs: ['roof', 'wings'], counter: 'asin', what: 'splits at the waist and flies' },
  balbal: { name: 'Balbal', signs: ['roof', 'stench'], counter: 'kampana', what: 'steals the dead' },
  sigbin: { name: 'Sigbin', signs: ['stench', 'drained'], counter: 'tapayan', what: 'walks backward and drinks from shadows' },
  wakwak: { name: 'Wakwak', signs: ['drained', 'wings'], counter: 'buntot', what: 'hunts from the night sky' },
};
const SIGNS = {
  roof: { name: 'Clawed roof', find: 'A nipa shed stands here. Its roof is clawed open from above.' },
  wings: { name: 'Wingbeats', find: 'You hear slow, heavy wingbeats. They get softer as they come closer.' },
  stench: { name: 'Grave smell', find: 'A smell of open graves hangs here and will not leave.' },
  drained: { name: 'Drained goat', find: 'A goat lies here without a drop of blood in it, and almost no wound.' },
};
const COUNTERS = {
  asin: { name: 'Asin', what: 'Salt the lower half so it cannot rejoin.' },
  kampana: { name: 'Kampana', what: 'Ring the bell. It cannot bear the noise.' },
  tapayan: { name: 'Break the tapayan', what: 'Smash the clay jar it is kept in.' },
  buntot: { name: 'Buntot pagi', what: 'A stingray-tail whip. It fears the sting.' },
};
const TRACE = {
  hair: { long: 'A long strand of hair is caught on a splinter.', short: 'Short, coarse hairs are caught on a splinter.' },
  feet: { bakya: 'Deep square prints in the mud: wooden bakya.', tsinelas: 'Flat, smooth prints in the mud: tsinelas.', yapak: 'Bare footprints in the mud, toes dug in.' },
  scent: { tabako: 'Fresh tabako ash, still warm.', sampagita: 'Crushed sampagita petals, still sweet.', luya: 'A bitten piece of luya, still wet.' },
};
const EMPTY = [
  'Only a sleeping dog. It opens one eye and closes it.',
  'Candle stubs and spilled wax. Nothing that helps.',
  'A lost slipper, years old. Moss has claimed it.',
  'Just crickets. For once, that is a comfort.',
];

const LEVELS = {
  madali: { name: 'Madali', n: 6, budget: 13, liar: false, min: 1, max: 2, note: '6 neighbors. Contradictions are marked for you.' },
  karaniwan: { name: 'Karaniwan', n: 7, budget: 12, liar: false, min: 2, max: 4, note: '7 neighbors. You find the contradictions.' },
  mahirap: { name: 'Mahirap', n: 8, budget: 13, liar: true, min: 3, max: 6, note: '8 neighbors. One innocent also lies to hide a secret.' },
};

function rng(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  let a = h >>> 0;
  const next = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let i = 0; i < 8; i++) next();
  next.int = n => Math.floor(next() * n);
  next.pick = a => a[next.int(a.length)];
  next.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = next.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return next;
}

// Could suspect a be the aswang, given everyone's words (and optionally one secret-keeper l lying about slot tl)?
function holds(c, a, l, tl) {
  const ids = c.cast, { claim, seen, slot, scene } = c;
  for (let t = 0; t < 3; t++) {
    const honest = ids.filter(v => !(v === a && t === slot) && !(v === l && t === tl));
    for (const v of honest) {
      if (t === slot && claim[v][t] === scene) return false;
      for (const u of ids) {
        if (u === v) continue;
        const saw = seen[v][t].includes(u);
        if (honest.includes(u)) {
          const same = claim[v][t] !== HOME && claim[v][t] === claim[u][t];
          if (saw !== same) return false;
        } else if (u === a && saw) return false;
      }
    }
    if (l && t === tl) {
      const by = honest.filter(v => seen[v][t].includes(l));
      if (by.length) {
        const p = claim[by[0]][t];
        if (by.some(v => claim[v][t] !== p)) return false;
        if (honest.some(v => claim[v][t] === p && !by.includes(v))) return false;
      }
    }
  }
  return true;
}
function possible(c, a) {
  if (holds(c, a)) return true;
  if (c.liarRule) for (const l of c.cast) if (l !== a) for (let t = 0; t < 3; t++) if (holds(c, a, l, t)) return true;
  return false;
}
const byWords = c => c.cast.filter(a => possible(c, a));
const person = id => PEOPLE.find(p => p.id === id);
const byTraces = c => c.cast.filter(id => c.traces.every(k => person(id)[k] === person(c.aswang)[k]));

function generate(seed, level) {
  const L = LEVELS[level], r = rng(seed + '|' + level), P = Object.keys(PLACES);
  for (let go = 0; go < 20000; go++) {
    const cast = r.shuffle(PEOPLE).slice(0, L.n).map(p => p.id);
    const aswang = r.pick(cast), scene = r.pick(P), slot = r.int(3);
    const loc = {}, claim = {}, seen = {};
    for (const v of cast) loc[v] = [0, 1, 2].map(t => {
      if (t === slot && v === aswang) return scene;
      if (r() < .24) return HOME;
      return r.pick(t === slot ? P.filter(p => p !== scene) : P);
    });
    for (const v of cast) {
      claim[v] = loc[v].slice();
      seen[v] = [0, 1, 2].map(t => loc[v][t] === HOME ? [] : cast.filter(u => u !== v && loc[u][t] === loc[v][t]));
    }
    claim[aswang][slot] = r() < .3 ? HOME : r.pick(P.filter(p => p !== scene));
    seen[aswang][slot] = [];
    let liar = null;
    if (L.liar) {
      const able = cast.filter(v => v !== aswang && seen[v][slot].length);
      if (!able.length) continue;
      liar = r.pick(able);
      claim[liar][slot] = r() < .5 ? HOME : r.pick(P.filter(p => p !== scene && p !== loc[liar][slot]));
      seen[liar][slot] = [];
    }
    const traces = r.shuffle(Object.keys(TRAITS)).slice(0, 2);
    const c = { seed, level, cast, aswang, scene, slot, loc, claim, seen, liar, liarRule: L.liar, traces };
    const words = byWords(c), tr = byTraces(c);
    if (words.length < L.min || words.length > L.max) continue;
    if (level !== 'madali' && tr.length < 2) continue;
    if (words.filter(v => tr.includes(v)).length !== 1) continue;

    c.kind = r.pick(Object.keys(KINDS));
    const signs = r.shuffle(KINDS[c.kind].signs), rest = r.shuffle(P.filter(p => p !== scene)), dull = r.shuffle(EMPTY);
    const trace = k => ({ type: 'trace', key: k, value: person(aswang)[k], text: TRACE[k][person(aswang)[k]] });
    const sign = s => ({ type: 'sign', key: s, text: SIGNS[s].find });
    c.finds = { [scene]: [sign(signs[0]), trace(traces[0])], [rest[0]]: [trace(traces[1])], [rest[1]]: [sign(signs[1])] };
    rest.slice(2).forEach((p, i) => { c.finds[p] = [{ type: 'none', text: dull[i] }]; });
    // Two honest neighbors point to the places worth searching.
    c.hint = {};
    r.shuffle(cast.filter(v => v !== aswang && v !== liar)).slice(0, 2).forEach((v, i) => {
      c.hint[v] = { place: rest[i], text: i ? `Before the scream, something moved ${PLACES[rest[i]].at}. I did not go near.` : `I saw someone hurrying ${PLACES[rest[i]].at}. They dropped something.` };
    });
    c.chat = {}; cast.forEach(v => { c.chat[v] = r.pick(person(v).chat); });
    return c;
  }
  throw new Error('No case found for ' + seed);
}

const api = { SLOTS, PLACES, HOME, TRAITS, PEOPLE, KINDS, SIGNS, COUNTERS, LEVELS, generate, byWords, byTraces, holds, person };
if (typeof module !== 'undefined') module.exports = api; else root.Baryo = api;
})(typeof window !== 'undefined' ? window : globalThis);
