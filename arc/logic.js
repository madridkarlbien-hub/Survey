// Tournament Arc 2: fighters, looks, captain, gear, arenas, rivals, camp, shop and the fight engine. No page code. No dice inside a fight.
// Author: Karl Bien Madrid
/* ============================ READ THIS FIRST ============================
GRID    slot 0 1 2 = front row (left, middle, right ON SCREEN, seen from behind your team), 3 4 5 = back row. The same column number
        has the same x on both sides, so slot 1 faces enemy slot 1. Arc.spot(side, slot) -> [x, z]. Side 0 = you (z > 0), side 1 = enemies.
TEAM    an array of 6 cells, index = slot, null = empty. Unit {id, form 1-3, gear id|null, slot, path 0|1|null, plus {hp,atk,spd}, second key|null}
FIGHT   f = new Arc.Fight(mine, theirs, power, arenaId, opts)  or, from a run, f = Arc.begin(run)  (does everything: foe, arena, techniques, camp)
        opts {tech [ids], mods {next-match camp effects}, perk {atk,hp}, rule leader rule id, rank, foeEnergy, energy (both sides), health (multiplier, both sides), rush (when the rush starts), auto (your side fires by itself), power0}
  f.units    [{n, side, slot, f (fighter data), id, form, gear, path, move (final special), move2 (captain's second)|null, hp, max, sh, en, stun, wind, windMax,
              target n|-1, dodge, burn [..], pow, haste, taunt, hit (seconds since last hurt), leader bool, dmg, healed}]   Your units come first, in slot order = Q W E R T.
  f.cast(n, target n|null, second bool)  -> events. Needs f.ready(n). Target may be an enemy or, for moves with who 'ally', a teammate. null = smart default (focus first).
              A Guardian with 40+ energy can cast during an enemy wind-up even when not ready: that is a Brace (costs 40, halves that special). See f.canBrace(n).
  f.focus(n|null) -> events. The whole team prefers this enemy. Melee fighters blocked by a front row fighter hit the blocker.
  f.ready(n)  f.canBrace(n)  f.next(n) combo key it would make now|null  f.chain(0) {n, left seconds, who unit}  f.aims(n, target, second) [unit numbers it would touch]
  f.danger()  the enemy unit whose special lands soonest|null    f.canCounter(n) true when n is ready, breaks, and an enemy is winding up
  f.step() advances 0.05 s -> events   f.over()  f.win()  f.time  f.best (longest chain)  f.combos [keys]  f.counters  f.braces  f.rule {id, short (label for the countdown, like 'Rows swap'), left seconds to next pulse|null}
RULES   Melee hit the front row, nearest column first; a back row enemy is open to melee when nobody stands in front of them. Far fighters hit anyone.
        Melee standing in the back row deal 40% less. A living Guardian makes the fighter right behind them take 45% less. Specials go where you point.
        100 energy = ready; holding on overcharges up to 150. A special that was wound up hits 25% harder. Specials within 1.6 s chain (+15% each); two chained elements make a combo, once each per fight.
        Counter: stun or a `breaks` move on an enemy during its wind-up. It loses the special and is stunned; the team gains 12 energy, the caster 30.
EVENTS  every event is [time, name, ...]; numbers a, b, n are unit numbers, -1 = nobody
  swing a b reach            a normal attack starts ('melee' | 'far'); its hit or dodge follows in the same list
  hit a b amount kind soaked kind: hit big burn thorn combo floor; soaked = part taken by the shield. a is -1 for burn and floor
  link n count               this special continues a chain (count 2+), sent right before move
  move n name chain power target key second   a special is released. power 1 = normal, up to 1.5 and more with chains. key = MOVES style: see move.kind. second = true for the captain's second
  wind n seconds target name an enemy starts a wind-up. If it falls during it there is only 'fall'; if it is stopped there is a 'counter'.  echo n name   the captain's Echo repeat lands
  counter a b                a broke the wind-up of b         brace n b  guard n braces against b
  combo a b name key         team attack of a and b           focus n    -1 = cleared
  stun n sec                 heal n amount (specials and combos only)
  buff n word                word: Shield Energy Drained 'Dodge up' Faster Slower Stronger Weaker Burning Taunt Heal
  dodge n    rise n    fall n    bond [ns] (heroes answer a fall)
  shift n slot               n now stands in another slot (walk there quickly)
  rule n id                  leader n's rule just did something (wave, swap, wall ...)
  rush                       40 s have passed (25 s in match 1, 28 s in match 2), everyone hits harder every second   over side   the winning side (last event)
DATA    ELEMENTS TROPES FIGHTERS (48) byId (also leaders 'l-..', 'cap', 'dark') MOVES (captain specials) MODS (captain modifiers) STYLES (6) CAPTAIN (default)
        PAS (passives used by paths) GEAR gearById ARENAS (10) arenaById COMBOS (15) TECHS (12) LEADERS (8 + rival + dark) leaderById CAMP (22) campById PRIZES RANKS (8)
        LOOKS {key: [[id, label], ...]}  SWATCH {hair, cloth, skin, odd}: [[id, label, hex], ...]; (the id 'grey' is labeled Gray) look.hairCol uses hair, col and col2 use cloth, skin uses skin or odd (odd = not for the captain)
        fighter {id, name, el, tr, cost, hp, atk, spd, reach 'melee'|'far', aim front|back|weak|strong|charged, move, paths [{name, text, pas|move}, ..], say, look, bio}
        move {name, text, kind hit|area|stun|heal|shield|buff|curse, shape one|near|column|row|all|none, who (allies) self|ally|team|front|back|none, breaks, ...numbers}
LOOK    {hair, hairCol, eyes, brow, skin, outfit, col, col2, weapon, head, back, build, aura, face, pose, frame (captain only, optional: sturdy | slender)}   Arc.hex(id, 'hair'|'cloth'|'skin') -> '#rrggbb'
RUN     newRun(seed, rank)  {v, seed, rank, round 1-8, lives, gold, team[6], bench[4], bag [gear ids], shop [5 ids|null], lock, tech, second, perk, mods, hard, bet,
          offer [3 gear]|null, camp [3 event ids]|null, learn [3 technique ids]|null, seconds [3 move keys]|null, rival {met, won, avoid (ids the next enemy team may not use)}, log [{round, leader, win}]}
        buy(run, k)  sell(run, 'team'|'bench', i)  roll(run)  equip(run, bagIndex, where, i)  unequip(run, where, i)  place(run, where, i, where2, j) moves or swaps, false if full
        needPath(run) [{where, i, u}] form 2+ fighters still without a path   setPath(run, where, i, 0|1)   arrange(run) sensible formation for the current team
        foe(run) the next opponent {leader, name, title, rule, short, text, say, power, hard, arena, team[6], again null|'won'|'lost'}   canHard(run) prize(run) set run.hard = true to accept
        next(run, win) after a match; then take(run, gearId), camp(run, eventId, where, i), learn(run, techId), learnSecond(run, key). All return true when they worked.
        camp events with `pick: true` need a fighter (where, i); campOk(run, id, where, i) tells if it is allowed. canCamp(run, id) for the card.
OTHER   setCaptain(c) c = {name, el, tr, style, key, mod, move (its name), say, look}   capForm(round)  teamSize(round)  income(round)  sellFor(u)  bonuses(team, tech) {key: {n, lv}}
        tell(move) one simple sentence   build(u) {f, move, pas} a unit with its path applied   comboOf(elA, elB)   spot(side, slot)   simulate(...)  rng(seed)
CONSTS  FORM CHAIN OVER WINS LIVES ROLL BENCH POWER
=========================================================================== */
(function (root) {
'use strict';
const ELEMENTS = {
  fire: { name: 'Fire', color: '#e8421f', at: [2, 4], text: ['Fire fighters burn what they hit', 'The whole team burns what it hits'], school: 'Ember' },
  bolt: { name: 'Lightning', color: '#f0b400', at: [2, 4], text: ['Lightning fighters attack 35% faster', 'The whole team attacks 35% faster'], school: 'Thunder' },
  tide: { name: 'Water', color: '#1f7fcf', at: [2, 4], text: ['The team heals 1% every second', 'The team heals 2.4% every second'], school: 'Tidal' },
  wind: { name: 'Wind', color: '#16a06c', at: [2, 4], text: ['Wind fighters dodge the first 2 hits', 'The whole team dodges the first 4 hits'], school: 'Gale' },
  dark: { name: 'Shadow', color: '#5d4a8c', at: [2, 4], text: ['Shadow fighters heal for 20% of their damage', 'The whole team heals for 25%'], school: 'Midnight' },
  iron: { name: 'Steel', color: '#b8643a', at: [2, 4], text: ['Steel fighters take 16% less damage', 'The whole team takes 15% less'], school: 'Iron' },
};
const TROPES = {
  hero: { name: 'Hero', at: [2, 3], text: ['When a teammate falls, heroes heal 15% and gain 25% attack', 'They heal 20% and gain 35% attack'], school: 'Academy' },
  rival: { name: 'Rival', at: [2, 3], text: ['Rivals deal 30% more to anyone stronger than them', 'Rivals deal 45% more to everyone'], school: 'League' },
  mentor: { name: 'Mentor', at: [2, 3], text: ['The team starts with 30 energy', 'The team starts with 50 energy'], school: 'Temple' },
  guard: { name: 'Guardian', at: [2, 3], text: ['Your front row starts with a 20% shield', 'The whole team starts with a 40% shield'], school: 'Bastion' },
  trick: { name: 'Trickster', at: [2, 3], text: ['Enemies gain energy 20% slower', 'Enemies gain energy 38% slower'], school: 'Circus' },
  beast: { name: 'Beast', at: [2, 3], text: ['Beasts speed up as they lose health, up to 80%', 'Up to 110%, and beasts hit 50% harder under half health'], school: 'Den' },
};

/* ---- looks: the character artist draws exactly these ids ---- */
const list = s => s.split(',').map(x => { const [id, label] = x.trim().split(':'); return [id, label || id[0].toUpperCase() + id.slice(1)]; });
const LOOKS = {
  hair: list('spikes:Wild spikes,crop:Short crop,shaggy,bob,long:Long and straight,hime:Straight with fringe,ponytail,twintails:Twin tails,buns:Two buns,braid:Long braid,topknot,mohawk,curls,afro,slick:Swept back,sidecut:Side cut,mane:Lion mane,wisps:Thin and old,flame:Standing flame,bald'),
  eyes: list('round,sharp,sleepy,closed:Smiling shut,narrow,wide,cat:Cat slits,blank:Glowing blank,kind,tired'),
  brow: list('flat,angry,thick,thin,worried,bushy,cocky:One raised,none'),
  outfit: list('gi:Training gi,uniform:School jacket,sailor:Sailor uniform,coat:Long coat,armor:Plate armor,robe:Wide robe,kimono,tracksuit,overalls,vest:Open vest,singlet:Fight singlet,suit:Fine suit,wraps:Cloth wraps,apron,poncho,raincoat,furs'),
  weapon: list('none:Bare hands,gauntlets,claws,sword,katana,twin:Twin blades,greatsword,rapier,spear,staff,hammer,axe,scythe,bow,fan:War fans,umbrella,wrench,book,bombs,shield:Big shield,chain,anchor,clock:Clock hand,cards,pan:Frying pan,drumsticks'),
  head: list('none,headband,cap,straw:Straw hat,tophat:Top hat,witch:Pointed hat,hood,horns,ears:Animal ears,antennae,crown,glasses,goggles,eyepatch,mask:Half mask,fox:Fox mask,helmet,phones:Headphones,flower,chefhat:Chef hat'),
  back: list('none,cape,scarf:Long scarf,wings:Feather wings,moth:Moth wings,tail,shell,backpack,quiver,banner,drum,jet:Jet pack,scroll:Giant scroll,swords:Spare swords,kite,spikes:Back spikes'),
  build: list('kid,small,slim,average,tall,stout,heavy,giant,stooped:Old and stooped'),
  aura: list('flame,sparks,bubbles,leaves,smoke,embers,petals,feathers,stars,gears,rain,moths'),
  face: list('none,scar,freckles,beard,moustache,paint:War paint,bandage,wrinkles,fangs,stitches,blush,mole,stubble'),
  frame: [['sturdy', 'Sturdy'], ['slender', 'Slender']], // captain only and optional
  pose: list('fist:Fist up,arms:Arms crossed,point:Point at the crowd,bow:Polite bow,laugh:Big laugh,back:Turn away,flex,shoulder:Weapon on shoulder,sit:Sit down,dance'),
};
const sw = s => s.split(',').map(x => x.trim().split(':'));
const SWATCH = {
  hair: sw('black:Black:#1f1b22,brown:Brown:#5b3522,chestnut:Chestnut:#8e4a26,red:Red:#c5331f,orange:Orange:#ec7a22,blond:Blond:#efc453,white:White:#f1ebdc,grey:Gray:#8d8f94,navy:Navy:#26365e,teal:Teal:#1f7d7a,pink:Pink:#e58396,plum:Plum:#6a3551'),
  cloth: sw('ink:Ink:#25232b,cream:Cream:#f0e2c4,red:Red:#c8321f,orange:Orange:#e5792a,gold:Gold:#dfa829,green:Green:#4a8442,teal:Teal:#1e7f7c,blue:Blue:#2c6cb4,navy:Navy:#27365f,plum:Plum:#6b3650,brown:Brown:#74492c,grey:Gray:#8b8d90'),
  skin: sw('s1:Porcelain:#fbe3d0,s2:Fair:#f5cfae,s3:Peach:#eebb90,s4:Honey:#dba06f,s5:Tan:#c28352,s6:Bronze:#a0653c,s7:Brown:#7a4a2c,s8:Deep:#54321f'),
  odd: sw('steel:Steel:#9aa7ae,ash:Ash:#c9ccd4,moss:Moss:#7d9a5a,clay:Clay:#c0603f'),
};
const hex = (id, kind = 'cloth') => { for (const l of kind === 'skin' ? [SWATCH.skin, SWATCH.odd] : [SWATCH[kind]]) for (const x of l) if (x[0] === id) return x[2]; return '#888888'; };
const LK = ['hair', 'hairCol', 'eyes', 'brow', 'skin', 'outfit', 'col', 'col2', 'weapon', 'head', 'back', 'build', 'aura', 'face', 'pose'];
const L = s => Object.fromEntries(s.split(' ').map((v, i) => [LK[i], v]));
const spot = (side, slot) => [[-2.4, 0, 2.4][slot % 3], (slot < 3 ? 1.7 : 3.9) * (side ? -1 : 1)];

/* ---- specials are built from simple parts; tell() writes the text, so text and rules never disagree ----
   x damage (times attack), shape, aim (default target), sec stun, burn, leech, breaks, pull (drags a back row enemy forward or pushes a front one back),
   drain energy, weak attack loss, slow speed loss, kill (double under 30% health)
   who (allies): heal, shield (share of the user's health), en energy, dodge, haste, pow; self: mend (own heal), taunt seconds */
const pc = x => Math.round(x * 100) + '%';
const SHAPE = { one: 'one enemy', near: 'an enemy and those beside them', column: 'a whole column', row: 'a whole row', all: 'every enemy' }, WHO = { self: 'itself', ally: 'one teammate', team: 'the whole team', front: 'your front row', back: 'your back row' };
function tell(m, them) {
  const a = [], g = [], w = WHO[m.who || 'team'], s = SHAPE[m.shape], T = them || m.x;
  if (m.x) a.push((m.x >= 3.6 ? 'hits ' + s + ' very hard' : m.x >= 2.2 ? 'hits ' + s + ' hard' : 'hits ' + s) + (m.kill ? ', double under 30% health' : ''));
  if (m.sec) a.push(`stuns ${T ? '' : s + ' '}for ${m.sec} s`); if (m.burn) a.push(`burns ${T ? 'them' : s}`); if (m.pull) a.push('drags them to the other row');
  if (m.drain) a.push(`takes ${m.drain} energy from ${T ? 'them' : s}`); if (m.weak) a.push(`cuts ${T ? 'their' : 'enemy'} attack by ${pc(m.weak)}`); if (m.slow) a.push(`slows ${T || m.weak ? 'them' : s} by ${pc(m.slow)}`);
  if (m.breaks && !m.sec) a.push('breaks wind-ups');
  if (m.leech) a.push('heals the user for ' + pc(m.leech) + ' of the damage'); if (m.mend) a.push('heals the user for ' + pc(m.mend)); if (m.heal) a.push(`heals ${w} for ${pc(m.heal)}`); if (m.shield) a.push('shields ' + w);
  if (m.en) g.push(m.en + ' energy'); if (m.dodge) g.push(m.dodge + (m.dodge > 1 ? ' dodges' : ' dodge')); if (m.haste) g.push(pc(m.haste) + ' attack speed'); if (m.pow) g.push(pc(m.pow) + ' attack'); if (g.length) a.push(`gives ${w} ${g.join(' and ')}`);
  if (m.taunt) a.push(`makes enemies attack the user for ${m.taunt} s`);
  const t = a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || ''; return them ? t : t.charAt(0).toUpperCase() + t.slice(1);
}
const kindOf = m => m.sec ? 'stun' : m.x ? m.shape === 'one' ? 'hit' : 'area' : m.heal ? 'heal' : m.shield || m.taunt ? 'shield' : m.drain || m.weak || m.slow ? 'curse' : 'buff';
const mk = (name, o) => { const m = { who: 'none', aim: 'front', ...o, name }; if (!m.shape || m.shape === 'none') m.shape = o.x || o.sec || o.drain || o.weak || o.slow || o.pull ? 'one' : 'none'; if (m.who === 'none' && (o.heal || o.shield || o.en || o.dodge || o.haste || o.pow)) m.who = 'team'; m.kind = kindOf(m); m.text = tell(m); return m; };
const over = (m, o) => mk(m.name, { ...m, ...o });
// Says only what a path changes.
function pathText(m, o) {
  const n = over(m, o), a = []; if (n.shape !== m.shape || !m.x && o.x || o.who && o.who !== m.who) return 'Special: ' + n.text;
  if (o.x && o.x !== m.x) a.push(`hits ${pc(Math.abs(o.x / m.x - 1))} ${o.x > m.x ? 'harder' : 'softer'}`); if (m.breaks && !n.breaks) a.push('no longer breaks wind-ups');
  const fresh = Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== 'x' && v && v !== m[k])); const keep = Object.keys(fresh).filter(k => k !== 'aim'); if (keep.length) a.push('also ' + tell({ who: n.who, shape: n.shape, ...fresh }, !!m.x).replace(/^./, c => c.toLowerCase()));
  const lost = ['heal', 'shield', 'sec'].filter(k => o[k] && m[k] && o[k] < m[k]); if (lost.length) return 'Special: ' + n.text;
  return 'Special ' + a.join(', and ');
}
// Specials the captain can learn (first special and second special).
const MOVES = {
  punch: { label: 'Big hit', x: 4.2 }, snipe: { label: 'Long shot', x: 3.8, aim: 'back', breaks: true }, finish: { label: 'Finisher', x: 3.2, aim: 'weak', kill: true }, cleave: { label: 'Row cut', x: 2, shape: 'row' }, pierce: { label: 'Lance', x: 2.5, shape: 'column' }, storm: { label: 'Storm', x: 1.4, shape: 'all' },
  stun: { label: 'Stun', x: 1.8, sec: 2, aim: 'charged' }, drink: { label: 'Drain hit', x: 3.4, leech: .5 }, hook: { label: 'Hook', x: 3, pull: true, breaks: true, aim: 'back' }, heal: { label: 'Heal', heal: .1, who: 'team' }, wall: { label: 'Team shield', shield: .08, who: 'team' }, charge: { label: 'Energy', en: 36, who: 'team' }, roar: { label: 'Battle cry', pow: .13, who: 'team' }, curse: { label: 'Curse', weak: .1, shape: 'all' },
};
for (const k in MOVES) Object.assign(MOVES[k], mk(MOVES[k].label, MOVES[k]), { key: k });
// One modifier on the captain's special.
const MODS = {
  wide: { name: 'Wide', text: 'Splashes a third of the damage on everyone next to the target. Support moves reach 25% further in strength' }, breaker: { name: 'Breaker', text: 'Always breaks a wind-up, even with a support move' }, scorch: { name: 'Scorch', text: 'Burns every enemy it touches, or the nearest one' },
  thirst: { name: 'Thirst', text: 'Heals the captain for 9% of full health' }, quick: { name: 'Quick', text: 'Costs only 80 energy' }, echo: { name: 'Echo', text: 'Repeats after a moment at 30% strength' },
};
// Passives. Paths use them, one per fighter.
const PAS = {
  leech: 'Heals for 20% of the damage it deals', burn: 'Normal hits burn', shield: 'Starts with a 25% shield', quick: 'Attacks 20% faster', tough: '25% more health', strong: '20% more attack', dodge: 'Dodges the first 3 hits', ready: 'Starts with 60 energy', charge: 'Gains energy 25% faster', thorns: 'Returns 20% of the damage it takes',
  splash: 'Normal hits also strike a neighbor for 70%', reaper: 'Double damage to enemies under 30% health', regen: 'Heals 1.5% every second', rise: 'Gets up once with 35% health', cheer: 'Its special gives teammates 12 energy', jump: 'Normal hits can jump to the weakest enemy in any row', cover: 'Teammates beside and behind it take 15% less damage', grudge: 'Gains 25% attack each time a teammate falls',
};
/* id name element role cost hp atk spd reach aim | special | path a | path b (a passive id, or a change to the special) | line | bio | look */
const F = (id, name, el, tr, cost, hp, atk, spd, reach, aim, mv, a, b, say, bio, look) => {
  const move = mk(...mv), P = ([n, o]) => typeof o === 'string' ? { name: n, pas: o, text: PAS[o] } : { name: n, move: o, text: pathText(move, o) };
  return { id, name, el, tr, cost, hp, atk, spd, reach, aim, move, paths: a ? [P(a), P(b)] : [], say, bio, look: L(look) };
};
const FIGHTERS = [
  F('ren', 'Ren', 'fire', 'hero', 2, 570, 48, .8, 'melee', 'front', ['Fist of the Sun', { x: 4.2 }], ['Rising Sun', { x: 3.8, breaks: true }], ['Never Quit', 'rise'], 'I promised I would win!', 'Runs up the school stairs every morning, late.', 'spikes red round thick s3 gi red cream gauntlets headband none average flame bandage fist'),
  F('kaien', 'Kaien', 'fire', 'rival', 3, 580, 62, .9, 'melee', 'front', ['Twin Ember Slash', { x: 2, shape: 'row' }], ['Ember Rain', { burn: true, x: 2.3 }], ['Cold Focus', 'strong'], 'Do not fall before I defeat you.', 'Has beaten Ren nine times. Counts every one.', 'long black sharp angry s2 coat ink red twin none scarf tall embers none back'),
  F('ember', 'Granny Ember', 'fire', 'mentor', 4, 740, 72, .7, 'far', 'back', ['Ring of Embers', { x: 1.3, shape: 'all', burn: true }], ['Old Volcano', { x: 1.7 }], ['Warm Kitchen', 'cheer'], 'In my day, we trained inside the volcano.', 'Eighty-one years old. Banned from three volcanoes.', 'buns white closed thin s4 kimono orange plum staff flower none stooped embers wrinkles laugh'),
  F('magnus', 'Magnus', 'fire', 'guard', 3, 740, 32, .6, 'melee', 'front', ['Magma Wall', { shield: .3, who: 'self', taunt: 3 }], ['Hot Skin', 'thorns'], ['Eruption', { x: 2.9, shape: 'near' }], 'Hit me again. I was not ready.', 'A retired wrestler who opened a bath house.', 'mohawk orange narrow bushy s6 singlet red gold none none spikes giant flame moustache flex'),
  F('pip', 'Pip Firecracker', 'fire', 'trick', 2, 480, 44, 1.05, 'far', 'back', ['Lit Fuse', { x: 1.8, sec: 2 }], ['Short Fuse', 'charge'], ['Big Box', { shape: 'near', sec: 1.4 }], 'Three. Two. Oops.', 'Nine years old. Do not lend Pip matches.', 'twintails pink wide worried s2 overalls gold red bombs goggles backpack kid sparks freckles laugh'),
  F('cinder', 'Cinder', 'fire', 'beast', 3, 630, 50, .95, 'melee', 'front', ['Burning Maw', { x: 3.4, leech: .5 }], ['Ash Hunter', 'jump'], ['Hot Blood', 'burn'], 'You smell like dinner.', 'Half salamander, half bad manners.', 'mane orange cat angry clay furs ink orange claws horns tail heavy flame fangs flex'),
  F('asha', 'Chief Asha', 'fire', 'hero', 3, 770, 51, .75, 'melee', 'front', ['Backdraft', { x: 2.3, shape: 'column', breaks: true }], ['First In', 'shield'], ['Everyone Out', { heal: .05, who: 'team' }], 'Stay low, stay close, follow my light.', 'Fire chief for twenty years. Never lost a cat.', 'crop black kind flat s7 coat gold ink axe helmet backpack tall embers scar shoulder'),
  F('basil', 'Cook Basil', 'fire', 'trick', 3, 640, 48, .8, 'melee', 'front', ['Pepper Flambe', { x: 1, shape: 'row', burn: true, slow: .15 }], ['Extra Spicy', { slow: .25 }], ['Second Helping', 'regen'], 'You will eat it, and you will cry.', 'Won the last tournament\'s cooking contest by force.', 'bald black sleepy bushy s3 apron cream red pan chefhat none stout smoke moustache laugh'),

  F('volta', 'Volta', 'bolt', 'hero', 3, 610, 56, 1.1, 'far', 'back', ['Thousand-Step Dash', { x: 3.8, aim: 'back' }], ['Finish Line', { x: 3.4, breaks: true }], ['Runner\'s High', 'quick'], 'Too slow! Try again!', 'City sprint champion. Delivers noodles between races.', 'ponytail blond wide cocky s5 tracksuit teal gold none headband none slim sparks none point'),
  F('raiga', 'Raiga', 'bolt', 'rival', 4, 640, 80, .85, 'melee', 'front', ['Zero-Second Draw', { x: 3.3, aim: 'weak', kill: true }], ['Second Cut', { shape: 'column', x: 3.4 }], ['Quiet Step', 'jump'], 'It is already over.', 'Speaks once a day. Usually to say it is over.', 'topknot navy narrow flat s3 kimono navy gold katana none none tall sparks scar back'),
  F('fizz', 'Fizz', 'bolt', 'trick', 2, 510, 46, 1.05, 'far', 'back', ['Static Prank', { x: 1.6, sec: 2, aim: 'charged' }], ['Buzzer', { drain: 60 }], ['Slippery', 'dodge'], 'Shake my hand? Come on, shake it.', 'Built a joy buzzer from a power station.', 'curls teal closed cocky s1 suit orange teal gauntlets phones none kid sparks freckles dance'),
  F('thunder', 'Master Thunder', 'bolt', 'mentor', 3, 820, 69, .8, 'far', 'back', ['Overcharge', { en: 28, who: 'team' }], ['Lightning Rod', { x: 1.2, breaks: true, aim: 'charged' }], ['Loud Lesson', 'splash'], 'You were never training. You were ready.', 'Has been struck by lightning eleven times. On purpose.', 'wisps white blank bushy s4 robe gold navy staff none drum stooped sparks beard arms'),
  F('dynamo', 'Dynamo', 'bolt', 'guard', 2, 850, 37, .65, 'melee', 'front', ['Shock Plate', { x: 1.4, sec: 1.8 }], ['Live Armor', 'thorns'], ['Full Circuit', { shape: 'near', sec: 1.3 }], 'Do not touch the armor. Really.', 'Nobody has seen Dynamo without the armor.', 'crop brown blank none s3 armor blue gold shield helmet none heavy sparks none arms'),
  F('jolt', 'Jolt', 'bolt', 'beast', 4, 640, 56, 1.15, 'melee', 'weak', ['Howling Voltage', { x: 1.45, shape: 'all' }], ['Storm Fur', 'quick'], ['Pack Howl', { haste: .04, who: 'team' }], 'Run. I like it when they run.', 'Raised by wolves near a power line.', 'flame blond cat angry s8 wraps ink gold claws ears tail slim sparks paint point'),
  F('kilo', 'Kilo-9', 'bolt', 'guard', 4, 1140, 45, .6, 'melee', 'front', ['Magnet Pulse', { x: 1.4, shape: 'near', pull: false, taunt: 3, drain: 25 }], ['Safe Mode', { shield: .1, who: 'self' }], ['New Battery', 'tough'], 'Threat level: polite.', 'A subway robot that learned to box from the radio.', 'bald grey blank none steel armor grey orange gauntlets antennae jet giant gears none flex'),
  F('amp', 'Miss Decibel', 'bolt', 'mentor', 2, 550, 43, .95, 'far', 'front', ['Drop the Beat', { haste: .13, who: 'team' }], ['Encore', { en: 12 }], ['Feedback', { x: 1.2, shape: 'row' }], 'Louder. The back row fell asleep.', 'Her warm-up act was a thunderstorm.', 'afro plum sleepy cocky s7 vest plum gold drumsticks phones drum average sparks mole dance'),

  F('marina', 'Marina', 'tide', 'hero', 3, 720, 57, .8, 'melee', 'front', ['Rising Tide', { x: 1.4, shape: 'all' }], ['High Water', { x: 1.1, breaks: true }], ['Sea Legs', 'regen'], 'The sea never gives up. Neither do I.', 'Lifeguard on the coldest beach in the country.', 'bob navy round flat s6 sailor navy cream spear none scarf average bubbles none fist'),
  F('selene', 'Selene', 'tide', 'mentor', 4, 700, 59, .85, 'far', 'back', ['Moon Pool', { heal: .12, who: 'team' }], ['Full Moon', { heal: .11, shield: .07 }], ['Cold Light', { slow: .08, shape: 'all', heal: .11 }], 'Breathe. You still have one more in you.', 'Doctor by day. Moon priestess by night shift.', 'hime white kind thin s1 robe cream blue fan crown none tall bubbles none bow'),
  F('reef', 'Reef', 'tide', 'guard', 2, 680, 28, .6, 'melee', 'front', ['Reef Shell', { shield: .09, who: 'team' }], ['Coral Skin', 'tough'], ['Snack Break', { shield: .07, heal: .04 }], 'Stay behind me. Snacks are in the bag.', 'Carries lunch for the whole team. Eats most of it.', 'curls brown closed thick s7 raincoat teal gold shield cap shell stout bubbles blush sit'),
  F('drizzle', 'Drizzle', 'tide', 'trick', 3, 670, 63, .9, 'far', 'back', ['Rain Mirror', { drain: 38, shape: 'all' }], ['Broken Mirror', { x: .5 }], ['Puddle Hop', 'dodge'], 'Which one is me? Guess wrong.', 'There are three of them. Or one. Nobody checked.', 'bob teal sleepy worried s2 raincoat gold teal umbrella hood none small rain none back'),
  F('saber', 'Saber Lin', 'tide', 'rival', 3, 590, 59, .95, 'melee', 'front', ['Waterline Cut', { x: 2.1, shape: 'row' }], ['Tenth Mistake', 'reaper'], ['Low Tide', { x: 1.8, slow: .12 }], 'I counted your mistakes. There were nine.', 'Fencing referee who got tired of watching.', 'braid black sharp thin s3 gi blue cream sword none swords slim rain mole arms'),
  F('maw', 'Old Maw', 'tide', 'beast', 4, 1060, 60, .65, 'melee', 'front', ['Deep Bite', { x: 3.6, leech: .5 }], ['Drag Under', { x: 3.9, pull: true, breaks: true, aim: 'back' }], ['Thick Hide', 'thorns'], 'Something large lives down here.', 'Older than the harbor. Remembers when it was quiet.', 'shaggy grey cat bushy moss furs brown grey anchor none spikes giant bubbles beard sit'),
  F('nerina', 'Captain Nerina', 'tide', 'rival', 4, 710, 67, .85, 'melee', 'strong', ['Reel Them In', { x: 3, pull: true, breaks: true, aim: 'back' }], ['Boarding Party', { shape: 'column', x: 2.6 }], ['Black Flag', 'leech'], 'Your back row looks lonely.', 'Lost an eye and a ship. Found both. Kept the patch.', 'mane chestnut narrow cocky s5 coat plum gold chain eyepatch cape tall rain scar laugh'),
  F('brine', 'Brine', 'tide', 'beast', 2, 620, 45, .85, 'melee', 'front', ['Death Roll', { x: 3.3, breaks: true }], ['Cold Blood', 'regen'], ['Long Tail', 'splash'], 'Is this the swimming contest?', 'Very polite crocodile. Very bad at soup.', 'bald teal wide none moss singlet gold blue none none tail heavy bubbles fangs flex'),

  F('gale', 'Gale', 'wind', 'hero', 4, 760, 67, 1, 'melee', 'front', ['Hundred-Gale Combo', { x: 1.5, shape: 'all' }], ['Last Kick', { shape: 'one', x: 4.3, breaks: true }], ['Tailwind', 'quick'], 'Everyone lent me their strength!', 'Kicked a typhoon once. It went around the city.', 'flame white round angry s4 gi teal gold none headband scarf average leaves bandage point'),
  F('hayate', 'Hayate', 'wind', 'rival', 2, 570, 64, .95, 'far', 'back', ['Crescent Cut', { x: 3.6, aim: 'back' }], ['Silent Wind', { x: 3.1, breaks: true }], ['Falling Leaf', 'dodge'], 'We are not friends. Stand up.', 'Has friends. Denies all of them.', 'sidecut teal sharp angry s2 uniform green ink scythe none none slim leaves none arms'),
  F('boulder', 'Boulder', 'wind', 'guard', 3, 790, 32, .55, 'melee', 'front', ['Eye of the Storm', { shield: .24, who: 'front' }], ['Open Gate', { shield: .16, who: 'team' }], ['Rolling Stone', 'splash'], 'The mountain does not chase the wind.', 'Monk. Has stood on one leg since spring.', 'bald black closed thick s5 wraps orange brown none none scroll giant leaves none bow'),
  F('finch', 'Finch', 'wind', 'trick', 2, 630, 59, 1.1, 'far', 'back', ['Feather Swap', { dodge: 1, who: 'team' }], ['Ruffled', { x: 1.6, breaks: true }], ['Bird Bones', 'charge'], 'Missed me! Missed me again!', 'Ten years old. Lives on the shrine roof.', 'shaggy chestnut wide worried s4 poncho green gold bow cap wings kid feathers freckles dance'),
  F('willow', 'Willow', 'wind', 'mentor', 3, 750, 61, .85, 'far', 'back', ['Second Breath', { haste: .15, who: 'team' }], ['Deep Roots', { heal: .05 }], ['Quiet Mind', 'charge'], 'Slow down. Good. Now do not.', 'Teaches breathing. Some students forgot to stop.', 'long grey kind thin s6 kimono cream green fan straw none slim petals wrinkles bow'),
  F('talon', 'Talon', 'wind', 'beast', 3, 580, 55, 1.05, 'far', 'weak', ['Sky Drop', { x: 3, aim: 'weak', kill: true }], ['Dive Bomb', { x: 3, breaks: true }], ['Hawk Eye', 'reaper'], 'I saw you from very far away.', 'Sleeps on the stadium lights.', 'spikes brown cat angry s7 furs brown cream claws fox wings slim feathers paint back'),
  F('zeph', 'Zephyrine', 'wind', 'mentor', 4, 720, 62, .9, 'far', 'strong', ['Grand Finale', { pow: .1, haste: .09, who: 'team' }], ['Curtain Call', { dodge: 1 }], ['Prima Donna', { x: 1, shape: 'row' }], 'Again. From the top. With feeling.', 'Star of the opera until she kicked the villain for real.', 'slick plum sharp thin s8 kimono red gold fan flower banner tall petals mole dance'),
  F('mill', 'Miller Odda', 'wind', 'guard', 2, 850, 36, .6, 'melee', 'front', ['Windmill Swing', { x: 1.6, shape: 'near', slow: .15 }], ['Millstone', 'cover'], ['Full Sails', { x: 2, breaks: true }], 'I lift flour for a living. You are lighter.', 'Runs the old mill. Never needed the donkey.', 'braid orange round thick s2 overalls cream blue hammer none kite stout leaves blush shoulder'),

  F('dusk', 'Dusk', 'dark', 'rival', 3, 590, 63, .85, 'melee', 'front', ['Nightfall Edge', { x: 3.3, leech: .5 }], ['No Dawn', { x: 2.8, breaks: true }], ['Oath', 'grudge'], 'I left the light behind for this.', 'Used to be a hero. Kept the sword.', 'slick white tired flat s1 armor ink plum greatsword none cape tall smoke scar back'),
  F('grim', 'Prof. Grim', 'dark', 'mentor', 3, 620, 53, .8, 'far', 'strong', ['Cursed Lesson', { weak: .13, shape: 'all' }], ['Pop Quiz', { drain: 20 }], ['Night Class', 'cheer'], 'Lesson one. You have already lost.', 'Teaches history. Was there for most of it.', 'slick black narrow cocky ash suit ink grey book glasses none tall smoke moustache arms'),
  F('jaw', 'Ironjaw', 'dark', 'guard', 4, 1040, 49, .6, 'melee', 'front', ['Iron Hunger', { x: 2.1, mend: .24 }], ['Open Wide', { x: 2.1, taunt: 3 }], ['Bad Dreams', 'thorns'], 'I do not break. I wait.', 'Sat down in the arena in winter. Still there.', 'mohawk grey tired bushy s5 furs plum grey chain mask spikes giant smoke stitches arms'),
  F('boo', 'Boo', 'dark', 'trick', 2, 530, 51, .95, 'far', 'charged', ['Peekaboo', { x: 1.6, sec: 2, aim: 'charged' }], ['Cold Hands', { drain: 35 }], ['Not Really There', 'dodge'], 'Do not look behind you.', 'Small ghost. Haunts a vending machine.', 'hime plum blank none ash robe cream plum none none none kid smoke blush sit'),
  F('nova', 'Nova', 'dark', 'hero', 4, 600, 66, .9, 'melee', 'weak', ['Last Star', { x: 3.5, aim: 'weak', kill: true }], ['Supernova', { shape: 'near', x: 2.8 }], ['Still Shining', 'rise'], 'It is darkest right before me.', 'Fell from the sky on a school night.', 'twintails navy sharp angry s7 uniform navy gold spear crown cape slim stars none point'),
  F('fang', 'Fang', 'dark', 'beast', 2, 560, 50, 1, 'melee', 'front', ['Red Moon', { x: 3.1, leech: .5 }], ['Midnight Hunt', 'reaper'], ['Bad Dog', 'grudge'], 'The moon is up. Sorry in advance.', 'Good boy, twenty-seven nights a month.', 'shaggy black cat thick s3 vest red ink claws ears none average smoke stubble laugh'),
  F('moth', 'Madame Moth', 'dark', 'beast', 4, 730, 68, .95, 'far', 'back', ['Dust Waltz', { x: 1.2, shape: 'all', leech: .3 }], ['Heavy Dust', { slow: .08 }], ['To the Flame', 'burn'], 'Leave one lamp on for me, darling.', 'Runs the night market. Pays in lamp light.', 'bob white blank thin ash robe brown cream fan antennae moth tall moths none bow'),
  F('marlow', 'Marlow', 'dark', 'trick', 3, 750, 70, .95, 'far', 'back', ['Vanishing Act', { x: 1.7, pull: true, breaks: true, aim: 'back' }], ['Your Card', { x: 2.6 }], ['Empty Sleeve', { drain: 40 }], 'Pick a row. Any row.', 'Sawed himself in half. Both halves got paid.', 'curls black closed cocky s4 suit plum gold cards tophat cape slim stars moustache bow'),

  F('rivet', 'Rivet', 'iron', 'hero', 2, 670, 50, .8, 'melee', 'front', ['Wrench Justice', { x: 4 }], ['Loose Screw', { x: 3.4, breaks: true }], ['Spare Parts', 'shield'], 'I can fix this. I can fix you.', 'Fixes bicycles. And people, roughly.', 'ponytail chestnut round thick s4 overalls blue orange wrench goggles backpack small gears bandage shoulder'),
  F('viktor', 'Viktor', 'iron', 'rival', 4, 700, 68, .8, 'melee', 'strong', ['Perfect Form', { x: 2.2, shape: 'row' }], ['Flawless', { x: 2.8 }], ['Cold Steel', 'strong'], 'Adequate. For a warm-up.', 'Practices his victory pose more than his swing.', 'slick blond narrow cocky s1 uniform cream blue rapier none cape tall gears none bow'),
  F('anvil', 'Mother Anvil', 'iron', 'mentor', 3, 890, 58, .7, 'melee', 'front', ['Temper', { pow: .13, who: 'team' }], ['White Hot', { burn: true, shape: 'near', x: 1 }], ['Quench', { shield: .03 }], 'You are not done. You are heated.', 'Made half the swords in this tournament. Regrets a few.', 'buns grey kind bushy s8 apron brown gold hammer headband none heavy embers none flex'),
  F('bastion', 'Bastion', 'iron', 'guard', 3, 800, 29, .55, 'melee', 'front', ['No Further', { shield: .12, who: 'team' }], ['Hold the Line', { taunt: 3, shield: .15 }], ['Old Wall', 'cover'], 'This is the line.', 'Guarded a city gate for thirty years. Misses it.', 'crop grey tired flat s2 armor grey red shield helmet banner giant gears beard arms'),
  F('tick', 'Tick', 'iron', 'trick', 3, 590, 57, .95, 'far', 'charged', ['Stop the Clock', { x: 1.5, sec: 2.4, aim: 'charged' }], ['Rewind', { drain: 40 }], ['Overtime', { shape: 'column', sec: 1.7 }], 'You are late. I made sure of it.', 'Arrived tomorrow. Left yesterday.', 'topknot pink narrow thin s5 coat brown gold clock glasses none small gears none point'),
  F('scrap', 'Scrap', 'iron', 'beast', 2, 760, 47, .9, 'melee', 'front', ['Junkyard Lunge', { x: 3.7 }], ['Bent Teeth', 'leech'], ['Heavy Junk', { x: 3, slow: .3 }], 'Mine. That too. Mine.', 'Best nose in the junkyard. Bites hubcaps.', 'afro orange wide bushy s6 vest grey orange gauntlets none tail stout gears fangs laugh'),
  F('odile', 'Lady Odile', 'iron', 'rival', 2, 550, 57, 1, 'melee', 'front', ['Needlepoint', { x: 2.6, shape: 'column' }], ['Pin Down', { x: 2.2, breaks: true }], ['Riposte', 'thorns'], 'En garde. Oh, you already lost.', 'Grew up in a castle. Sold it for a better sword.', 'curls blond sleepy thin s2 kimono red cream rapier mask none slim petals mole arms'),
  F('cog', 'Grandpa Cog', 'iron', 'hero', 4, 830, 56, .75, 'far', 'front', ['Rocket Hug', { x: 2.7, shape: 'near', breaks: true }], ['Overdrive', { x: 3.6, breaks: false }], ['Tin Heart', 'rise'], 'My knees are steel. The rest is stubborn.', 'Built the suit himself after the stairs won.', 'wisps white kind bushy s3 tracksuit orange grey gauntlets goggles jet stooped gears beard fist'),
];
const byId = Object.fromEntries(FIGHTERS.map(f => [f.id, f]));

