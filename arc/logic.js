// Tournament Arc: fighters, captain, gear, arenas, shop and the fight engine. No page code, no dice in a fight.
// Author: Karl Bien Madrid
(function (root) {
'use strict';
const ELEMENTS = {
  fire: { name: 'Fire', color: '#e8321f', at: [2, 4], text: ['Fire fighters burn what they hit for 6% of its health', 'The whole team burns for 12%'], school: 'Ember' },
  bolt: { name: 'Lightning', color: '#f0b400', at: [2, 4], text: ['Lightning fighters attack 30% faster', 'The whole team attacks 45% faster'], school: 'Thunder' },
  tide: { name: 'Water', color: '#1478d4', at: [2, 4], text: ['The team heals 2% every second', 'The team heals 4% every second'], school: 'Tidal' },
  wind: { name: 'Wind', color: '#0f9a68', at: [2, 4], text: ['Wind fighters dodge the first 2 hits', 'The whole team dodges the first 3 hits'], school: 'Gale' },
  dark: { name: 'Shadow', color: '#6b3cc4', at: [2, 4], text: ['Shadow fighters heal for 25% of their damage', 'The whole team heals for 35%'], school: 'Midnight' },
  iron: { name: 'Steel', color: '#c2571a', at: [2, 4], text: ['Steel fighters take 18% less damage', 'The whole team takes 25% less'], school: 'Iron' },
};
const TROPES = {
  hero: { name: 'Hero', at: [2, 3], text: ['When a teammate falls, heroes heal 20% and gain 35% attack', 'They heal 35% and gain 60% attack'], school: 'Academy' },
  rival: { name: 'Rival', at: [2, 3], text: ['Rivals deal 30% more to anyone stronger than them', 'Rivals deal 50% more to everyone'], school: 'League' },
  mentor: { name: 'Mentor', at: [2, 3], text: ['The team starts with 30 energy', 'The team starts with 60 energy'], school: 'Temple' },
  guard: { name: 'Guardian', at: [2, 3], text: ['The first two in line start with a 25% shield', 'The whole team starts with a 30% shield'], school: 'Bastion' },
  trick: { name: 'Trickster', at: [2, 3], text: ['Enemies gain energy 20% slower', 'Enemies gain energy 40% slower'], school: 'Circus' },
  beast: { name: 'Beast', at: [2, 3], text: ['Beasts speed up as they lose health, up to 60%', 'Up to 120%, and beasts bite for double under half health'], school: 'Den' },
};
// Special moves. The captain can learn any of these.
const MOVES = {
  punch: { kind: 'hit', x: 4.2, text: 'One huge hit on the front enemy' }, snipe: { kind: 'hit', aim: 'back', x: 4, text: 'Strikes the enemy at the back' }, finish: { kind: 'hit', aim: 'weak', x: 4.5, text: 'Cuts down the enemy with the least health' },
  cleave: { kind: 'multi', n: 2, x: 2.7, text: 'Cuts the first two enemies' }, storm: { kind: 'all', x: 1.7, text: 'Hits every enemy' }, stun: { kind: 'stun', aim: 'strong', x: 2, sec: 2.2, text: 'Stuns the strongest enemy' },
  heal: { kind: 'heal', x: .2, text: 'Heals the whole team for 20%' }, wall: { kind: 'shield', who: 'all', x: .13, text: 'Shields the whole team' }, charge: { kind: 'energy', x: 30, text: 'Gives every teammate 30 energy' }, drink: { kind: 'hit', x: 3.8, leech: .5, text: 'A heavy hit that heals the user' },
};
const M = (key, name, o = {}) => ({ name, key, ...MOVES[key], ...o });
const L = s => { const [h, e, o, w, a, b, k, t, c] = s.split(' ').map(Number); return { h, e, o, w, a, b, k, t, c }; };
const F = (id, name, el, tr, cost, hp, atk, spd, aim, move, say, look) => ({ id, name, el, tr, cost, hp, atk, spd, aim, move, say, look: L(look) });
const FIGHTERS = [
  F('ren', 'Ren', 'fire', 'hero', 2, 580, 48, .8, 'front', M('punch', 'Fist of the Sun'), 'I promised I would win!', '1 0 0 4 7 0 1 2 2'),
  F('kaien', 'Kaien', 'fire', 'rival', 3, 590, 63, .9, 'front', M('cleave', 'Twin Ember Slash'), 'Do not fall before I defeat you.', '2 1 1 1 14 0 1 0 1'),
  F('ember', 'Granny Ember', 'fire', 'mentor', 4, 640, 62, .7, 'back', M('storm', 'Ring of Embers', { text: 'Burns every enemy' }), 'In my day, we trained inside the volcano.', '7 2 2 2 0 0 0 1 0'),
  F('magnus', 'Magnus', 'fire', 'guard', 3, 1040, 45, .6, 'front', M('wall', 'Magma Wall', { who: 'self', x: .34, text: 'Takes on a large shield' }), 'Hit me again. I was not ready.', '8 3 3 3 1 0 2 0 0'),
  F('pip', 'Pip Firecracker', 'fire', 'trick', 2, 500, 46, 1.05, 'back', M('stun', 'Lit Fuse', { aim: 'front', text: 'Blows up in the front enemy\'s face and stuns' }), 'Three. Two. Oops.', '12 5 5 8 4 0 0 2 1'),
  F('cinder', 'Cinder', 'fire', 'beast', 3, 720, 56, .95, 'front', M('drink', 'Burning Maw'), 'You smell like dinner.', '8 6 7 4 0 4 1 2 1'),
  F('volta', 'Volta', 'bolt', 'hero', 3, 520, 49, 1.1, 'back', M('snipe', 'Thousand-Step Dash'), 'Too slow! Try again!', '5 0 4 0 4 0 0 2 0'),
  F('raiga', 'Raiga', 'bolt', 'rival', 4, 600, 76, .85, 'front', M('finish', 'Zero-Second Draw'), 'It is already over.', '4 1 1 1 6 0 1 0 0'),
  F('fizz', 'Fizz', 'bolt', 'trick', 2, 490, 44, 1.05, 'back', M('stun', 'Static Prank'), 'Shake my hand? Come on, shake it.', '6 5 5 11 13 0 0 2 1'),
  F('thunder', 'Master Thunder', 'bolt', 'mentor', 3, 660, 56, .8, 'back', M('charge', 'Overcharge'), 'You were never training. You were ready.', '0 2 2 0 11 5 1 1 0'),
  F('dynamo', 'Dynamo', 'bolt', 'guard', 2, 940, 40, .65, 'front', M('stun', 'Shock Plate', { aim: 'front', x: 1.5, sec: 1.8, text: 'Stuns the front enemy' }), 'Do not touch the armor. Really.', '0 3 3 12 12 0 2 0 0'),
  F('jolt', 'Jolt', 'bolt', 'beast', 4, 690, 60, 1.15, 'weak', M('storm', 'Howling Voltage', { x: 1.75 }), 'Run. I like it when they run.', '12 6 7 8 9 4 1 2 1'),
  F('marina', 'Marina', 'tide', 'hero', 3, 680, 54, .8, 'front', M('storm', 'Rising Tide'), 'The sea never gives up. Neither do I.', '3 0 8 7 8 0 0 2 2'),
  F('selene', 'Selene', 'tide', 'mentor', 4, 740, 62, .85, 'back', M('heal', 'Moon Pool', { x: .23, text: 'Heals the whole team for 23%' }), 'Breathe. You still have one more in you.', '3 2 2 2 5 0 0 1 0'),
  F('reef', 'Reef', 'tide', 'guard', 2, 930, 39, .6, 'front', M('wall', 'Reef Shell', { x: .12 }), 'Stay behind me. Snacks are in the bag.', '9 3 7 12 0 0 2 0 0'),
  F('drizzle', 'Drizzle', 'tide', 'trick', 3, 560, 52, .9, 'back', M('punch', 'Rain Mirror', { kind: 'drain', x: 45, text: 'Takes 45 energy from every enemy' }), 'Which one is me? Guess wrong.', '6 4 1 10 0 0 0 2 0'),
  F('saber', 'Saber Lin', 'tide', 'rival', 3, 600, 60, .95, 'front', M('cleave', 'Waterline Cut'), 'I counted your mistakes. There were nine.', '4 1 2 1 0 1 0 1 1'),
  F('maw', 'Old Maw', 'tide', 'beast', 4, 1020, 58, .65, 'front', M('drink', 'Deep Bite', { x: 4 }), 'Something large lives down here.', '10 6 7 3 11 0 2 0 0'),
  F('gale', 'Gale', 'wind', 'hero', 4, 680, 61, 1, 'front', M('cleave', 'Hundred-Gale Combo', { n: 5, x: 1.7, text: 'Kicks up to five enemies' }), 'Everyone lent me their strength!', '1 0 0 0 0 1 1 2 2'),
  F('hayate', 'Hayate', 'wind', 'rival', 2, 490, 54, .95, 'back', M('snipe', 'Crescent Cut', { x: 3.8 }), 'We are not friends. Stand up.', '2 1 5 8 3 1 0 0 1'),
  F('boulder', 'Boulder', 'wind', 'guard', 3, 1050, 44, .55, 'front', M('wall', 'Eye of the Storm', { who: 'front', x: .3, text: 'Shields the first two in line' }), 'The mountain does not chase the wind.', '0 3 0 4 11 0 2 0 2'),
  F('finch', 'Finch', 'wind', 'trick', 2, 520, 48, 1.1, 'back', M('punch', 'Feather Swap', { kind: 'dodge', x: 1, text: 'Every teammate dodges one more hit' }), 'Missed me! Missed me again!', '5 5 8 6 0 3 0 2 0'),
  F('willow', 'Willow', 'wind', 'mentor', 3, 610, 50, .85, 'back', M('punch', 'Second Breath', { kind: 'haste', x: .2, text: 'The whole team attacks 20% faster' }), 'Slow down. Good. Now do not.', '11 2 2 6 2 0 0 1 0'),
  F('talon', 'Talon', 'wind', 'beast', 3, 620, 58, 1.05, 'back', M('finish', 'Sky Drop', { x: 4.2 }), 'I saw you from very far away.', '9 6 7 4 0 3 1 2 1'),
  F('dusk', 'Dusk', 'dark', 'rival', 3, 640, 68, .85, 'front', M('drink', 'Nightfall Edge'), 'I left the light behind for this.', '3 4 1 5 0 2 1 0 1'),
  F('grim', 'Prof. Grim', 'dark', 'mentor', 3, 580, 50, .8, 'back', M('punch', 'Cursed Lesson', { kind: 'weaken', x: .22, text: 'Every enemy loses 22% attack' }), 'Lesson one. You have already lost.', '2 1 6 9 10 0 1 1 1'),
  F('jaw', 'Ironjaw', 'dark', 'guard', 4, 1220, 56, .6, 'front', M('punch', 'Iron Hunger', { kind: 'feast', x: 2.2, heal: .3, text: 'Hits the front enemy and heals 30%' }), 'I do not break. I wait.', '8 6 3 4 1 2 2 0 1'),
  F('boo', 'Boo', 'dark', 'trick', 2, 500, 48, .95, 'back', M('stun', 'Peekaboo', { aim: 'charged', text: 'Stuns the enemy closest to a special' }), 'Do not look behind you.', '6 7 8 11 13 5 0 0 0'),
  F('nova', 'Nova', 'dark', 'hero', 4, 640, 70, .9, 'front', M('finish', 'Last Star', { x: 4.7 }), 'It is darkest right before me.', '1 0 1 7 5 2 1 1 1'),
  F('fang', 'Fang', 'dark', 'beast', 2, 560, 50, 1, 'front', M('drink', 'Red Moon', { x: 3.4 }), 'The moon is up. Sorry in advance.', '2 6 5 0 9 4 1 0 0'),
  F('rivet', 'Rivet', 'iron', 'hero', 2, 620, 46, .8, 'front', M('punch', 'Wrench Justice'), 'I can fix this. I can fix you.', '6 0 4 3 4 0 1 2 0'),
  F('viktor', 'Viktor', 'iron', 'rival', 4, 720, 70, .8, 'front', M('cleave', 'Perfect Form', { n: 3, x: 2.3, text: 'Cuts the first three enemies' }), 'Adequate. For a warm-up.', '2 1 6 1 10 2 1 1 1'),
  F('anvil', 'Mother Anvil', 'iron', 'mentor', 3, 760, 50, .7, 'back', M('punch', 'Temper', { kind: 'power', x: .22, text: 'The whole team gains 22% attack' }), 'You are not done. You are heated.', '7 2 7 3 7 0 2 0 2'),
  F('bastion', 'Bastion', 'iron', 'guard', 3, 1120, 42, .55, 'front', M('wall', 'No Further', { x: .15 }), 'This is the line.', '0 6 3 12 12 2 2 0 0'),
  F('tick', 'Tick', 'iron', 'trick', 3, 560, 54, .95, 'back', M('stun', 'Stop the Clock', { aim: 'charged', sec: 2.6 }), 'You are late. I made sure of it.', '10 7 6 11 8 0 0 0 0'),
  F('scrap', 'Scrap', 'iron', 'beast', 2, 700, 46, .9, 'front', M('punch', 'Junkyard Lunge', { x: 3.9 }), 'Mine. That too. Mine.', '9 5 5 4 14 4 2 2 1'),
];
const byId = Object.fromEntries(FIGHTERS.map(f => [f.id, f]));

/* The captain is built by the player: free, always on the team, and grows on their own. */
const STYLES = { brawler: { name: 'Brawler', hp: 760, atk: 52, spd: .85, aim: 'front', text: 'Balanced and hard to stop' }, blade: { name: 'Blade', hp: 560, atk: 66, spd: .95, aim: 'front', text: 'Hits hard, falls fast' }, tank: { name: 'Wall', hp: 1060, atk: 40, spd: .6, aim: 'front', text: 'Soaks up damage' }, shadow: { name: 'Sniper', hp: 520, atk: 50, spd: 1.1, aim: 'back', text: 'Quick, and aims at the back line' } };
const CAPTAIN = { name: 'Captain', el: 'fire', tr: 'hero', style: 'brawler', key: 'punch', move: 'Final Page', say: 'This is my story.', look: { h: 1, e: 0, o: 1, w: 1, a: 7, b: 1, k: 1, t: 0, c: 0 } };
function setCaptain(c) { const s = STYLES[c.style] || STYLES.brawler; byId.cap = { id: 'cap', cap: true, name: c.name || 'Captain', el: c.el, tr: c.tr, cost: 3, hp: s.hp, atk: s.atk, spd: s.spd, aim: s.aim, move: { ...M(c.key, c.move || 'Final Page') }, say: c.say || CAPTAIN.say, look: c.look };
  byId.dark = { ...byId.cap, id: 'dark', name: 'Dark ' + byId.cap.name, el: 'dark', tr: 'rival', cost: 4, hp: s.hp * 1.15, atk: s.atk * 1.1, say: 'I am what you would be if you quit.', look: { ...c.look, t: c.look.t === 1 ? 0 : 1, c: 1, e: 6 } }; }
setCaptain(CAPTAIN);
const capForm = round => round >= 7 ? 3 : round >= 4 ? 2 : 1;

const GEAR = [
  ['belt', 'Heavy belt', '+30% health'], ['wraps', 'Red wraps', '+25% attack'], ['shoes', 'Light shoes', 'Attacks 25% faster'], ['pill', 'Mystery pill', 'Starts with 50 energy'],
  ['fangs', 'Fake fangs', 'Heals for 20% of damage dealt'], ['cloak', 'Paper cloak', 'Dodges the first 3 hits'], ['oil', 'Lamp oil', 'Every hit burns'], ['plate', 'Tin plate', 'Starts with a 35% shield'],
  ['thorns', 'Rude shirt', 'Returns 25% of damage taken'], ['phoenix', 'Second script', 'Gets up once with 40% health'], ['scope', 'Bent scope', 'Always aims at the weakest enemy'], ['bomb', 'Loud finish', 'Special moves do 35% more'],
  ['split', 'Echo gloves', 'Normal hits also strike the next enemy for 50%'], ['axe', 'Closing line', 'Double damage to enemies under 25% health'], ['radio', 'Pocket radio', 'Gains energy 35% faster'], ['whistle', 'Coach whistle', 'When this fighter uses a special, teammates gain 12 energy'],
  ...Object.entries(ELEMENTS).map(([k, e]) => ['el-' + k, e.name + ' badge', `Also counts as ${e.name}`]), ...Object.entries(TROPES).map(([k, e]) => ['tr-' + k, e.name + ' badge', `Also counts as ${e.name}`]),
].map(([id, name, text]) => ({ id, name, text })), gearById = Object.fromEntries(GEAR.map(g => [g.id, g]));

const ARENAS = [
  { id: 'gym', name: 'School gym', text: 'No tricks. The better team wins.' }, { id: 'rain', name: 'Rooftop in the rain', text: 'Everyone gains energy 40% faster.' }, { id: 'glass', name: 'Glass bridge', text: 'Everyone has 30% less health.' },
  { id: 'crowd', name: 'Sold-out stadium', text: 'Special moves do 40% more.' }, { id: 'fog', name: 'Foggy shrine', text: 'Nobody can aim at the back. All attacks hit the front.' }, { id: 'neon', name: 'Neon crossing', text: 'Everyone attacks 30% faster.' }, { id: 'ruin', name: 'Broken temple', text: 'Healing works at half strength.' },
];
// Two chained specials of different elements set off a team attack, once each per fight. Order does not matter.
const COMBOS = {
  'fire+bolt': ['Flashpoint', 'Hits every enemy'], 'fire+tide': ['Steam Burst', 'Every enemy loses 15% attack'], 'fire+wind': ['Wildfire', 'Every enemy burns hard'], 'fire+dark': ['Black Flame', 'A huge hit on the weakest enemy'], 'fire+iron': ['Forge Heart', 'The team gains 15% attack'],
  'bolt+tide': ['Live Water', 'Stuns every enemy for a second'], 'bolt+wind': ['Thunderhead', 'The team attacks 15% faster'], 'bolt+dark': ['Blackout', 'Every enemy loses 40 energy'], 'bolt+iron': ['Railgun', 'A huge hit on the enemy at the back'],
  'tide+wind': ['Monsoon', 'Heals the team for 12%'], 'tide+dark': ['Undertow', 'Drags down the front enemy and heals the team'], 'tide+iron': ['Harbor Wall', 'Shields the team'], 'wind+dark': ['Vanish', 'Every teammate dodges one more hit'], 'wind+iron': ['Blade Storm', 'Cuts the first three enemies'], 'dark+iron': ['Last Rites', 'Any enemy under 20% health falls'],
};
const comboOf = (a, b) => COMBOS[a + '+' + b] ? a + '+' + b : COMBOS[b + '+' + a] ? b + '+' + a : null;
// The captain learns one after winning rounds 2, 4 and 6.
const TECHS = {
  opener: ['First Page', 'The captain starts with a special ready'], stand: ['Never Stay Down', 'The captain gets up once with 50% health'], speech: ['Big Speech', 'The captain\'s special also heals the team for 8%'], bond: ['Two As One', 'Combos are 60% stronger'], limit: ['No Limits', 'The captain can overcharge a special twice as far'], rage: ['Red Mist', 'Under half health, the captain hits 60% harder'],
  cover: ['Behind Me', 'The team takes 12% less damage while the captain stands'], breath: ['Deep Breath', 'The captain gains energy 40% faster'], faces: ['Many Faces', 'The captain counts for every role on the team'], beat: ['Long Beat', 'You get one more second to continue a chain'], encore: ['Encore', 'Each combo can happen twice per fight'], fame: ['Crowd Favorite', '2 more budget after every win'],
};
const PRIZES = { gold: ['6 more budget', r => { r.gold += 6; }], life: ['1 life back', r => { r.lives = Math.min(LIVES, r.lives + 1); }], gear: ['An extra piece of gear', (r, g) => { r.bag.push(g.pick(GEAR.slice(0, 16)).id); }] };
const canHard = round => round > 1 && round < WINS, prize = run => { const g = rng(run.seed * 7 + run.round * 53), k = Object.keys(PRIZES).filter(x => x !== 'life' || run.lives < LIVES); return g.pick(k); };
const FORM = [0, 1, 1.75, 2.9], WINS = 8, LIVES = 3, ROLL = 1, SHOP = 5, BENCH = 3;
const teamSize = round => Math.min(5, 3 + Math.floor((round - 1) / 2)), income = round => round === 1 ? 6 : 7 + Math.floor(round / 2);
const sellFor = u => u.id === 'cap' ? 0 : Math.max(1, byId[u.id].cost * [0, 1, 2, 4][u.form] - 1);
function rng(n) { let a = n >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.pick = x => x[Math.floor(f() * x.length)]; return f; }

function bonuses(team, tech = []) {
  const seen = {}, out = {}; team.filter(Boolean).forEach(u => { const f = byId[u.id], s = new Set([f.el, f.tr]); if (u.gear && u.gear[2] === '-') s.add(u.gear.slice(3)); s.forEach(k => (seen[k] ||= new Set()).add(u.id)); });
  if (tech.includes('faces') && team.some(u => u && u.id === 'cap')) for (const k in seen) if (TROPES[k]) seen[k].add('cap');
  for (const k in seen) { const g = ELEMENTS[k] || TROPES[k], n = seen[k].size; out[k] = { n, lv: n >= g.at[1] ? 2 : n >= g.at[0] ? 1 : 0 }; } return out;
}
const order = { guard: 0, beast: 1, hero: 2, rival: 3, trick: 4, mentor: 5 };
const POWER = [.82, .98, 1.16, 1.38, 1.36, 1.38, 1.52, 1.62];
function opponent(seed, round, rank = 0, hard = false) {
  const r = rng(seed * 31 + round * 977 + (hard ? 40009 : 0)), el = r.pick(Object.keys(ELEMENTS)), tr = r.pick(Object.keys(TROPES)), size = teamSize(round), strong = [0, 0, 0, 0, 1, 2, 2, 3][round - 1], last = round === WINS, max = round < 3 ? 3 : 4;
  const pool = FIGHTERS.filter(f => f.cost <= max), score = f => (f.el === el ? 1.1 : 0) + (f.tr === tr ? 1 : 0) + r() * .9, pick = pool.map(f => [score(f), f]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const team = pick.slice(0, last ? size - 1 : size); if (!team.some(f => f.tr === 'guard')) team[team.length - 1] = r.pick(pool.filter(f => f.tr === 'guard' && !team.includes(f)));
  if (last) team.push(byId.dark); team.sort((a, b) => order[a.tr] - order[b.tr]); const gear = [0, 0, 1, 1, 2, 2, 3, 4][round - 1], g = GEAR.slice(0, 16);
  return { name: last ? byId.dark.name + '\'s Team' : `${ELEMENTS[el].school} ${TROPES[tr].school}`, power: POWER[round - 1] * (1 + rank * .06) * (hard ? 1.14 : 1), hard, arena: round === 1 ? ARENAS[0] : r.pick(ARENAS), team: team.map((f, i) => ({ id: f.id, form: f.id === 'dark' ? 2 : i < strong ? 2 : 1, gear: i < gear ? r.pick(g).id : null })) };
}
function shop(r, round) { const w = { 2: Math.max(4, 11 - round), 3: 6, 4: Math.min(6, round) }, bag = FIGHTERS.flatMap(f => Array(w[f.cost]).fill(f.id)); return Array.from({ length: SHOP }, () => r.pick(bag)); }

/* ---- One fight. step(dt) moves time; cast(n) fires a special. opts.auto: the player's side fires by itself.
   A special is ready at 100 energy. Holding it overcharges it, up to 150. Specials fired close together chain. ---- */
const CHAIN = 1.6, OVER = 150;
function Fight(mine, theirs, power = 1, arena = 'gym', opts = {}) {
  const U = [], tech = opts.tech || [], T = k => tech.includes(k), B = [bonuses(mine, tech), bonuses(theirs)], used = {}, LINK = CHAIN + (T('beat') ? 1 : 0), top = u => u.id === 'cap' && !u.side && T('limit') ? 200 : OVER, lv = (s, k) => B[s][k] ? B[s][k].lv : 0, A = this; let log = [], t = 0, sec = 0; const D = .05, chain = [{ n: 0, t: -9 }, { n: 0, t: -9 }];
  A.auto = !!opts.auto; A.units = U; A.best = 0; A.combos = [];
  [[mine, 1], [theirs, power]].forEach(([team, pw], side) => team.filter(Boolean).forEach((u, i) => {
    const f = byId[u.id], m = FORM[u.form] * pw, G = u.gear, k = lv(side, 'bolt'), h = lv(side, 'wind'), g = lv(side, 'guard'), cp = u.id === 'cap' && !side, mem = x => f.el === x || f.tr === x || cp && T('faces') && !!TROPES[x] || G && G.slice(3) === x;
    const hp = Math.round(f.hp * m * (G === 'belt' ? 1.3 : 1) * (arena === 'glass' ? .7 : 1));
    U.push({ n: U.length, side, i, f, id: u.id, form: u.form, gear: G, mem, max: hp, hp, atk: f.atk * m * (G === 'wraps' ? 1.25 : 1), spd: f.spd * (k === 2 ? 1.45 : k && mem('bolt') ? 1.3 : 1) * (G === 'shoes' ? 1.25 : 1) * (arena === 'neon' ? 1.3 : 1), cd: .5 + i * .13 + side * .05, en: Math.min(100, (cp && T('opener') ? 100 : 0) + [0, 30, 60][lv(side, 'mentor')] + (G === 'pill' ? 50 : 0)), sh: (g === 2 ? hp * .3 : g && i < 2 ? hp * .25 : 0) + (G === 'plate' ? hp * .35 : 0), dodge: (h === 2 ? 3 : h && mem('wind') ? 2 : 0) + (G === 'cloak' ? 3 : 0), stun: 0, burn: [], pow: 1, haste: 1, up: G === 'phoenix' ? .4 : 0, up2: cp && T('stand') ? .5 : 0, dmg: 0 });
  }));
  const live = s => U.filter(u => u.side === s && u.hp > 0), put = (...a) => log.push([+t.toFixed(2), ...a]), over = () => !live(0).length || !live(1).length;
  const gain = (u, n) => { if (u.hp > 0) u.en = Math.min(top(u), u.en + n * (u.id === 'cap' && !u.side && T('breath') ? 1.4 : 1) * [1, .8, .6][lv(1 - u.side, 'trick')] * (u.gear === 'radio' ? 1.35 : 1) * (arena === 'rain' ? 1.4 : 1) * (u.en >= 100 ? .8 : 1)); };
  const might = u => u.atk * u.pow * (u.id === 'cap' && !u.side && T('rage') && u.hp < u.max / 2 ? 1.6 : 1) * (1 + Math.max(0, t - 30) / 15), heal = (u, n) => { if (u.hp > 0) u.hp = Math.min(u.max, u.hp + n * (arena === 'ruin' ? .5 : 1)); };
  function fall(u) {
    if (u.up || u.up2) { const back = u.up || u.up2; if (u.up) u.up = 0; else u.up2 = 0; u.hp = u.max * back; u.burn = []; put('rise', u.n); return; }
    u.hp = 0; put('fall', u.n); const b = lv(u.side, 'hero'); if (b) { const up = live(u.side).filter(x => x.mem('hero')); up.forEach(x => { heal(x, x.max * [0, .2, .35][b]); x.pow *= 1 + [0, .35, .6][b]; }); if (up.length) put('bond', up.map(x => x.n)); }
  }
  function hurt(a, u, n, kind) {
    if (!u || u.hp <= 0) return;
    if (a && kind !== 'burn' && kind !== 'thorn' && u.dodge > 0) { u.dodge--; put('dodge', u.n); return; }
    if (a) { const k = a.mem('rival') ? lv(a.side, 'rival') : 0; if (k === 2) n *= 1.5; else if (k && (u.atk * u.pow > a.atk * a.pow || u.hp > a.hp)) n *= 1.3; if (a.gear === 'axe' && u.hp < u.max * .25) n *= 2; if (a.mem('beast') && lv(a.side, 'beast') === 2 && a.hp < a.max / 2 && kind === 'hit') n *= 2; }
    const ir = lv(u.side, 'iron'); if (ir === 2) n *= .75; else if (ir && u.mem('iron')) n *= .82;
    if (!u.side && T('cover') && U.some(q => q.id === 'cap' && !q.side && q.hp > 0)) n *= .88;
    const s = Math.min(u.sh, n); u.sh -= s; u.hp -= n - s; put('hit', a ? a.n : -1, u.n, Math.round(n), kind);
    if (a) { a.dmg += n; const l = lv(a.side, 'dark'), le = (l === 2 ? .35 : l && a.mem('dark') ? .25 : 0) + (a.gear === 'fangs' ? .2 : 0); if (le) heal(a, n * le);
      if (kind !== 'thorn') { const b = lv(a.side, 'fire'), pct = b === 2 ? .12 : b && a.mem('fire') ? .06 : a.gear === 'oil' ? .06 : 0; if (pct && u.burn.length < 3) u.burn.push({ left: 3, n: Math.min(u.max * pct, a.atk * 50 * pct) / 3 }); gain(u, 6); if (u.gear === 'thorns' && a.hp > 0) hurt(u, a, n * .25, 'thorn'); } }
    if (u.hp <= 0) fall(u);
  }
  const aim = (u, how) => { const e = live(1 - u.side); if (!e.length) return null; if (arena === 'fog') return e[0]; if (u.gear === 'scope' && how !== 'all') how = 'weak'; return how === 'back' ? e[e.length - 1] : how === 'weak' ? e.reduce((a, b) => b.hp < a.hp ? b : a) : how === 'strong' ? e.reduce((a, b) => b.atk * b.pow > a.atk * a.pow ? b : a) : how === 'charged' ? e.reduce((a, b) => b.en > a.en ? b : a) : e[0]; };
  function combo(u, v, x) {
    const key = u && comboOf(u.f.el, v.f.el); if (!key || (used[key] || 0) >= (T('encore') ? 2 : 1)) return; const foes = live(1), pals = live(0); if (!foes.length) return;
    used[key] = (used[key] || 0) + 1; A.combos.push(key); const z = T('bond') ? 1.6 : 1, p = (might(u) + might(v)) / 2 * z; put('combo', v.n, u.n, COMBOS[key][0], key); const buff = (l, w, fn) => l.forEach(q => { fn(q); put('buff', q.n, w); }), hit = (e, k) => hurt(v, e, p * k, 'big'), weak = () => foes.reduce((a, b) => b.hp < a.hp ? b : a);
    if (key === 'fire+bolt') foes.forEach(e => hit(e, 1.1)); if (key === 'fire+tide') buff(foes, 'Weaker', q => { q.pow = Math.max(.4, q.pow - .15 * z); }); if (key === 'fire+wind') buff(foes, 'Burning', q => { q.burn.push({ left: 4, n: p * .45 }); }); if (key === 'fire+dark') hit(weak(), 3.2); if (key === 'fire+iron') buff(pals, 'Stronger', q => { q.pow = Math.min(3, q.pow + .15 * z); });
    if (key === 'bolt+tide') foes.forEach(q => { q.stun = Math.max(q.stun, 1 * z); put('stun', q.n, q.stun); }); if (key === 'bolt+wind') buff(pals, 'Faster', q => { q.haste = Math.min(2, q.haste + .15 * z); }); if (key === 'bolt+dark') buff(foes, 'Drained', q => { q.en = Math.max(0, q.en - 40 * z); }); if (key === 'bolt+iron') hit(foes[foes.length - 1], 3);
    if (key === 'tide+wind') buff(pals, 'Heal', q => heal(q, q.max * .12 * z)); if (key === 'tide+dark') { hit(foes[0], 2.2); buff(pals, 'Heal', q => heal(q, q.max * .05 * z)); } if (key === 'tide+iron') buff(pals, 'Shield', q => { q.sh += q.max * .14 * z; }); if (key === 'wind+dark') buff(pals, 'Dodge up', q => { q.dodge += z > 1 ? 2 : 1; }); if (key === 'wind+iron') foes.slice(0, 3).forEach(e => hit(e, 1.5));
    if (key === 'dark+iron') foes.forEach(e => { if (e.hp < e.max * .2 * z) hurt(v, e, e.hp + e.sh + e.max, 'big'); else hit(e, .5); });
  }
  function special(u) {
    const c = chain[u.side], m = u.f.move, foes = live(1 - u.side), pals = live(u.side); c.n = !u.side && !A.auto && t - c.t <= LINK ? c.n + 1 : 1; c.t = t; const before = c.n > 1 ? c.who : null; c.who = u; if (!u.side) A.best = Math.max(A.best, c.n);
    const x = Math.min(top(u) / 100, u.en / 100) * (1 + .5 * (c.n - 1)) * (u.gear === 'bomb' ? 1.35 : 1) * (arena === 'crowd' ? 1.4 : 1), p = might(u) * x, soft = 1 + (x - 1) * .6; u.en = 0; put('move', u.n, m.name, c.n, x);
    if (m.kind === 'hit') { hurt(u, aim(u, m.aim), p * m.x, 'big'); if (m.leech) heal(u, p * m.x * m.leech); }
    if (m.kind === 'multi') foes.slice(0, m.n).forEach(e => hurt(u, e, p * m.x, 'big')); if (m.kind === 'all') foes.forEach(e => hurt(u, e, p * m.x, 'big'));
    if (m.kind === 'feast') { hurt(u, aim(u), p * m.x, 'big'); heal(u, u.max * m.heal * soft); }
    if (m.kind === 'stun') { const e = aim(u, m.aim); hurt(u, e, p * m.x, 'big'); if (e && e.hp > 0) { e.stun = m.sec * soft; put('stun', e.n, e.stun); } }
    if (m.kind === 'shield') pals.filter((q, i) => m.who === 'all' || m.who === 'self' && q === u || m.who === 'front' && i < 2).forEach(q => { q.sh += u.max * m.x * soft; put('buff', q.n, 'Shield'); });
    if (m.kind === 'heal') pals.forEach(q => { heal(q, q.max * m.x * soft); put('buff', q.n, 'Heal'); });
    if (m.kind === 'energy') pals.forEach(q => { if (q !== u) { gain(q, m.x * soft); put('buff', q.n, 'Energy'); } });
    if (m.kind === 'drain') foes.forEach(q => { q.en = Math.max(0, q.en - m.x * soft); put('buff', q.n, 'Drained'); });
    if (m.kind === 'dodge') pals.forEach(q => { q.dodge += m.x + (x > 1.7 ? 1 : 0); put('buff', q.n, 'Dodge up'); });
    if (m.kind === 'haste') pals.forEach(q => { q.haste = Math.min(2, q.haste + m.x * soft); put('buff', q.n, 'Faster'); });
    if (m.kind === 'power') pals.forEach(q => { q.pow = Math.min(3, q.pow + m.x * soft); put('buff', q.n, 'Stronger'); });
    if (m.kind === 'weaken') foes.forEach(q => { q.pow = Math.max(.4, q.pow - m.x * soft); put('buff', q.n, 'Weaker'); });
    if (u.gear === 'whistle') pals.forEach(q => { if (q !== u) gain(q, 12); });
    if (u.id === 'cap' && !u.side && T('speech')) pals.forEach(q => heal(q, q.max * .08)); if (before) combo(before, u, x);
  }
  A.ready = n => { const u = U[n]; return u && u.hp > 0 && u.en >= 100 && u.stun <= 0; };
  A.cast = n => { if (!A.ready(n) || over()) return []; log = []; special(U[n]); return log; };
  A.chain = side => ({ n: chain[side].n, left: Math.max(0, LINK - (t - chain[side].t)), who: chain[side].who });
  A.next = n => { const c = A.chain(0), k = !A.auto && c.n && c.left > 0 && c.who && comboOf(c.who.f.el, U[n].f.el); return k && (used[k] || 0) < (T('encore') ? 2 : 1) ? k : null; };
  A.step = () => { log = []; if (over() || t > 90) return log; t += D; sec += D; A.time = t;
    if (sec >= 1) { sec -= 1; for (const u of U) { const w = lv(u.side, 'tide'); if (w && u.hp > 0) heal(u, u.max * [0, .02, .04][w]); }
      for (const u of U) { if (u.hp <= 0 || !u.burn.length) continue; const n = u.burn.reduce((s, b) => s + b.n, 0); u.burn.forEach(b => b.left--); u.burn = u.burn.filter(b => b.left > 0); hurt(null, u, n, 'burn'); } }
    for (const u of U) { if (u.hp <= 0) continue; if (u.stun > 0) { u.stun -= D; continue; } if (over()) break; if (u.en >= 100 && (u.side || A.auto)) { special(u); u.cd = Math.max(u.cd, .5); continue; }
      const be = u.mem('beast') ? lv(u.side, 'beast') : 0; u.cd -= D * u.haste * (1 + (1 - u.hp / u.max) * [0, .6, 1.2][be]); if (u.cd > 0) continue; u.cd += 1 / u.spd;
      const e = aim(u, u.f.aim); put('swing', u.n, e ? e.n : -1); hurt(u, e, might(u), 'hit'); if (u.gear === 'split' && e) { const a = live(1 - u.side), k = a.find(z => z.i > e.i) || a.find(z => z !== e); if (k) hurt(u, k, might(u) * .5, 'hit'); } gain(u, 14); }
    return log; };
  A.over = () => over() || t > 90; A.win = () => live(0).length > 0 && !live(1).length; A.time = 0;
}
// Plays a whole fight without a screen. policy(fight) may call cast for the player's side.
function simulate(mine, theirs, power, arena, policy, tech) { const f = new Fight(mine, theirs, power, arena, { auto: !policy, tech }); while (!f.over()) { if (policy) policy(f); f.step(); } return { win: f.win(), time: f.time, best: f.best, combos: f.combos }; }

/* ---- owning fighters ---- */
function merge(run) {
  for (let again = true; again;) { again = false; const all = [run.team, run.bench].flatMap(a => a.map((u, i) => u && { a, i, u }).filter(Boolean));
    for (const x of all) { const y = all.find(o => o !== x && o.u.id === x.u.id && o.u.form === x.u.form); if (y && x.u.form < 3) { const g = x.u.gear || y.u.gear; if (x.u.gear && y.u.gear) run.bag.push(y.u.gear); x.a[x.i] = { id: x.u.id, form: x.u.form + 1, gear: g || null }; y.a[y.i] = null; again = true; break; } } }
}
const owned = (run, id, form = 1) => [...run.team, ...run.bench].some(u => u && u.id === id && u.form === form);
function buy(run, k) {
  const id = run.shop[k]; if (!id || run.gold < byId[id].cost) return false; const n = run.team.filter(Boolean).length; let a = run.team, i = n < teamSize(run.round) ? run.team.indexOf(null) : -1; if (i < 0) { a = run.bench; i = run.bench.indexOf(null); }
  if (i < 0) { if (!owned(run, id)) return false; const spot = [run.team, run.bench].find(x => x.some(o => o && o.id === id && o.form === 1)), j = spot.findIndex(o => o && o.id === id && o.form === 1); spot[j] = { ...spot[j], form: 2 }; } else a[i] = { id, form: 1, gear: null };
  run.gold -= byId[id].cost; run.shop[k] = null; merge(run); return true;
}
function sell(run, a, i) { const u = run[a][i]; if (!u || u.id === 'cap') return false; run.gold += sellFor(u); if (u.gear) run.bag.push(u.gear); run[a][i] = null; return true; }
function equip(run, g, a, i) { const u = run[a][i]; if (!u) return false; const [id] = run.bag.splice(g, 1); if (u.gear) run.bag.push(u.gear); u.gear = id; return true; }
const newRun = (seed, rank = 0) => ({ v: 2, seed, rank, round: 1, lives: LIVES, gold: income(1), team: [{ id: 'cap', form: 1, gear: null }, null, null, null, null], bench: Array(BENCH).fill(null), bag: [], offer: null, shop: shop(rng(seed + 1), 1), rolls: 1, fights: 0, lock: false, tech: [], learn: null, hard: false });
function roll(run) { run.rolls++; run.shop = shop(rng(run.seed + run.rolls * 7919), run.round); }
function next(run, win) { run.fights++; run.tech ||= []; if (win && run.hard) PRIZES[prize(run)][1](run, rng(run.seed + run.round * 17)); run.hard = false; if (win && run.tech.includes('fame')) run.gold += 2; if (win && [2, 4, 6].includes(run.round)) { const q = rng(run.seed * 5 + run.round * 71), l = Object.keys(TECHS).filter(k => !run.tech.includes(k)); run.learn = []; while (run.learn.length < 3) run.learn.push(l.splice(Math.floor(q() * l.length), 1)[0]); } if (win) run.round++; else run.lives--; const r = Math.min(run.round, WINS); run.gold += income(r); const c = [...run.team, ...run.bench].find(u => u && u.id === 'cap'); if (c) c.form = capForm(r);
  const g = rng(run.seed * 13 + run.fights * 331), plain = GEAR.slice(0, 16), badge = GEAR.slice(16), o = [g.pick(plain)]; while (o.length < 3) { const x = g.pick(o.length === 2 ? badge : plain); if (!o.includes(x)) o.push(x); } run.offer = o.map(x => x.id); if (!run.lock) roll(run); run.lock = false; }
function learn(run, id) { if (run.learn && run.learn.includes(id)) { run.tech.push(id); run.learn = null; return true; } return false; }
function take(run, id) { if (run.offer && run.offer.includes(id)) { run.bag.push(id); run.offer = null; } }

const api = { COMBOS, comboOf, TECHS, PRIZES, prize, canHard, learn, ELEMENTS, TROPES, FIGHTERS, MOVES, STYLES, CAPTAIN, GEAR, gearById, ARENAS, byId, FORM, WINS, LIVES, ROLL, BENCH, CHAIN, OVER, order, setCaptain, capForm, teamSize, income, sellFor, bonuses, opponent, Fight, simulate, newRun, buy, sell, equip, roll, next, take, merge, owned, rng };
if (typeof module !== 'undefined') module.exports = api; else root.Arc = api;
})(typeof window !== 'undefined' ? window : globalThis);