/* ---- the captain: free, always yours, grows on their own ---- */
const STYLES = {
  brawler: { name: 'Brawler', hp: 780, atk: 53, spd: .85, reach: 'melee', aim: 'front', text: 'Balanced and hard to stop' }, blade: { name: 'Blade', hp: 600, atk: 68, spd: .95, reach: 'melee', aim: 'front', text: 'Hits hard, falls fast' }, tank: { name: 'Wall', hp: 1080, atk: 42, spd: .6, reach: 'melee', aim: 'front', text: 'Stands in front and soaks up damage' },
  shadow: { name: 'Sniper', hp: 540, atk: 52, spd: 1.05, reach: 'far', aim: 'back', text: 'Shoots the back row from a safe place' }, dancer: { name: 'Dancer', hp: 590, atk: 44, spd: 1.12, reach: 'melee', aim: 'weak', text: 'Very fast, so specials come often' }, sage: { name: 'Sage', hp: 640, atk: 58, spd: .8, reach: 'far', aim: 'strong', text: 'Slow, heavy magic at the strongest enemy' },
};
const CAPTAIN = { name: 'Captain', el: 'fire', tr: 'hero', style: 'brawler', key: 'punch', mod: 'breaker', move: 'Final Page', say: 'This is my story.', look: { ...L('spikes black sharp thick s4 uniform red gold gauntlets headband scarf average flame none fist'), frame: 'sturdy' } };
function setCaptain(c) {
  c = { ...CAPTAIN, ...c, look: { ...CAPTAIN.look, ...(c && c.look) } }; const s = STYLES[c.style] || STYLES.brawler, key = MOVES[c.key] ? c.key : 'punch';
  byId.cap = { id: 'cap', cap: true, name: c.name || 'Captain', el: c.el, tr: c.tr, cost: 3, hp: s.hp, atk: s.atk, spd: s.spd, reach: s.reach, aim: s.aim, style: c.style, mod: MODS[c.mod] ? c.mod : null, move: { ...MOVES[key], name: c.move || MOVES[key].label }, paths: [], say: c.say || CAPTAIN.say, bio: 'The hero of this story.', look: c.look };
  byId.dark = { ...byId.cap, id: 'dark', cap: false, leader: true, name: 'Dark ' + byId.cap.name, el: 'dark', tr: 'rival', cost: 4, say: 'I am what you would be if you quit.', bio: 'It knows every page of your story.', look: { ...c.look, col: 'ink', col2: 'red', skin: 'ash', eyes: 'blank', hairCol: c.look.hairCol === 'white' ? 'black' : 'white', aura: 'smoke', head: c.look.head === 'none' ? 'mask' : c.look.head, pose: 'back' } };
}
const capForm = round => round >= 7 ? 3 : round >= 4 ? 2 : 1;

const GEAR = [
  ['belt', 'Heavy belt', '+25% health'], ['wraps', 'Red wraps', '+22% attack'], ['shoes', 'Light shoes', 'Attacks 25% faster'], ['pill', 'Mystery pill', 'Starts with 60 energy'],
  ['fangs', 'Fake fangs', 'Heals for 20% of damage dealt'], ['cloak', 'Paper cloak', 'Dodges the first 6 hits, +12% health'], ['oil', 'Lamp oil', 'Every hit burns'], ['plate', 'Tin plate', 'Starts with a 30% shield'],
  ['thorns', 'Rude shirt', 'Returns 30% of damage taken'], ['phoenix', 'Second script', 'Gets up once with 30% health'], ['scope', 'Bent scope', 'Hits can reach the weakest enemy in any row'], ['bomb', 'Loud finish', 'Specials do 25% more'],
  ['split', 'Echo gloves', 'Normal hits also strike a neighbor for 60%'], ['axe', 'Closing line', 'Double damage to enemies under 30% health'], ['radio', 'Pocket radio', 'Gains energy 30% faster'], ['whistle', 'Coach whistle', 'A special gives teammates 12 energy'],
  ['horn', 'Air horn', 'Specials break wind-ups, and hit 15% harder'], ['flag', 'Team flag', 'Teammates beside and behind gain 15% attack'], ['tea', 'Thermos', 'Heals 1.5% every second'], ['boots', 'Lead boots', 'Immune to stuns and shoves, +12% health'],
  ...Object.entries(ELEMENTS).map(([k, e]) => ['el-' + k, e.name + ' badge', `Also counts as ${e.name}, +8% health`]), ...Object.entries(TROPES).map(([k, e]) => ['tr-' + k, e.name + ' badge', `Also counts as ${e.name}, +8% health`]),
].map(([id, name, text]) => ({ id, name, text })), gearById = Object.fromEntries(GEAR.map(g => [g.id, g])), PLAIN = GEAR.filter(g => g.id[2] !== '-'), BADGE = GEAR.filter(g => g.id[2] === '-');

const ARENAS = [
  { id: 'gym', name: 'School gym', text: 'No tricks. The better team wins.' }, { id: 'rain', name: 'Rooftop in the rain', text: 'Everyone gains energy 35% faster.' }, { id: 'glass', name: 'Glass bridge', text: 'Everyone has 25% less health.' },
  { id: 'crowd', name: 'Sold-out stadium', text: 'Specials do 30% more.' }, { id: 'fog', name: 'Foggy shrine', text: 'Far fighters cannot shoot over the front row.' }, { id: 'neon', name: 'Night crossing', text: 'Everyone attacks 25% faster.' }, { id: 'ruin', name: 'Broken temple', text: 'Healing works at half strength.' },
  { id: 'train', name: 'Roof of the night train', text: 'Every 10 s the train brakes and everyone slides one place to the right.' }, { id: 'snow', name: 'Snow peak', text: 'Stuns last 50% longer.' }, { id: 'lantern', name: 'Lantern festival', text: 'Chains stay open 1 second longer and combos hit 40% harder.' },
], arenaById = Object.fromEntries(ARENAS.map(a => [a.id, a]));

// Two chained specials of different elements set off a team attack, once each per fight. Order does not matter.
const COMBOS = {
  'fire+bolt': ['Flashpoint', 'Hits every enemy'], 'fire+tide': ['Steam Burst', 'Every enemy loses 15% attack'], 'fire+wind': ['Wildfire', 'Every enemy burns hard'], 'fire+dark': ['Black Flame', 'A huge hit on the weakest enemy'], 'fire+iron': ['Forge Heart', 'The team gains 15% attack'],
  'bolt+tide': ['Live Water', 'Stuns every enemy for a second'], 'bolt+wind': ['Thunderhead', 'The team attacks 15% faster'], 'bolt+dark': ['Blackout', 'Every enemy loses 35 energy'], 'bolt+iron': ['Railgun', 'Pierces the strongest column'],
  'tide+wind': ['Monsoon', 'Heals the team for 10%'], 'tide+dark': ['Undertow', 'Drags a back row enemy forward and hits them hard'], 'tide+iron': ['Harbor Wall', 'Shields the team'], 'wind+dark': ['Vanish', 'Every teammate dodges one more hit'], 'wind+iron': ['Blade Storm', 'Cuts the whole front row'], 'dark+iron': ['Last Rites', 'Any enemy under 20% health falls'],
};
const comboOf = (a, b) => COMBOS[a + '+' + b] ? a + '+' + b : COMBOS[b + '+' + a] ? b + '+' + a : null;
// The captain learns one after winning rounds 2, 4 and 6.
const TECHS = {
  opener: ['First Page', 'The captain starts with a special ready'], stand: ['Never Stay Down', 'The captain gets up once with 50% health'], speech: ['Big Speech', 'The captain\'s special also heals the team for 6%'], bond: ['Two As One', 'Combos are 60% stronger'], limit: ['No Limits', 'The captain can overcharge a special twice as far'], rage: ['Red Mist', 'Under half health, the captain hits 50% harder'],
  cover: ['Behind Me', 'The team takes 10% less damage while the captain stands'], breath: ['Deep Breath', 'The captain gains energy 35% faster'], faces: ['Many Faces', 'The captain counts for every role on the team'], beat: ['Long Beat', 'You get one more second to continue a chain'], encore: ['Encore', 'Each combo can happen twice per fight'], eye: ['Open Eye', 'A counter also deals heavy damage and gives 10 more energy'],
};
const PRIZES = { gold: ['5 more budget', r => { r.gold += 5; }], life: ['1 life back', r => { r.lives = Math.min(maxLives(r), r.lives + 1); }], gear: ['An extra piece of gear', (r, g) => { r.bag.push(g.pick(PLAIN).id); }] };
// Every rank keeps the rules of the ranks before it. All of them also add 3% strength to enemies.
const RANKS = [
  ['Rookie', 'The normal tournament.'], ['Regular', 'Enemies are 3% stronger. They get 3% more with every rank.'], ['Contender', 'Enemy wind-ups are 12% shorter.'], ['Veteran', 'Enemy teams carry one more piece of gear.'],
  ['Ace', 'You earn 1 less budget after every match.'], ['Star', 'Every enemy team has one more second-form fighter.'], ['Champion', 'Leader rules are 40% stronger.'], ['Legend', 'You have only two lives.'],
].map(([name, text]) => ({ name, text }));

/* ---- rival leaders. Their rule works only while they stand (the pack and the feast too). ---- */
const LF = (id, name, el, tr, hp, atk, spd, reach, aim, mv, say, bio, look) => { const f = F('l-' + id, name, el, tr, 4, hp, atk, spd, reach, aim, mv, null, null, say, bio, look); f.leader = true; byId[f.id] = f; };
LF('brasso', 'Coach Brasso', 'iron', 'guard', 1250, 50, .6, 'melee', 'front', ['Whistle Drill', { shield: .12, who: 'team', x: 1.4 }], 'Formation! Hold it! HOLD IT!', 'Has lost his voice and does not know it.', 'mohawk white narrow bushy s5 tracksuit red cream shield cap banner heavy gears moustache arms');
LF('mei', 'Mei of the Two Doors', 'wind', 'trick', 880, 65, 1, 'far', 'back', ['Revolving Door', { x: 1.3, shape: 'row', slow: .15 }], 'In front? Behind? Yes.', 'Grew up in a theater with a turning stage.', 'buns plum cat cocky s2 kimono teal gold fan fox scarf slim leaves none dance');
LF('volkov', 'Maestro Volkov', 'bolt', 'mentor', 900, 66, .85, 'far', 'strong', ['Full Orchestra', { x: 1.2, shape: 'all' }], 'And... together!', 'Conducts storms on weekends.', 'flame grey sharp bushy s1 suit ink red spear glasses cape tall sparks moustache point');
LF('vesper', 'Countess Vesper', 'dark', 'rival', 840, 66, .85, 'melee', 'weak', ['Red Toast', { x: 3.2, leech: .5, aim: 'weak' }], 'Do stay for dinner.', 'Her dinner parties get smaller every hour.', 'long red sleepy thin ash robe red ink rapier crown cape tall smoke fangs bow');
LF('cass', 'Furnace Cass', 'fire', 'beast', 980, 60, .8, 'melee', 'front', ['Open the Oven', { x: 1.7, shape: 'row', burn: true }], 'Too hot in front? Stand somewhere else.', 'Lives in the boiler room. Likes it there.', 'sidecut orange cat angry s7 overalls ink red hammer goggles none heavy flame paint laugh');
LF('tidemar', 'Old King Tidemar', 'tide', 'mentor', 960, 58, .7, 'far', 'front', ['Royal Flood', { x: 1.7, shape: 'column', drain: 25 }], 'The sea does not ask where you stood.', 'His kingdom is under the pier.', 'mane teal kind bushy s6 armor teal gold spear crown shell giant bubbles beard sit');
LF('jinx', 'Jack Twice', 'iron', 'trick', 860, 62, .95, 'far', 'charged', ['Borrowed Trick', { x: 2.4 }], 'Nice move. Is it hard? It looks easy.', 'Never had an idea of his own. Never needed one.', 'bob red cocky-eyes cocky s2 suit gold ink cards mask none slim stars paint laugh'.replace('cocky-eyes', 'narrow'));
LF('ulla', 'Pack Mother Ulla', 'wind', 'beast', 950, 56, .9, 'melee', 'front', ['Call the Pack', { haste: .15, pow: .12, who: 'team' }], 'Touch one of mine. Go on.', 'Raised nineteen champions and four actual wolves.', 'braid white cat thick s4 furs cream brown axe ears tail tall feathers scar arms');
LF('kuro', 'Ryker', 'bolt', 'rival', 780, 60, .95, 'melee', 'strong', ['Dead Heat', { x: 3.6, aim: 'strong' }], 'You and me. Everyone else is scenery.', 'Your oldest rival. He says you started it.', 'spikes grey sharp cocky s4 coat navy red twin eyepatch swords average sparks bandage back');
const LEADERS = [
  { id: 'brasso', rule: 'wall', short: 'New shields', title: 'The Wall Coach', text: 'Every 7 s his front row gets a new shield.', hint: 'Reach the back row, or drag it forward.', arena: 'gym' }, { id: 'mei', rule: 'swap', short: 'Rows swap', title: 'The Turning Stage', text: 'Every 8 s her front and back rows trade places.', hint: 'Watch who comes forward, then strike.', arena: 'lantern' },
  { id: 'volkov', rule: 'baton', short: 'All wind up', title: 'The Conductor', text: 'When he winds up, every teammate with 60 energy winds up with him.', hint: 'Save a stun or a brace for his signal.', arena: 'crowd' }, { id: 'vesper', rule: 'feast', short: 'They feast', title: 'The Hungry Countess', text: 'Each time one of yours falls, her whole team heals 25%.', hint: 'Keep everyone standing, or beat her first.', arena: 'ruin' },
  { id: 'cass', rule: 'floor', short: 'Hot floor', title: 'The Boiler Queen', text: 'The floor under your front row burns.', hint: 'Keep your front row small and sturdy.', arena: 'neon' }, { id: 'tidemar', rule: 'wave', short: 'Wave hits', title: 'The Pier King', text: 'Every 7 s a wave hits one column of yours and swaps its rows.', hint: 'Pick fighters who can stand in either row.', arena: 'rain' },
  { id: 'jinx', rule: 'copy', short: 'Copies you', title: 'The Copycat', text: 'He uses the last special you used, 30% stronger.', hint: 'Mind which special you use last.', arena: 'fog' }, { id: 'ulla', rule: 'pack', short: 'Pack rage', title: 'The Pack', text: 'Each time one of hers falls, the others gain 15% attack and speed.', hint: 'Hurt them evenly, then finish them together.', arena: 'snow' },
  { id: 'kuro', rule: 'duel', short: 'Hunts captain', title: 'Your Rival', text: 'His whole team hunts your captain and deals 20% more to them.', hint: 'Put a Guardian in front of your captain.', arena: 'train', rival: true, won: 'You beat me once. I trained. My team starts with 25 energy.', lost: 'You again? I brought my spare gloves.' },
  { id: 'dark', rule: 'mirror', short: 'Mirrors you', title: 'The Dark Mirror', text: 'Your two best fighters stand with it. When your captain uses a special, its own is ready at once.', hint: 'Hold a stun for right after your captain\'s special.', arena: 'crowd', last: true },
].map(l => ({ ...l, fighter: l.id === 'dark' ? 'dark' : 'l-' + l.id, get name() { return byId[this.fighter].name; }, get say() { return byId[this.fighter].say; } })), leaderById = Object.fromEntries(LEADERS.map(l => [l.id, l]));

const FORM = [0, 1, 1.75, 2.9], WINS = 8, LIVES = 3, ROLL = 1, SHOP = 5, BENCH = 4, CHAIN = 1.6, OVER = 150, POWER = [.75, .97, 1.13, 1.36, 1.44, 1.48, 1.58, 1.71];
const maxLives = run => run.rank >= 7 ? 2 : LIVES, teamSize = round => Math.min(5, 3 + Math.floor((round - 1) / 2)), income = (round, rank = 0) => (round === 1 ? 6 : 7 + Math.floor(round / 2)) - (rank >= 4 && round > 1 ? 1 : 0);
const sellFor = u => u.id === 'cap' ? 0 : Math.max(1, byId[u.id].cost * [0, 1, 2, 4][u.form] - 1);
function rng(n) { let a = n >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.pick = x => x[Math.floor(f() * x.length)]; return f; }
const isBadge = g => g && g[2] === '-';

function bonuses(team, tech = []) {
  const seen = {}, out = {}; team.filter(Boolean).forEach(u => { const f = byId[u.id], s = new Set([f.el, f.tr]); if (isBadge(u.gear)) s.add(u.gear.slice(3)); s.forEach(k => (seen[k] ||= new Set()).add(u.id)); });
  if (tech.includes('faces') && team.some(u => u && u.id === 'cap')) for (const k in seen) if (TROPES[k]) seen[k].add('cap');
  for (const k in seen) { const g = ELEMENTS[k] || TROPES[k], n = seen[k].size; out[k] = { n, lv: n >= g.at[1] ? 2 : n >= g.at[0] ? 1 : 0 }; } return out;
}
// A unit with its path applied.
function build(u) { const f = byId[u.id], p = u.form >= 2 && u.path != null ? f.paths[u.path] : null; return { f, pas: p && p.pas || null, move: p && p.move ? p.full ||= over(f.move, p.move) : f.move }; }

/* ---- one fight ---- */
const HIT = .36, BIG = .58, GAIN = 11, PAIN = 4; // how hard normal hits and specials land, energy for hitting and for being hit
function Fight(mine, theirs, power = 1, arena = 'gym', opts = {}) {
  const A = this, U = [], D = .05, tech = opts.tech || [], T = k => tech.includes(k), MD = opts.mods || {}, PK = opts.perk || {}, rule = opts.rule || null, rank = opts.rank || 0, big = rank >= 6 ? 1.4 : 1, RUSH = opts.rush || 40, STEEP = opts.rush ? 3 : 8;
  const B = [bonuses(mine, tech), bonuses(theirs)], lv = (s, k) => B[s][k] ? B[s][k].lv : 0, used = {}, LINK = CHAIN + (T('beat') ? 1 : 0) + (MD.link || 0) + (arena === 'lantern' ? 1 : 0), CB = (arena === 'lantern' ? 1.4 : 1) * (MD.combo || 1);
  let log = [], t = 0, sec = 0, tick = 0, wave = 0, slide = 0, rushed = false, ended = false, windGap = [0, 0], lastMine = null; const chain = [{ n: 0, t: -9 }, { n: 0, t: -9 }], echo = [];
  const every = { wall: 7, swap: 8, wave: 7 }[rule] || 0;
  A.auto = !!opts.auto; A.units = U; A.best = 0; A.combos = []; A.counters = 0; A.braces = 0; A.focused = null; A.time = 0; A.arena = arena;
  [[mine, opts.power0 || 1], [theirs, power]].forEach(([team, pw], side) => team.map((u, i) => u && { ...u, slot: u.slot == null || team.length === 6 ? i : u.slot }).filter(Boolean).sort((a, b) => a.slot - b.slot).forEach((u, i) => {
    const { f, move, pas } = build(u), G = u.gear || null, cp = u.id === 'cap' && !side, plus = u.plus || {}, m = FORM[u.form] * pw, bo = lv(side, 'bolt'), wi = lv(side, 'wind'), gu = lv(side, 'guard');
    const mem = x => f.el === x || f.tr === x || cp && T('faces') && !!TROPES[x] || isBadge(G) && G.slice(3) === x;
    const hp = Math.round(f.hp * m * (1 + (plus.hp || 0) + (side ? 0 : PK.hp || 0)) * (f.leader ? 1.25 : 1) * (opts.health || 1) * (G === 'belt' ? 1.25 : isBadge(G) ? 1.08 : G === 'boots' || G === 'cloak' ? 1.12 : 1) * (pas === 'tough' ? 1.25 : 1) * (arena === 'glass' ? .75 : 1));
    let sh = (gu === 2 ? .4 : gu && u.slot < 3 ? .2 : 0) + (G === 'plate' ? .3 : 0) + (pas === 'shield' ? .25 : 0) + (!side && u.slot < 3 ? MD.shield || 0 : 0);
    U.push({ n: U.length, side, slot: u.slot, f, id: u.id, form: u.form, gear: G, path: u.path == null ? null : u.path, pas, mem, move, move2: cp && u.second ? MOVES[u.second] : null, mod: cp ? f.mod : null, leader: !!f.leader, max: hp, hp, sh: sh * hp,
      atk: f.atk * m * (1 + (plus.atk || 0) + (side ? 0 : PK.atk || 0)) * (G === 'wraps' ? 1.22 : 1) * (pas === 'strong' ? 1.2 : 1), spd: f.spd * (1 + (plus.spd || 0)) * (bo === 2 ? 1.35 : bo && mem('bolt') ? 1.35 : 1) * (G === 'shoes' ? 1.25 : 1) * (pas === 'quick' ? 1.2 : 1) * (arena === 'neon' ? 1.25 : 1) * (side ? 1 - (MD.foeSlow || 0) : 1 + (MD.haste || 0)),
      cd: .5 + i * .13 + side * .05, en: Math.min(100, (cp && T('opener') ? 100 : 0) + [0, 30, 50][lv(side, 'mentor')] + (G === 'pill' ? 60 : 0) + (pas === 'ready' ? 60 : 0) + (side ? opts.foeEnergy || 0 : MD.energy || 0) + (opts.energy || 0)), dodge: (wi === 2 ? 4 : wi && mem('wind') ? 2 : 0) + (G === 'cloak' ? 6 : 0) + (pas === 'dodge' ? 3 : 0),
      stun: 0, wind: 0, windMax: 0, target: -1, alt: false, burn: [], pow: 1, haste: 1, taunt: 0, braced: false, hit: 9, dmg: 0, healed: 0, up: [G === 'phoenix' ? .3 : 0, pas === 'rise' ? .35 : 0, cp && T('stand') ? .5 : 0].filter(Boolean), mark: side && f.leader && MD.mark ? 1 + MD.mark : 1 });
  }));
  const live = s => U.filter(u => u.side === s && u.hp > 0), alive = u => u && u.hp > 0, put = (...a) => { a.unshift(Math.round(t * 100) / 100); log.push(a); }, over_ = () => { let a = 0, b = 0; for (let i = 0; i < U.length; i++) if (U[i].hp > 0) { if (U[i].side) b = 1; else a = 1; } return !a || !b; }, col = u => u.slot % 3, row = u => u.slot < 3 ? 0 : 1;
  const boss = () => { for (let i = 0; i < U.length; i++) if (U[i].leader && U[i].side) return U[i].hp > 0 ? U[i] : null; return null; }, ruleOn = k => rule === k && boss(), at = (s, slot) => U.find(u => u.side === s && u.slot === slot && u.hp > 0);
  const open = e => row(e) === 0 || !at(e.side, e.slot - 3), top = u => u.id === 'cap' && !u.side && T('limit') ? 200 : OVER, cost = u => u.mod === 'quick' ? 80 : 100;
  const gain = (u, n) => { if (alive(u)) u.en = Math.max(0, Math.min(top(u), u.en + n * (u.id === 'cap' && !u.side && T('breath') ? 1.35 : 1) * [1, .8, .62][lv(1 - u.side, 'trick')] * (u.gear === 'radio' ? 1.3 : 1) * (u.pas === 'charge' ? 1.25 : 1) * (arena === 'rain' ? 1.35 : 1) * (u.en >= 100 ? .8 : 1))); };
  const flag = u => U.some(q => q !== u && q.side === u.side && q.hp > 0 && q.gear === 'flag' && near(q, u)) ? 1.15 : 1, near = (q, u) => row(q) === row(u) && Math.abs(col(q) - col(u)) === 1 || col(q) === col(u) && row(q) === 0 && row(u) === 1;
  const rushK = () => { const k = Math.max(0, t - RUSH) / STEEP; return 1 + k + (opts.rush ? k * k / 3 : 0); }; // the rush: everyone hits harder every second
  const might = u => u.atk * u.pow * flag(u) * (u.id === 'cap' && !u.side && T('rage') && u.hp < u.max / 2 ? 1.5 : 1) * rushK();
  const heal = (u, n, show) => { if (!alive(u)) return; const k = Math.min(u.max - u.hp, n * (arena === 'ruin' ? .5 : 1)); u.hp += k; u.healed += k; if (show && k >= 1) put('heal', u.n, Math.round(k)); };
  const pickBy = (l, fn) => l.reduce((a, b) => fn(b) > fn(a) + 1e-9 ? b : a), solid = u => u.gear === 'boots';

  function fall(u) {
    u.wind = 0; if (u.up.length) { const back = u.up.shift(); u.hp = u.max * back; u.burn = []; put('rise', u.n); return; }
    u.hp = 0; put('fall', u.n); if (A.focused === u.n) { A.focused = null; put('focus', -1); }
    const b = lv(u.side, 'hero'); if (b) { const up = live(u.side).filter(x => x.mem('hero')); up.forEach(x => { heal(x, x.max * [0, .15, .2][b]); x.pow = Math.min(3, x.pow * (1 + [0, .25, .35][b])); }); if (up.length) put('bond', up.map(x => x.n)); }
    live(u.side).forEach(x => { if (x.pas === 'grudge') { x.pow = Math.min(3, x.pow * 1.25); put('buff', x.n, 'Stronger'); } });
    if (u.side && rule === 'pack' && live(1).length) { const l = boss(); if (l) { live(1).forEach(x => { x.pow = Math.min(3, x.pow + .15 * big); x.haste = Math.min(2.2, x.haste + .15 * big); }); put('rule', l.n, 'pack'); } }
    if (!u.side && ruleOn('feast')) { put('rule', boss().n, 'feast'); live(1).forEach(x => heal(x, x.max * .25 * big, true)); }
  }
  function hurt(a, u, n, kind) {
    if (!alive(u) || n <= 0) return false;
    if (a && kind !== 'thorn' && u.dodge > 0) { u.dodge--; put('dodge', u.n); return false; }
    if (a) {
      const k = a.mem('rival') ? lv(a.side, 'rival') : 0; if (k === 2) n *= 1.45; else if (k && (u.atk * u.pow > a.atk * a.pow || u.hp > a.hp)) n *= 1.3; if ((a.gear === 'axe' || a.pas === 'reaper') && u.hp < u.max * .3) n *= 2; if (a.mem('beast') && lv(a.side, 'beast') === 2 && a.hp < a.max / 2 && kind === 'hit') n *= 1.5;
      if (a.side && rule === 'duel' && u.id === 'cap' && boss()) n *= 1 + .2 * big; n *= u.mark;
      if (row(u) === 1) { const g = at(u.side, u.slot - 3); if (g && g.mem('guard')) n *= .55; } if (U.some(q => q.pas === 'cover' && q.side === u.side && q !== u && q.hp > 0 && near(q, u))) n *= .85;
    }
    const ir = lv(u.side, 'iron'); if (ir === 2) n *= .85; else if (ir && u.mem('iron')) n *= .84; if (!u.side && T('cover') && U.some(q => q.id === 'cap' && !q.side && q.hp > 0)) n *= .9;
    const s = Math.min(u.sh, n); u.sh -= s; u.hp -= n - s; u.hit = 0; put('hit', a ? a.n : -1, u.n, Math.max(1, Math.round(n)), kind, Math.round(s));
    if (a) {
      a.dmg += n; const l = lv(a.side, 'dark'), le = (l === 2 ? .25 : l && a.mem('dark') ? .2 : 0) + (a.gear === 'fangs' ? .2 : 0) + (a.pas === 'leech' ? .2 : 0); if (le) heal(a, n * le);
      if (kind !== 'thorn') { const b = lv(a.side, 'fire'); if (b === 2 || b && a.mem('fire') || a.gear === 'oil' || a.pas === 'burn' && kind === 'hit') burn(a, u, a.gear === 'oil' && !b ? .7 : 1); gain(u, PAIN); const th = (u.gear === 'thorns' ? .3 : 0) + (u.pas === 'thorns' ? .2 : 0); if (th && a.hp > 0) hurt(u, a, n * th, 'thorn'); }
    }
    if (u.hp <= 0) fall(u); return true;
  }
  const burn = (a, u, k) => { if (alive(u) && u.burn.length < 3) u.burn.push({ left: 3, n: Math.min(u.max * .035, a.atk * .27) * k / 3 }); };
  // Who a normal attack goes to.
  function pick(u, how) {
    const e = live(1 - u.side); if (!e.length) return null; const tn = e.find(q => q.taunt > 0); if (tn) return tn;
    const jump = u.gear === 'scope' || u.pas === 'jump', far = jump || u.f.reach === 'far' && arena !== 'fog', can = far ? e : e.filter(open), F0 = u.side ? (ruleOn('duel') ? U.find(q => q.id === 'cap' && !q.side && q.hp > 0) : null) : A.focused != null ? U[A.focused] : null;
    if (alive(F0)) { if (far || open(F0)) return F0; return at(F0.side, F0.slot - 3) || F0; }
    if (jump) how = 'weak'; return choose(u, can, how);
  }
  const choose = (u, l, how) => { const d = e => Math.abs(col(e) - col(u)) + row(e) * .9; return !l.length ? null : how === 'back' ? pickBy(l, e => row(e) * 10 - Math.abs(col(e) - col(u))) : how === 'weak' ? pickBy(l, e => -e.hp) : how === 'strong' ? pickBy(l, e => e.atk * e.pow) : how === 'charged' ? pickBy(l, e => e.wind > 0 ? 300 - e.wind : e.en) : pickBy(l, e => -d(e)); };
  const aimSpecial = (u, m) => { const e = live(1 - u.side), tn = e.find(q => q.taunt > 0), F0 = !u.side && A.focused != null ? U[A.focused] : null; return !e.length ? null : tn && u.side ? tn : alive(F0) ? F0 : u.side && ruleOn('duel') && m.shape === 'one' ? U.find(q => q.id === 'cap' && !q.side && q.hp > 0) || choose(u, e, m.aim) : m.aim === 'front' ? choose(u, e.filter(open), 'front') : choose(u, e, m.aim); };
  const touch = (m, e) => { if (!e || m.shape === 'none') return []; const l = live(e.side); return m.shape === 'all' ? l : m.shape === 'row' ? l.filter(q => row(q) === row(e)) : m.shape === 'column' ? l.filter(q => col(q) === col(e)) : m.shape === 'near' ? l.filter(q => q === e || row(q) === row(e) && Math.abs(col(q) - col(e)) === 1) : [e]; };
  const pals = (u, m, e) => { const l = live(u.side); return m.who === 'self' ? [u] : m.who === 'ally' ? [alive(e) && e.side === u.side ? e : pickBy(l, q => 1 - q.hp / q.max)] : m.who === 'front' ? l.filter(q => row(q) === 0) : m.who === 'back' ? l.filter(q => row(q) === 1) : m.who === 'team' ? l : []; };
  const shove = (u, to) => { const o = U.find(q => q.side === u.side && q.slot === to && q.hp > 0), from = u.slot; if (o && solid(o)) return; u.slot = to; put('shift', u.n, to); if (o && o !== u) { o.slot = from; put('shift', o.n, from); } };
  function stun(a, u, s, soft) { if (!alive(u) || solid(u)) { if (solid(u) && u.wind > 0) counter(a, u); return; } if (arena === 'snow') s *= 1.5; if (u.wind > 0) counter(a, u); u.stun = Math.max(u.stun, s); put('stun', u.n, +u.stun.toFixed(2)); }
  function counter(a, u) {
    if (!(u.wind > 0)) return; u.wind = 0; u.windMax = 0; u.en = 0; u.braced = false; put('counter', a.n, u.n); if (!solid(u)) u.stun = Math.max(u.stun, 1.2);
    if (!a.side) A.counters++; const ex = !a.side && T('eye'); live(a.side).forEach(q => gain(q, (q === a ? 30 : 12) + (ex ? 10 : 0))); if (ex) hurt(a, u, might(a) * 2.5 * BIG, 'big');
  }
  function combo(u, v) {
    const key = u && comboOf(u.f.el, v.f.el); if (!key || (used[key] || 0) >= (T('encore') ? 2 : 1)) return; const foes = live(1), us = live(0); if (!foes.length) return;
    used[key] = (used[key] || 0) + 1; A.combos.push(key); const z = (T('bond') ? 1.6 : 1) * CB, p = (might(u) + might(v)) / 2 * z * BIG; put('combo', v.n, u.n, COMBOS[key][0], key); const buff = (l, w, fn) => l.forEach(q => { fn(q); put('buff', q.n, w); }), hit = (e, k) => hurt(v, e, p * k, 'big'), weak = () => pickBy(foes, e => -e.hp);
    if (key === 'fire+bolt') foes.forEach(e => hit(e, 1)); if (key === 'fire+tide') buff(foes, 'Weaker', q => { q.pow = Math.max(.4, q.pow - .15 * z); }); if (key === 'fire+wind') buff(foes, 'Burning', q => { q.burn.push({ left: 4, n: p * .4 }); }); if (key === 'fire+dark') hit(weak(), 3); if (key === 'fire+iron') buff(us, 'Stronger', q => { q.pow = Math.min(3, q.pow + .15 * z); });
    if (key === 'bolt+tide') foes.forEach(q => stun(v, q, 1 * z)); if (key === 'bolt+wind') buff(us, 'Faster', q => { q.haste = Math.min(2.2, q.haste + .15 * z); }); if (key === 'bolt+dark') buff(foes, 'Drained', q => { q.en = Math.max(0, q.en - 35 * z); }); if (key === 'bolt+iron') { const s = pickBy(foes, e => e.atk * e.pow); touch({ shape: 'column' }, s).forEach(e => hit(e, 2.2)); }
    if (key === 'tide+wind') us.forEach(q => heal(q, q.max * .1 * z, true)); if (key === 'tide+dark') { const e = foes.find(q => row(q) === 1) || foes[0]; hit(e, 2.4); if (alive(e) && row(e) === 1 && !solid(e)) shove(e, e.slot - 3); } if (key === 'tide+iron') buff(us, 'Shield', q => { q.sh += q.max * .12 * z; }); if (key === 'wind+dark') buff(us, 'Dodge up', q => { q.dodge += z > 1.5 ? 2 : 1; }); if (key === 'wind+iron') (foes.some(e => row(e) === 0) ? foes.filter(e => row(e) === 0) : foes).forEach(e => hit(e, 1.5));
    if (key === 'dark+iron') foes.forEach(e => { if (e.hp < e.max * .2 * z) { e.up = []; e.dodge = 0; hurt(v, e, (e.hp + e.sh) * 4, 'big'); } else hit(e, .5); });
  }
  // Applies a move. e is the target, x the strength.
  function apply(u, m, e, x, half, again) {
    const cap = u.mod, p = might(u) * BIG * x * half, soft = (again ? x : 1 + (x - 1) * .6) * half * (cap === 'wide' && !m.x ? 1.25 : 1), foes = touch(m, e && e.side !== u.side ? e : aimSpecial(u, m)), main = foes.includes(e) ? e : foes[0], us = pals(u, m, e), br = m.breaks || u.gear === 'horn' || cap === 'breaker', buff = (l, w, fn) => l.forEach(q => { if (alive(q)) { fn(q); put('buff', q.n, w); } });
    let dealt = 0; for (const q of foes) {
      if (!alive(q)) continue; if (m.sec) stun(u, q, m.sec * (half < 1 ? .5 : Math.min(1.4, soft))); if (br) counter(u, q); if (m.x) { const k = m.x * (m.kill && q.hp < q.max * .3 ? 2 : 1); if (hurt(u, q, p * k, 'big')) dealt += p * k; }
      if (!alive(q)) continue; if (m.burn) burn(u, q, 1.4 * half * (again ? x : 1)); if (m.drain) { q.en = Math.max(0, q.en - m.drain * soft); put('buff', q.n, 'Drained'); } if (m.weak) { q.pow = Math.max(.4, q.pow - m.weak * soft); put('buff', q.n, 'Weaker'); } if (m.slow) { q.haste = Math.max(.5, q.haste - m.slow * soft); put('buff', q.n, 'Slower'); }
    }
    if (m.pull && !again) for (const q of foes.sort((a, b) => row(b) - row(a)).filter((q, i, l) => l.findIndex(z => col(z) === col(q)) === i)) if (alive(q) && !solid(q)) shove(q, row(q) ? q.slot - 3 : q.slot + 3);
    if (m.leech && dealt) heal(u, Math.min(dealt * m.leech, u.max * .35), true); if (m.mend) heal(u, u.max * m.mend * soft, true); if (m.heal) us.forEach(q => heal(q, q.max * m.heal * soft, true)); if (m.shield) buff(us, 'Shield', q => { q.sh = Math.min(q.max * .8, q.sh + u.max * m.shield * soft); });
    if (m.en) buff(us.filter(q => q !== u), 'Energy', q => gain(q, m.en * soft)); if (m.dodge) buff(us, 'Dodge up', q => { q.dodge += again ? 0 : m.dodge + (x > 1.7 ? 1 : 0); }); if (m.haste) buff(us, 'Faster', q => { q.haste = Math.min(2.2, q.haste + m.haste * soft); }); if (m.pow) buff(us, 'Stronger', q => { q.pow = Math.min(3, q.pow + m.pow * soft); }); if (m.taunt) buff([u], 'Taunt', q => { q.taunt = m.taunt * soft; });
    if (cap === 'wide' && m.x && main) live(main.side).filter(q => !foes.includes(q) && Math.abs(col(q) - col(main)) + Math.abs(row(q) - row(main)) === 1).forEach(q => hurt(u, q, p * m.x / 3, 'big'));
    if (cap === 'breaker' && !foes.length) { const d = A.danger(); if (d) counter(u, d); } if (cap === 'scorch') (foes.length ? foes : [choose(u, live(1 - u.side), 'front')]).forEach(q => q && burn(u, q, 1.4)); if (cap === 'thirst') heal(u, u.max * .09, true);
  }
  function special(u, target, second) {
    const c = chain[u.side], own = second && u.move2 ? u.move2 : u.move, m = u.leader && rule === 'copy' && lastMine ? lastMine : own; c.n = !u.side && !A.auto && t - c.t <= LINK ? c.n + 1 : 1; c.t = t; const before = c.n > 1 ? c.who : null; c.who = u; const copied = m !== own ? 1.3 : 1; if (!u.side) { A.best = Math.max(A.best, c.n); lastMine = m; }
    const x = Math.max(1, Math.min(top(u), u.en) / 100) * (1 + .15 * (c.n - 1)) * (u.gear === 'bomb' ? 1.25 : u.gear === 'horn' ? 1.15 : 1) * (arena === 'crowd' ? 1.3 : 1) * copied * (u.windMax ? 1.25 : 1), half = u.braced ? .5 : 1; let e = alive(target) ? target : null; if (!e || m.who !== 'ally' && e.side === u.side) e = aimSpecial(u, m);
    u.en = 0; u.windMax = 0; u.braced = false; if (c.n > 1) put('link', u.n, c.n); put('move', u.n, m.name, c.n, +x.toFixed(2), e ? e.n : -1, m.kind, !!second); apply(u, m, e, x, half); if (u.mod === 'echo') echo.push({ u, m, e, x: x * .3, at: t + .6 });
    const whistle = (u.gear === 'whistle' ? 12 : 0) + (u.pas === 'cheer' ? 12 : 0); if (whistle) live(u.side).forEach(q => { if (q !== u) gain(q, whistle); }); if (u.id === 'cap' && !u.side) { if (T('speech')) live(0).forEach(q => heal(q, q.max * .06, true)); const l = ruleOn('mirror'); if (l && l.wind <= 0) { l.en = 100; put('rule', l.n, 'mirror'); } }
    if (before && !u.side) combo(before, u);
  }
  function startWind(u, quick) { const m = u.move, e = aimSpecial(u, m), w = (m.x && m.shape !== 'one' ? 1.55 : m.sec ? 1.15 : m.x ? 1.3 : 1.1) * (1 - Math.min(.3, (rank >= 2 && u.side ? .12 : 0))); u.wind = u.windMax = Math.max(.9, w); u.target = e ? e.n : -1; u.braced = false; put('wind', u.n, +u.wind.toFixed(2), u.target, u.leader && rule === 'copy' && lastMine ? lastMine.name : m.name); windGap[u.side] = .7; if (u.side && u.leader && rule === 'baton' && !quick) { const l = live(1).filter(q => q !== u && q.wind <= 0 && q.stun <= 0 && q.en >= (rank >= 6 ? 45 : 60)); if (l.length) put('rule', u.n, 'baton'); l.forEach(q => startWind(q, true)); } }
  A.danger = () => { const l = U.filter(u => u.side && u.hp > 0 && u.wind > 0); return l.length ? pickBy(l, u => -u.wind) : null; };
  A.ready = n => { const u = U[n]; return !!u && u.hp > 0 && u.en >= cost(u) && u.stun <= 0; };
  A.canBrace = n => { const u = U[n], d = A.danger(); return !!u && !u.side && u.hp > 0 && u.stun <= 0 && u.mem('guard') && u.en >= 40 && !!d && !d.braced; };
  A.canCounter = n => A.ready(n) && !!A.danger() && !!(U[n].move.breaks || U[n].move.sec || U[n].gear === 'horn' || U[n].mod === 'breaker');
  const brace = u => { const d = A.danger(); d.braced = true; A.braces++; put('brace', u.n, d.n); };
  A.cast = (n, targetN = null, second = false) => { log = []; if (ended || over_()) return log; const u = U[n]; if (!u || u.side) return log; const e = targetN == null ? null : U[targetN]; if (A.ready(n)) { if (A.canBrace(n)) brace(u); special(u, e, second); } else if (A.canBrace(n)) { u.en -= 40; brace(u); } finish(); return log; };
  A.focus = n => { log = []; const u = n == null ? null : U[n]; A.focused = u && u.side && u.hp > 0 ? n : null; put('focus', A.focused == null ? -1 : n); return log; };
  A.aims = (n, targetN = null, second = false) => { const u = U[n]; if (!u) return []; const m = second && u.move2 ? u.move2 : u.move, e = targetN != null && alive(U[targetN]) ? U[targetN] : null, foe = e && e.side !== u.side ? e : aimSpecial(u, m); return [...touch(m, foe), ...(m.who !== 'none' ? pals(u, m, e) : [])].map(q => q.n); };
  A.chain = side => ({ n: chain[side].n, left: Math.max(0, LINK - (t - chain[side].t)), who: chain[side].who || null });
  A.next = n => { const c = A.chain(0), k = !A.auto && c.n && c.left > 0 && c.who && U[n] && comboOf(c.who.f.el, U[n].f.el); return k && (used[k] || 0) < (T('encore') ? 2 : 1) ? k : null; };
  function pulse() {
    const l = boss(); if (!l) return; if (rule === 'wall') { put('rule', l.n, 'wall'); live(1).filter(q => row(q) === 0).forEach(q => { q.sh = Math.min(q.max * .5, q.sh + q.max * .1 * big); put('buff', q.n, 'Shield'); }); }
    if (rule === 'swap') { put('rule', l.n, 'swap'); live(1).forEach(q => { q.slot = (q.slot + 3) % 6; put('shift', q.n, q.slot); }); }
    if (rule === 'wave') { for (let i = 0; i < 3 && !live(0).some(q => col(q) === wave % 3); i++) wave++; const c = wave++ % 3; put('rule', l.n, 'wave'); live(0).filter(q => col(q) === c).forEach(q => hurt(null, q, q.max * .07 * big, 'floor')); const l0 = live(0).filter(q => col(q) === c); if (!l0.some(solid)) l0.forEach(q => { q.slot = (q.slot + 3) % 6; put('shift', q.n, q.slot); }); }
  }
  function finish() { if (!ended && (over_() || t >= 90)) { ended = true; A.rule.left = null; put('over', A.win() ? 0 : 1); } }
  A.rule = { id: rule, short: rule ? LEADERS.find(l => l.rule === rule).short : '', left: every || null };
  A.step = () => {
    log = []; if (ended) return log; t += D; sec += D; A.time = t; windGap[0] -= D; windGap[1] -= D; if (!rushed && t >= RUSH) { rushed = true; put('rush'); }
    if (every && boss()) { tick += D; if (tick >= every - 1e-9) { tick = 0; pulse(); } A.rule.left = every - tick; } else if (every) A.rule.left = null;
    if (arena === 'train') { slide += D; if (slide >= 10 - 1e-9) { slide = 0; U.filter(q => q.hp > 0).forEach(q => { q.slot = (q.slot < 3 ? 0 : 3) + (q.slot + 1) % 3; put('shift', q.n, q.slot); }); } }
    for (let i = echo.length - 1; i >= 0; i--) if (t >= echo[i].at) { const { u, m, e, x } = echo.splice(i, 1)[0]; if (alive(u) && live(1 - u.side).length) { put('echo', u.n, m.name); apply(u, m, alive(e) ? e : aimSpecial(u, m), x, 1, true); } }
    if (sec >= 1 - 1e-9) {
      sec = 0; for (const u of U) { if (!alive(u)) continue; const w = [0, .01, .024][lv(u.side, 'tide')] + (u.pas === 'regen' ? .015 : 0) + (u.gear === 'tea' ? .015 : 0) + (u.side ? 0 : MD.regen || 0); if (w) heal(u, u.max * w); }
      for (const u of U) { if (!alive(u) || !u.burn.length) continue; const n = u.burn.reduce((s, b) => s + b.n, 0); u.burn.forEach(b => b.left--); u.burn = u.burn.filter(b => b.left > 0); hurt(null, u, n, 'burn'); }
      if (ruleOn('floor')) live(0).filter(q => row(q) === 0).forEach(q => hurt(null, q, q.max * .012 * big, 'floor'));
    }
    for (const u of U) {
      if (!alive(u)) continue; u.hit += D; if (u.taunt > 0) u.taunt -= D; if (u.stun > 0) { u.stun = Math.max(0, u.stun - D); continue; } if (over_()) break; const ai = u.side || A.auto;
      if (u.wind > 0) { u.wind -= D; if (!alive(U[u.target]) && u.move.shape !== 'none') { const e = aimSpecial(u, u.move); u.target = e ? e.n : -1; } if (u.wind <= 1e-9) { u.wind = 0; const tn = live(1 - u.side).find(q => q.taunt > 0); special(u, tn && u.move.shape !== 'all' ? tn : U[u.target]); u.cd = Math.max(u.cd, .4); } continue; }
      if (ai && u.en >= cost(u) && (windGap[u.side] <= 0 || u.leader && rule === 'baton')) { startWind(u); continue; }
      const be = u.mem('beast') ? lv(u.side, 'beast') : 0; u.cd -= D * u.haste * (1 + (1 - u.hp / u.max) * [0, .8, 1.1][be]); if (u.cd > 0) continue; u.cd += 1 / u.spd;
      const e = pick(u, u.f.aim); if (!e) continue; u.target = e.n; put('swing', u.n, e.n, u.f.reach); const p = might(u) * HIT * (u.f.reach === 'melee' && row(u) === 1 ? .6 : 1); hurt(u, e, p, 'hit');
      if (u.gear === 'split' || u.pas === 'splash') { const l = live(1 - u.side).filter(z => z !== e); if (l.length) hurt(u, pickBy(l, z => -(Math.abs(col(z) - col(e)) + Math.abs(row(z) - row(e)) * 1.1)), p * (u.pas === 'splash' ? .7 : .6), 'hit'); } gain(u, GAIN);
    }
    finish(); return log;
  };
  A.over = () => ended; A.win = () => live(0).length > 0 && !live(1).length;
}
// Plays a whole fight without a screen. policy(fight) may call cast and focus for your side; without one your side plays by itself.
function simulate(mine, theirs, power, arena, policy, opts) { const f = new Fight(mine, theirs, power, arena, { auto: !policy, ...opts }); while (!f.over()) { if (policy) policy(f); f.step(); } return { win: f.win(), time: f.time, best: f.best, combos: f.combos, counters: f.counters, fight: f }; }

/* ---- the tournament ---- */
// Order of leaders: five different ones, your rival in rounds 3 and 6, the dark mirror last.
function schedule(seed) { const r = rng(seed * 17 + 3), easy = r.pick(['brasso', 'mei', 'cass']), l = LEADERS.slice(0, 8).map(x => x.id).filter(x => x !== easy), o = [easy]; while (o.length < 5) o.push(l.splice(Math.floor(r() * l.length), 1)[0]); return [o[0], o[1], 'kuro', o[2], o[3], 'kuro', o[4], 'dark']; }
const worth = u => (byId[u.id].cost + 1) * FORM[u.form];
// Puts units on the grid in a sensible way: guards and sturdy melee in front, far fighters behind a Guardian.
function formation(units) {
  const cells = Array(6).fill(null), front = u => { const f = byId[u.id]; return (f.tr === 'guard' ? 3000 : 0) + (f.reach === 'melee' ? 1500 : 0) + f.hp; }, l = units.slice().sort((a, b) => front(b) - front(a)), melee = l.filter(u => byId[u.id].reach === 'melee').length, nf = l.length < 2 ? l.length : Math.max(1, Math.min(3, l.length - (melee < l.length ? 1 : 0), Math.max(melee, l.length - 3)));
  const F = [[1], [0, 1], [1, 0, 2]][nf - 1] || [], fr = l.slice(0, nf), bk = l.slice(nf).sort((a, b) => worth(b) - worth(a)); fr.forEach((u, i) => { cells[F[i]] = u; });
  const col = [0, 1, 2].sort((a, b) => (cells[b] ? byId[cells[b].id].tr === 'guard' ? 2 : 1 : 0) - (cells[a] ? byId[cells[a].id].tr === 'guard' ? 2 : 1 : 0)); bk.forEach((u, i) => { cells[3 + col[i]] = u; }); return cells.map((u, i) => u && { ...u, slot: i });
}
function opponent(seed, round, rank = 0, hard = false, run = null) {
  const id = schedule(seed)[round - 1], l = leaderById[id], lf = byId[l.fighter], r = rng(seed * 31 + round * 977 + (hard ? 40009 : 0)), size = teamSize(round), max = round < 3 ? 3 : 4, again = l.rival && round > 3 && run && run.rival && run.rival.met ? run.rival.won ? 'won' : 'lost' : null;
  const el = l.last ? r.pick(Object.keys(ELEMENTS)) : lf.el, tr = l.last ? 'rival' : lf.tr, skip = run ? run.rival && run.rival.avoid || all(run).map(u => u.id) : [], score = f => (f.el === el ? 1 : 0) + (f.tr === tr ? 1 : 0) + r() * 1.3, pool = FIGHTERS.filter(f => f.cost <= max).map(f => [score(f), f]).sort((a, b) => b[0] - a[0]).map(x => x[1]).filter(f => !skip.includes(f.id));
  const lead = { id: l.fighter, form: [1, 1, 1, 2, 2, 2, 3, 3][round - 1], gear: null, path: null }, team = [lead];
  if (l.last && run) [...run.team, ...run.bench].filter(u => u && u.id !== 'cap').sort((a, b) => worth(b) - worth(a)).slice(0, 2).forEach(u => { if (!team.some(x => x.id === u.id)) team.push({ id: u.id, form: Math.max(2, u.form), gear: null, path: u.path == null ? 0 : u.path }); });
  const strong = [0, 0, 1, 1, 2, 2, 3, 3][round - 1] + (rank >= 5 ? 1 : 0); for (const f of pool) { if (team.length >= size) break; if (!team.some(x => x.id === f.id)) { const form = team.length <= strong ? 2 : 1; team.push({ id: f.id, form, gear: null, path: form > 1 ? r() < .5 ? 0 : 1 : null }); } }
  if (!team.some(u => byId[u.id].reach === 'melee')) { const g = pool.find(f => f.tr === 'guard' && !team.some(x => x.id === f.id)); team[team.length - 1] = { ...team[team.length - 1], id: g.id }; }
  const gear = [0, 0, 1, 1, 2, 2, 3, 4][round - 1] + (rank >= 3 ? 1 : 0); for (let i = 0; i < Math.min(gear, team.length); i++) team[i].gear = r.pick(PLAIN).id;
  const mods = run && run.mods || {}; return { leader: id, name: lf.name, title: l.title, rule: l.rule, short: l.short, text: l.text, hint: l.hint, say: again ? l[again] : lf.say, again, round, power: POWER[round - 1] * (1 + rank * .03) * (hard ? 1.13 : 1) * (1 + (mods.foeUp || 0)), energy: again === 'won' ? 25 : 0, hard, arena: round === 1 ? ARENAS[0] : l.last ? arenaById.crowd : r() < .5 ? arenaById[l.arena] : r.pick(ARENAS), team: formation(team) };
}
// The first matches are short: a head start in energy, less health, and the rush comes sooner.
const EARLY = { 1: { energy: 40, health: .78, rush: 25 }, 2: { rush: 28 } };
const foe = run => opponent(run.seed, Math.min(WINS, run.round), run.rank, run.hard, run);
function begin(run, auto) { const o = foe(run), f = new Fight(run.team, o.team, o.power, o.arena.id, { auto, tech: run.tech, mods: run.mods, perk: run.perk, rule: o.rule, rank: run.rank, foeEnergy: o.energy, ...EARLY[run.round] }); f.foe = o; return f; }

const canHard = round => round > 1 && round < WINS, prize = run => { const g = rng(run.seed * 7 + run.round * 53), k = Object.keys(PRIZES).filter(x => x !== 'life' || run.lives < maxLives(run)); return g.pick(k); };
const all = run => [...run.team, ...run.bench].filter(Boolean), cap = run => all(run).find(u => u.id === 'cap'), plus = (u, k, v) => { u.plus = { ...u.plus, [k]: +(((u.plus || {})[k] || 0) + v).toFixed(3) }; };
/* ---- camp: three cards, take one. ok(run, unit) says if it can be used, go(run, unit, rng) does it. ---- */
const CAMP = [
  { id: 'weights', name: 'Heavy bags', text: 'A fighter gains 15% attack for good.', pick: true, go: (r, u) => plus(u, 'atk', .15) },
  { id: 'laps', name: 'Mountain laps', text: 'A fighter gains 18% health for good.', pick: true, go: (r, u) => plus(u, 'hp', .18) },
  { id: 'ropes', name: 'Skipping ropes', text: 'A fighter attacks 14% faster for good.', pick: true, go: (r, u) => plus(u, 'spd', .14) },
  { id: 'mask', name: 'The cursed mask', text: 'A fighter gains 35% attack but loses 15% health for good.', pick: true, ok: (r, u) => !(u && u.plus && u.plus.hp < -.1), go: (r, u) => { plus(u, 'atk', .35); plus(u, 'hp', -.15); } },
  { id: 'spar', name: 'Open sparring', text: 'The whole team gains 5% attack and health for good.', go: r => { r.perk.atk += .05; r.perk.hp += .05; } },
  { id: 'dawn', name: 'Dawn with the captain', text: 'Your captain gains 10% attack and 10% health for good.', go: r => { plus(cap(r), 'atk', .1); plus(cap(r), 'hp', .1); } },
  { id: 'festival', name: 'Festival stalls', text: 'Win prizes at the stalls: 5 budget.', go: r => { r.gold += 5; } },
  { id: 'logo', name: 'Wear a silly logo', text: 'A sponsor pays 1 more budget after every match.', ok: r => r.round <= 6, go: r => { r.sponsor++; } },
  { id: 'rest', name: 'Hot soup and sleep', text: 'Get 1 life back for 3 budget.', ok: r => r.lives < maxLives(r) && r.gold >= 3, go: r => { r.gold -= 3; r.lives++; } },
  { id: 'bet', name: 'A bet behind the stands', text: 'Pay 3. Win the next match and get 10 back.', ok: r => r.gold >= 3 && r.round < WINS, go: r => { r.gold -= 3; r.bet = 10; } },
  { id: 'letter', name: 'An angry letter', text: 'The next team is 10% stronger. Win and get 2 pieces of gear.', ok: r => r.round < WINS, go: r => { r.mods.foeUp = .1; r.mods.loot = 2; } },
  { id: 'scout', name: 'Scout from the roof', text: 'Next match: the enemy leader takes 30% more damage.', go: r => { r.mods.mark = .3; } },
  { id: 'laces', name: 'Loose laces', text: 'Next match: enemies attack 15% slower.', go: r => { r.mods.foeSlow = .15; } },
  { id: 'tea', name: 'Tea with the old master', text: 'Next match: everyone starts with 40 more energy.', go: r => { r.mods.energy = 40; } },
  { id: 'spring', name: 'Hot spring', text: 'Next match: your team heals 1.5% every second.', go: r => { r.mods.regen = .015; } },
  { id: 'drums', name: 'Drum practice', text: 'Next match: chains stay open 1 second longer and combos hit 50% harder.', go: r => { r.mods.link = 1; r.mods.combo = 1.5; } },
  { id: 'mats', name: 'Tape the shields', text: 'Next match: your front row starts with a 25% shield.', go: r => { r.mods.shield = .25; } },
  { id: 'repair', name: 'Repair shop', text: 'Get a piece of gear from the scrap box.', go: (r, u, g) => { r.bag.push(g.pick(PLAIN).id); } },
  { id: 'badge', name: 'The badge maker', text: 'Get a badge for the element or role your team has most of.', go: (r, u, g) => { const b = bonuses(r.team), k = Object.keys(b).sort((a, c) => (b[c].lv < 2 ? b[c].n : 0) - (b[a].lv < 2 ? b[a].n : 0) || (a < c ? -1 : 1)); const x = ELEMENTS[k[0]] ? 'el-' : 'tr-'; r.bag.push(x + k[0]); } },
  { id: 'runaway', name: 'A runaway star', text: 'A strong fighter joins your bench.', ok: r => r.bench.includes(null) && r.round > 1, go: (r, u, g) => { r.bench[r.bench.indexOf(null)] = { id: g.pick(FIGHTERS.filter(f => f.cost === 4 && !theirs(r).includes(f.id))).id, form: 1, gear: null, slot: null, path: null }; merge(r); } },
  { id: 'night', name: 'The long night', text: 'Pay 3. A first-form fighter reaches the second form.', pick: true, ok: (r, u) => r.gold >= 3 && r.round > 1 && (u ? u.id !== 'cap' && u.form === 1 : all(r).some(x => x.id !== 'cap' && x.form === 1)), go: (r, u) => { r.gold -= 3; u.form = 2; merge(r); } },
  { id: 'talk', name: 'Talk it over', text: 'A fighter changes to their other path and gains 10% health for good.', pick: true, ok: (r, u) => u ? u.path != null && u.id !== 'cap' : all(r).some(x => x.path != null && x.id !== 'cap'), go: (r, u) => { u.path = 1 - u.path; plus(u, 'hp', .1); } },
], campById = Object.fromEntries(CAMP.map(c => [c.id, c]));

function fix(run) { run.team.forEach((u, i) => { if (u) u.slot = i; }); run.bench.forEach(u => { if (u) u.slot = null; }); }
function merge(run) {
  for (let again = true; again;) { again = false; const l = [run.team, run.bench].flatMap(a => a.map((u, i) => u && { a, i, u }).filter(Boolean));
    for (const x of l) { const y = l.find(o => o !== x && o.u.id === x.u.id && o.u.form === x.u.form); if (y && x.u.form < 3) {
      if (x.u.gear && y.u.gear) run.bag.push(y.u.gear); const p = {}; for (const k of ['atk', 'hp', 'spd']) { const v = ((x.u.plus || {})[k] || 0) + ((y.u.plus || {})[k] || 0); if (v) p[k] = v; }
      x.a[x.i] = { ...x.u, form: x.u.form + 1, gear: x.u.gear || y.u.gear || null, path: x.u.path != null ? x.u.path : y.u.path != null ? y.u.path : null, plus: p }; y.a[y.i] = null; again = true; break; } } }
  fix(run);
}
const owned = (run, id, form = 1) => all(run).some(u => u.id === id && u.form === form), unit = id => ({ id, form: 1, gear: null, slot: null, path: null });
function freeSlot(run, id) { const f = byId[id], o = f.reach === 'far' ? [4, 3, 5, 1, 0, 2] : f.tr === 'guard' ? [1, 0, 2, 4, 3, 5] : [0, 2, 1, 4, 3, 5]; return o.find(i => !run.team[i]); }
const count = run => run.team.filter(Boolean).length;
function buy(run, k) {
  const id = run.shop[k]; if (!id || run.gold < byId[id].cost) return false;
  if (owned(run, id)) { const a = [run.team, run.bench].find(x => x.some(o => o && o.id === id && o.form === 1)); a[a.findIndex(o => o && o.id === id && o.form === 1)].form = 2; }
  else if (count(run) < teamSize(run.round)) run.team[freeSlot(run, id)] = unit(id); else if (run.bench.includes(null)) run.bench[run.bench.indexOf(null)] = unit(id); else return false;
  run.gold -= byId[id].cost; run.shop[k] = null; merge(run); return true;
}
function sell(run, a, i) { const u = run[a][i]; if (!u || u.id === 'cap') return false; run.gold += sellFor(u); if (u.gear) run.bag.push(u.gear); run[a][i] = null; return true; }
function equip(run, g, a, i) { const u = run[a][i]; if (!u || !run.bag[g]) return false; const [id] = run.bag.splice(g, 1); if (u.gear) run.bag.push(u.gear); u.gear = id; return true; }
function unequip(run, a, i) { const u = run[a][i]; if (!u || !u.gear) return false; run.bag.push(u.gear); u.gear = null; return true; }
// Moves a fighter to a cell, or swaps two. The captain cannot sit on the bench.
function place(run, a, i, b, j) { const u = run[a][i], v = run[b][j]; if (!u || a === b && i === j || j < 0 || j >= run[b].length) return false; if (b === 'bench' && u.id === 'cap' || a === 'bench' && v && v.id === 'cap') return false; if (a === 'bench' && b === 'team' && !v && count(run) >= teamSize(run.round)) return false; run[a][i] = v; run[b][j] = u; fix(run); return true; }
function arrange(run) { const t = formation(run.team.filter(Boolean)); run.team = t; fix(run); return true; }
const needPath = run => ['team', 'bench'].flatMap(where => run[where].map((u, i) => u && u.form >= 2 && u.path == null && byId[u.id].paths.length ? { where, i, u } : null).filter(Boolean));
function setPath(run, a, i, p) { const u = run[a][i]; if (!u || u.form < 2 || u.path != null || p !== 0 && p !== 1 || !byId[u.id].paths.length) return false; u.path = p; return true; }
function newRun(seed, rank = 0) { const run = { v: 3, seed, rank, round: 1, lives: rank >= 7 ? 2 : LIVES, gold: income(1), team: Array(6).fill(null), bench: Array(BENCH).fill(null), bag: [], offer: null, camp: null, learn: null, seconds: null, second: null, shop: [], rolls: 0, fights: 0, lock: false, tech: [], perk: { atk: 0, hp: 0 }, mods: {}, sponsor: 0, bet: 0, hard: false, rival: { met: false, won: false }, log: [] }; run.team[byId.cap.reach === 'far' ? 4 : 1] = unit('cap'); fix(run); meet(run); fill(run); return run; }
// Fixes who the next enemy team may not use: your fighters and the cards already on the table. The shop then keeps the enemy's fighters out, so no fighter stands on both sides.
function meet(run) { run.rival.avoid = [...new Set([...all(run).map(u => u.id), ...(run.lock ? run.shop.filter(Boolean) : [])])]; }
const theirs = run => { const own = all(run).map(u => u.id); return [false, true].flatMap(h => opponent(run.seed, Math.min(WINS, run.round), run.rank, h, run).team).filter(u => u && !own.includes(u.id)).map(u => u.id); };
// One card in the shop often shows a fighter you already have.
function fill(run) { run.rolls++; const r = rng(run.seed + run.rolls * 7919), n = run.round, w = { 2: Math.max(4, 11 - n), 3: 6, 4: Math.min(6, n) }, no = theirs(run), bag = FIGHTERS.filter(f => !no.includes(f.id)).flatMap(f => Array(w[f.cost]).fill(f.id)), mine = all(run).filter(u => u.id !== 'cap' && u.form < 3); run.shop = Array.from({ length: SHOP }, () => r.pick(bag)); if (mine.length && r() < .5) run.shop[Math.floor(r() * SHOP)] = r.pick(mine).id; }
function roll(run) { if (run.gold < ROLL) return false; run.gold -= ROLL; fill(run); return true; }
function next(run, win) {
  const o = foe(run), g = rng(run.seed * 13 + run.fights * 331); run.fights++; run.log.push({ round: run.round, leader: o.leader, win: !!win, hard: run.hard }); if (o.leader === 'kuro' && !run.rival.met) run.rival = { met: true, won: !!win };
  if (win) { if (run.hard) PRIZES[prize(run)][1](run, g); if (run.bet) run.gold += run.bet; for (let i = 0; i < (run.mods.loot || 0); i++) run.bag.push(g.pick(PLAIN).id); }
  run.hard = false; run.bet = 0; run.mods = {};
  if (win) { if ([2, 4, 6].includes(run.round)) { const q = rng(run.seed * 5 + run.round * 71), l = Object.keys(TECHS).filter(k => !run.tech.includes(k)); run.learn = []; while (run.learn.length < 3) run.learn.push(l.splice(Math.floor(q() * l.length), 1)[0]); } if (run.round === 4) { const q = rng(run.seed * 9 + 5), l = Object.keys(MOVES).filter(k => k !== byId.cap.move.key); run.seconds = []; while (run.seconds.length < 3) run.seconds.push(l.splice(Math.floor(q() * l.length), 1)[0]); } run.round++; } else run.lives--;
  if (run.round > WINS || run.lives <= 0) { run.offer = run.camp = run.learn = run.seconds = null; return; }
  const r = run.round; run.gold += income(r, run.rank) + run.sponsor; const c = cap(run); if (c) c.form = capForm(r);
  meet(run); const of = [g.pick(PLAIN)]; while (of.length < 3) { const x = g.pick(of.length === 2 ? BADGE : PLAIN); if (!of.includes(x)) of.push(x); } run.offer = of.map(x => x.id);
  const l = CAMP.filter(e => !e.ok || e.ok(run)).filter(e => !(run.lastCamp || []).includes(e.id)); run.camp = []; if (run.lives === 1 && l.some(e => e.id === 'rest') && g() < .6) { run.camp.push('rest'); l.splice(l.findIndex(e => e.id === 'rest'), 1); } while (run.camp.length < 3) run.camp.push(l.splice(Math.floor(g() * l.length), 1)[0].id); run.lastCamp = run.camp.slice();
  if (!run.lock) fill(run); run.lock = false;
}
const canCamp = (run, id) => { const e = campById[id]; return !!e && (!e.ok || !!e.ok(run)); }, campOk = (run, id, a, i) => { const e = campById[id]; return canCamp(run, id) && (!e.pick || !!run[a] && !!run[a][i] && (!e.ok || !!e.ok(run, run[a][i]))); };
function camp(run, id, a, i) { if (!run.camp || !run.camp.includes(id) || !campOk(run, id, a, i)) return false; campById[id].go(run, campById[id].pick ? run[a][i] : null, rng(run.seed * 3 + run.fights * 97)); run.camp = null; return true; }
function learn(run, id) { if (!run.learn || !run.learn.includes(id)) return false; run.tech.push(id); run.learn = null; return true; }
function learnSecond(run, key) { if (!run.seconds || !run.seconds.includes(key)) return false; run.second = key; cap(run).second = key; run.seconds = null; return true; }
function take(run, id) { if (!run.offer || !run.offer.includes(id)) return false; run.bag.push(id); run.offer = null; return true; }

setCaptain(CAPTAIN);
const api = { ELEMENTS, TROPES, LOOKS, SWATCH, hex, spot, tell, MOVES, MODS, PAS, FIGHTERS, byId, STYLES, CAPTAIN, setCaptain, capForm, GEAR, gearById, ARENAS, arenaById, COMBOS, comboOf, TECHS, PRIZES, prize, canHard, RANKS, LEADERS, leaderById, CAMP, campById, canCamp, campOk, camp, FORM, WINS, LIVES, maxLives, ROLL, BENCH, SHOP, CHAIN, OVER, POWER, teamSize, income, sellFor, bonuses, build, worth, formation, schedule, opponent, foe, begin, Fight, simulate, newRun, buy, sell, equip, unequip, place, arrange, needPath, setPath, roll, next, take, learn, learnSecond, merge, owned, rng };
if (typeof module !== 'undefined') module.exports = api; else root.Arc = api;
})(typeof window !== 'undefined' ? window : globalThis);
