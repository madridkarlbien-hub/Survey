// The Monster Next Door 2: every rule, person and word of the town. No page code. Author: Karl Bien Madrid
/*
THE TOWN IS SAN TELMO, 1953. This file is the only place where rules live. It runs the same in node and in a page.
Same seed and same acts give the same run. `run` is plain JSON: save it with JSON.stringify at any moment and load it back.

THE RULE OF PROOF (teach this, everything is built on it)
  A visitor is NOT a person when you find ONE of these:
    1. a sure mark (SIGNS with sure:true). No person ever has one.
    2. two marks from the same creature's page.
    3. one mark and one lie (an answer that disagrees with the notebook, the board or a guest).
  A person may have one mark, or two from different pages, or one lie. Never more. So one odd thing is only a bad night.
  Ask about a mark: if the reason fits the person's notebook page, that mark is explained. If they only shrug, test with a tool.
  A tool that gets no reaction clears that person of every creature in tool.pages.

FUNCTIONS
  Town.newRun({seed, level, daily, twist, heirloom}) -> run   level: 'gentle'|'normal'|'hard'|'cruel' (LEVELS). daily: 'YYYY-MM-DD' fixes seed and twist.
  Town.view(run)            -> what the player may know, see VIEW below. Never read run.* secrets into the page: use view.
  Town.visitor(run)         -> the one at the door now, or null, see VISITOR below.
  Town.act(run, name, data) -> [[event, ...args], ...]. A refused act returns [['no', reason]] and changes nothing.
  Town.can(run, name, data) -> true or false (same checks, changes nothing)
  Town.solve(run, all)      -> {ok, verdict, who, creature, steps:[text], plan:[[act, data]]}. Uses only the view. Works in 'door' (who is at the door),
                               'morning' and 'dusk' (who hurt us), 'night' of day 7 (which ward). all:true reasons as if every clue were picked up. Never changes run.
  Town.answerOmen(run)      -> {creature, prep} the right preparation for what was seen at dusk, or null
  Town.lesson(run)          -> [{night, person, creature, missed:[sign ids], text}] what you missed, for the end screen
  Town.score(run)           -> {saved, came, won, points, rank, ending}
  Town.unlock(progress, run)-> {progress, fresh:[UNLOCKS ids]} call once at 'end'. progress starts as {} and is plain JSON.
  Town.dailySeed('YYYY-MM-DD') -> number.   Town.rng(seed) -> random function with .int .pick .range .shuffle .chance
  Town.find(id)             -> the PEOPLE, SIGNS, TOOLS, ROOMS, PREPS, CREATURES, WARDS or NIGHTS row with that id
  Town.isLie(run, personId, claim), Town.fits(signId, personId) -> the notebook checks, for a hint button or the end screen
  Town.shows(signId, personId) -> can this mark be seen on this person at all (beard over the lip, skirt over the knees ...)
  Town.speak(run, person, kind) -> a line of speech. kind: 'bad'|'knock'|'plead'|'thanks'|'away'|'again'|'accused'|'hurt'|'morning'|'tie'|'last'|'secret'

PHASES (run.phase) AND ACTS
  'dusk'    accuse {who, bundle?:true} (once, optional; bundle:true throws out only what they carry) · prep {id, who?} (once: one of view.preps; 'lock' needs who) · door {} opens the door
  'door'    burn {s} lamp oil used, call as the lamp burns · mark {sign, on:true|false} the player notes a mark on the visitor (free)
            ask {q} q: 'home'|'family'|'road'|'last' · ask {q:'about', sign} ask about a mark · tool {id} · admit {} · bundle {} (they come in, the bundle stays out)
            refuse {} · after the last visitor the phase becomes 'rooms'
  'rooms'   place {who, room} any guest, new or old · auto {} places every guest still waiting · sleep {} (everyone must have a room)
  'night'   choose {id} one of view.scene.options (nights 1 to 6) · ward {id} one of view.siege.options (night 7, once per wave)
  'morning' settle {id} decide the matter of the day, one of view.matter.options (optional: resting without it counts as the last option) · find {id} pick up evidence · note {who, sign, v:0|1|2} the player's own grid: 0 empty, 1 mark, 2 cleared · rest {} on to the next dusk
  'end'     nothing. run.ending is an ENDINGS id.
  note works in every phase.
  LAST NIGHT: each wave needs the right ward AND a guest without a wound in that room. Right ward, no such guest: you hold it yourself and may lose a heart. Wrong ward: saved once by each
  unhurt guest in that room who can hold a door (abilities mend, watch, pray, dog), then once in the night by two uses of a right tool, then someone is hurt or lost and hearts go. So placing guests on night 7 matters.

EVENTS returned by act (names and arguments)
  ['no', reason]                       refused
  ['phase', phase, night]              the phase changed
  ['say', personId, text, kind]        someone speaks (kind as in Town.speak, or 'answer'|'explain'|'shrug'|'word')
  ['tell', text]                       the narrator, one line
  ['knock', index, count]              a visitor stands at the door: draw Town.visitor(run)
  ['answer', q, text, {fact, value}]   what they claimed. Whether it is true is for the player to check.
  ['react', toolId, react, signId|null, text]  react: 'none'|'burn'|'flinch'|'empty'|'other'|'prints'|'noprints'|'cover'|'shape'|'silence' or innocent 'sneeze'|'sting'
  ['tools', {id: uses}]                stock changed
  ['oil', left, max]                   lamp oil changed (seconds) · ['dark'] the oil ran out: lamp marks are no longer drawn
  ['enter', personId, bundle|null] · ['leftbundle', personId, bundle] · ['refused', personId]
  ['placed', personId, roomId]
  ['help', personId, abilityId, text]  a guest helped
  ['tie', personA, personB, text]      two who belong together talk
  ['accused', personId, right, creature|null]  right: play the reveal. Wrong: they walk into the rain.
  ['bundleout', personId, right]       the accusation was about the bundle (the person stays)
  ['leaves', personId, why]            why: 'grief'|'trust'
  ['prep', prepId, text]
  ['omen', [sign ids], text]           nights 2 to 6, at dusk: a creature was seen outside. One of the three preparations stops it (PREPS.stops).
  ['matter', matterId, text]           a morning after a quiet night: something in the house needs a decision, see view.matter · ['settled', optionId, text]
  ['tested', personId, toolId, react, signId|null, text]  a guest was tested in the house (react as in 'react')
  ['there', what, roomId|null, personId|null, text]  comes right after 'chose' when you went to look. what: 'nobody' (draw an empty place) | 'guest' (personId sits there) |
                                       'creature' (a back turning a corner: never show who) | 'prowler' (something from outside). text is true to the scene shown: print it.
  ['night', nightEventId, text]        a night scene begins · ['chose', optionId, text]
  ['sound', kind, roomId]              kind: 'steps'|'flap'|'cry'|'hoof'|'smoke'|'cold'|'mutter'|'scratch'|'door'|'quiet'  heard at night
  ['blocked', by]                      something was kept out. by: a PREPS id, ABILITIES id or ROOMS id
  ['hurt', personId, roomId] · ['lost', personId, roomId] · ['astray', personId, roomId] · ['healed', personId]
  ['you', hearts]                      your nerve changed: down when someone is taken under your roof or it comes for you, up when you accuse rightly · ['trust', value]
  ['evidence', id, roomId]             there is something to find · ['found', id, text]
  ['wave', index, count, roomId, text] night 7 · ['held', wardId, creature] · ['broke', wardId, creature, personId|null]
  ['reveal', personId, creature]       a disguise ends
  ['end', endingId]

VISITOR {index, count, person, signs:[sign ids to draw or play], strength:{sign: .35 to 1}, face:'calm'|'afraid'|'sad'|'angry'|'sick'|'proud', prop, bundle:null|BUNDLES id,
  ask:[question ids], left: questions left, asked:[...], twin:true when this same person is already in the house, again:true when you turned them away before,
  marked:[sign ids noted by the player], tests:{toolId: react}, answers:[{q, sign, text, claim, night, closed: the road that was closed when they said it}], heard:[sound signs a guest pointed out], growl, dark}
VIEW {people:{personId:{call, facts:[{key, value, text}]}} the only bodily facts clues speak of (keys: TRAITS): print them on the notebook page,
  matter:null|{id, night, who, other, text, options:[{id, text, cost, off:true when you cannot afford it}], done:optionId|null, result} mornings only,
  phase, night, last, level, twist, hearts, heartsMax, trust, oil, oilMax, board:{closed road id, text}, tools:[{id, uses}], visitor,
  guests:[{id, room|null, since, hurt, bundle, ability, tested: null|{tool, react} a test in the house, locked, marks:[sign ids you noted], answers, tests}], rooms:[{id, beds, shut:true when nobody can sleep there tonight (beds is then 0; whoever slept there has room null once the phase is 'rooms'), guests}], preps:[ids], prep, omen:null|{tells:[sign ids], text}, accused,
  suspects of a case are in cases[].suspects, evidence:[{id, night, room, kind, found, text, icon, points}] (text and points only once found), cases:[{night, victims:[{id, how}], suspects:[ids], open}],
  scene:{id, text, options:[{id, text}]}, siege:{i, n, room, text, tell, options:[ward ids], tells:[sign ids]}, folk:{personId: 'unknown'|'house'|'turned'|'lost'|'astray'|'out'}, grid:{personId:{sign: 0|1|2}}, log:[{night, text}], ending}
EVIDENCE.points is one of
  {type:'page', pages:[creature ids]}         what kind of thing did this
  {type:'trait', key, value}                  the one who did it has look[key] === value (hair length, shoes, hand, height, cloth). key 'bundle': carries one
  {type:'rooms', rooms:[ids]}                 the one who did it slept in one of these rooms
  {type:'clear', who:[a, b]}                  these two say the same thing about each other: both are cleared
  {type:'either', who:[a, b]}                 each says the other got up: it is one of them
  {type:'own', who:[a, b]}                    a thing that belongs to one of these people
  {type:'none'}                               innocent, and the text says why
TABLES  LOOKS PEOPLE(24) TAGS CREATURES(8) SIGNS TOOLS ROOMS BUNDLES QUESTIONS ROADS HOMES ABILITIES PREPS NIGHTS MATTERS WARDS TWISTS HEIRLOOMS LINES ENDINGS LEVELS UNLOCKS RULES NOTE
*/
(function (root) {
'use strict';

/* Allowed values for person.look. The character artist draws exactly these. Values marked * in TRAITS can become evidence, so they must be easy to see. */
const LOOKS = {
  sex: ['woman', 'man'], tall: ['small', 'middle', 'tall'], build: ['thin', 'lean', 'sturdy', 'heavy'], skin: ['light', 'tan', 'brown', 'deep'],
  face: ['round', 'oval', 'long', 'square', 'heart', 'hollow'], brow: ['soft', 'straight', 'heavy', 'arched', 'thin'], eyes: ['wide', 'narrow', 'hooded', 'deep', 'soft', 'blind'],
  nose: ['small', 'broad', 'flat', 'straight', 'hooked'], mouth: ['full', 'thin', 'wide', 'small'], lines: [0, 1, 2, 3],
  hair: ['bald', 'short', 'long'], style: ['none', 'cropped', 'combed', 'curly', 'loose', 'braid', 'bun', 'tied'], tone: ['black', 'graying', 'white'], beard: ['none', 'stubble', 'mustache', 'goatee', 'full'],
  top: ['camisa', 'barong', 'kimona', 'blouse', 'dress', 'cassock', 'uniform', 'undershirt', 'work shirt', 'vest'], cloth: ['plain', 'checked', 'striped', 'flowered', 'lace'],
  over: ['none', 'shawl', 'veil', 'raincoat', 'apron', 'jacket', 'cape'], bottom: ['saya', 'skirt', 'trousers', 'rolled trousers', 'cassock'], feet: ['bare', 'slippers', 'clogs', 'shoes'],
  hat: ['none', 'straw', 'felt', 'cap', 'scarf'], hand: ['left', 'right'], extra: ['none', 'glasses', 'earrings', 'rosary', 'scar', 'mole', 'eyepatch', 'pencil', 'tattoo'],
  prop: ['none', 'sewing basket', 'books', 'fishing net', 'fish basket', 'prayer book', 'candles', 'whistle', 'oar', 'shovel', 'garlands', 'herb bag', 'nurse bag', 'toolbox', 'guitar', 'ledger', 'lamp pole', 'doll', 'radio', 'sack', 'hen', 'razor case', 'bundle of cloth', 'bread', 'umbrella'],
};
const TRAITS = ['tall', 'hair', 'feet', 'hand', 'cloth']; // look keys that evidence can point to
const L = (sex, tall, build, skin, face, brow, eyes, nose, mouth, lines, hair, style, tone, beard, top, cloth, over, bottom, feet, hat, hand, extra, prop) => ({ sex, tall, build, skin, face, brow, eyes, nose, mouth, lines, hair, style, tone, beard, top, cloth, over, bottom, feet, hat, hand, extra, prop });

/* call (added below): the short name used in speech. home: HOMES id. family: the true answer to "Who waits for you at home?". tags: TAGS ids, printed on the notebook page, they explain innocent marks.
   voice: {pitch .5 to 1.6, pace .6 to 1.5, tone}. ties: [{who, kind:'sister'|..., rival?}]. ability: ABILITIES id. */
const PEOPLE = [
  { id: 'rosa', name: 'Rosa Magsino', age: 34, job: 'seamstress', home: 'market', family: 'My sister Ising. She burns the rice.', tags: ['sews', 'sleepless'], ability: 'charm', voice: { pitch: 1.1, pace: 1.1, tone: 'warm' }, ties: [{ who: 'ising', kind: 'sister' }, { who: 'kulas', kind: 'sweetheart' }],
    look: L('woman', 'middle', 'lean', 'brown', 'heart', 'arched', 'wide', 'small', 'full', 1, 'long', 'bun', 'black', 'none', 'kimona', 'flowered', 'shawl', 'saya', 'slippers', 'none', 'left', 'earrings', 'sewing basket') },
  { id: 'ising', name: 'Luisa "Ising" Magsino', age: 29, job: 'schoolteacher', home: 'market', family: 'My sister Rosa, and a pile of homework.', tags: ['forgets', 'umbrella'], ability: 'write', voice: { pitch: 1.2, pace: 1.2, tone: 'crisp' }, ties: [{ who: 'rosa', kind: 'sister' }, { who: 'ramon', kind: 'friend' }],
    look: L('woman', 'tall', 'thin', 'tan', 'oval', 'straight', 'narrow', 'straight', 'small', 0, 'short', 'combed', 'black', 'none', 'blouse', 'plain', 'jacket', 'skirt', 'shoes', 'none', 'right', 'glasses', 'books') },
  { id: 'berto', name: 'Berto Dalisay', age: 58, job: 'fisherman', home: 'river', family: 'Nena. Thirty-four years, the same Nena.', tags: ['smoker', 'backache'], ability: 'watch', voice: { pitch: .7, pace: .8, tone: 'gravel' }, ties: [{ who: 'nena', kind: 'wife' }, { who: 'kulas', kind: 'godson' }],
    look: L('man', 'middle', 'sturdy', 'deep', 'square', 'heavy', 'hooded', 'broad', 'wide', 3, 'short', 'cropped', 'graying', 'stubble', 'undershirt', 'plain', 'none', 'rolled trousers', 'bare', 'straw', 'right', 'tattoo', 'fishing net') },
  { id: 'nena', name: 'Nena Dalisay', age: 55, job: 'fish seller', home: 'river', family: 'Berto. If he has not burned the house down.', tags: ['cook', 'clogs'], ability: 'cook', voice: { pitch: .95, pace: 1.4, tone: 'loud' }, ties: [{ who: 'berto', kind: 'husband' }, { who: 'mameng', kind: 'rival', rival: true }],
    look: L('woman', 'small', 'heavy', 'brown', 'round', 'thin', 'narrow', 'flat', 'wide', 2, 'long', 'tied', 'graying', 'none', 'blouse', 'checked', 'apron', 'saya', 'clogs', 'scarf', 'right', 'mole', 'fish basket') },
  { id: 'anselmo', name: 'Padre Anselmo Ruiz', age: 63, job: 'parish priest', home: 'church', family: 'No one but the church mice, and Sion with her broom.', tags: ['candles', 'prays'], ability: 'pray', voice: { pitch: .75, pace: .75, tone: 'deep' }, ties: [{ who: 'sion', kind: 'old friend' }],
    look: L('man', 'tall', 'thin', 'light', 'long', 'soft', 'deep', 'hooked', 'thin', 3, 'bald', 'none', 'white', 'none', 'cassock', 'plain', 'cape', 'cassock', 'shoes', 'none', 'right', 'rosary', 'prayer book') },
  { id: 'sion', name: 'Asuncion "Sion" Villar', age: 71, job: 'sweeper of the church', home: 'church', family: 'Saint Anthony. He listens better than my husband did.', tags: ['prays', 'forgets'], ability: 'calm', voice: { pitch: 1.05, pace: .7, tone: 'thin' }, ties: [{ who: 'anselmo', kind: 'old friend' }, { who: 'sepa', kind: 'card partner' }],
    look: L('woman', 'small', 'thin', 'tan', 'hollow', 'thin', 'soft', 'hooked', 'thin', 3, 'long', 'bun', 'white', 'none', 'dress', 'lace', 'veil', 'saya', 'slippers', 'none', 'right', 'rosary', 'candles') },
  { id: 'tomas', name: 'Tomas Lacson', age: 45, job: 'policeman', home: 'plaza', family: 'Nobody now. My wife went back to Iloilo.', tags: ['watch', 'sleepless'], ability: 'watch', voice: { pitch: .8, pace: .95, tone: 'flat' }, ties: [{ who: 'kulas', kind: 'rival', rival: true }, { who: 'elias', kind: 'friend' }],
    look: L('man', 'tall', 'sturdy', 'brown', 'square', 'straight', 'narrow', 'straight', 'thin', 2, 'short', 'cropped', 'black', 'mustache', 'uniform', 'plain', 'raincoat', 'trousers', 'shoes', 'cap', 'right', 'scar', 'whistle') },
  { id: 'kulas', name: 'Nicolas "Kulas" Abad', age: 38, job: 'ferryman', home: 'river', family: 'A boat. She leaks, but she waits.', tags: ['smoker', 'gecko'], ability: 'fetch', voice: { pitch: .85, pace: 1.1, tone: 'sly' }, ties: [{ who: 'rosa', kind: 'sweetheart' }, { who: 'berto', kind: 'godfather' }, { who: 'tomas', kind: 'rival', rival: true }],
    look: L('man', 'tall', 'lean', 'deep', 'long', 'arched', 'hooded', 'broad', 'full', 1, 'long', 'tied', 'black', 'goatee', 'work shirt', 'striped', 'none', 'rolled trousers', 'bare', 'none', 'left', 'earrings', 'oar') },
  { id: 'ambo', name: 'Ambrosio "Ambo" Reyes', age: 66, job: 'gravedigger', home: 'cemetery', family: 'My granddaughter Tinay. And the neighbors, but they are quiet.', tags: ['digs', 'candles', 'backache'], ability: 'dig', voice: { pitch: .6, pace: .65, tone: 'gravel' }, ties: [{ who: 'tinay', kind: 'granddaughter' }],
    look: L('man', 'middle', 'lean', 'deep', 'hollow', 'heavy', 'deep', 'flat', 'wide', 3, 'short', 'curly', 'white', 'full', 'work shirt', 'plain', 'jacket', 'trousers', 'bare', 'felt', 'left', 'none', 'shovel') },
  { id: 'tinay', name: 'Cristina "Tinay" Reyes', age: 19, job: 'garland seller', home: 'cemetery', family: 'Lolo Ambo. He pretends he does not wait up.', tags: ['flowers', 'sweets'], ability: 'ears', voice: { pitch: 1.4, pace: 1.3, tone: 'bright' }, ties: [{ who: 'ambo', kind: 'grandfather' }, { who: 'intoy', kind: 'friend' }],
    look: L('woman', 'small', 'thin', 'brown', 'heart', 'soft', 'wide', 'small', 'small', 0, 'long', 'braid', 'black', 'none', 'dress', 'flowered', 'none', 'skirt', 'slippers', 'none', 'right', 'none', 'garlands') },
  { id: 'doring', name: 'Teodora "Doring" Salas', age: 60, job: 'healer', home: 'hill', family: 'Goats. And whoever is sick this week.', tags: ['herbs', 'liniment'], ability: 'lore', voice: { pitch: .8, pace: .7, tone: 'smoke' }, ties: [{ who: 'remy', kind: 'pupil' }, { who: 'lina', kind: 'rival', rival: true }],
    look: L('woman', 'middle', 'sturdy', 'deep', 'square', 'heavy', 'deep', 'broad', 'full', 3, 'long', 'loose', 'graying', 'none', 'camisa', 'checked', 'shawl', 'saya', 'bare', 'scarf', 'left', 'none', 'herb bag') },
  { id: 'lina', name: 'Carolina "Lina" Ocampo', age: 27, job: 'nurse', home: 'plaza', family: 'My mother. She counts my night shifts.', tags: ['watch', 'sleepless'], ability: 'heal', voice: { pitch: 1.15, pace: 1, tone: 'crisp' }, ties: [{ who: 'celia', kind: 'patient' }, { who: 'doring', kind: 'rival', rival: true }],
    look: L('woman', 'middle', 'lean', 'light', 'oval', 'straight', 'soft', 'straight', 'full', 0, 'short', 'combed', 'black', 'none', 'uniform', 'plain', 'cape', 'skirt', 'shoes', 'cap', 'left', 'none', 'nurse bag') },
  { id: 'goyo', name: 'Gregorio "Goyo" Santos', age: 41, job: 'carpenter', home: 'hill', family: 'My brother Caloy, and his guitar.', tags: ['wood', 'backache'], ability: 'mend', voice: { pitch: .7, pace: .9, tone: 'warm' }, ties: [{ who: 'caloy', kind: 'brother' }],
    look: L('man', 'middle', 'heavy', 'brown', 'round', 'heavy', 'soft', 'broad', 'wide', 1, 'short', 'curly', 'black', 'full', 'vest', 'checked', 'none', 'trousers', 'shoes', 'none', 'right', 'pencil', 'toolbox') },
  { id: 'caloy', name: 'Carlos "Caloy" Santos', age: 24, job: 'blind guitarist', home: 'hill', family: 'My brother Goyo. He hums off key.', tags: ['gecko', 'keepsake'], ability: 'ears', voice: { pitch: .95, pace: .85, tone: 'soft' }, ties: [{ who: 'goyo', kind: 'brother' }, { who: 'celia', kind: 'teacher' }],
    look: L('man', 'small', 'thin', 'tan', 'oval', 'soft', 'blind', 'straight', 'full', 0, 'long', 'loose', 'black', 'none', 'barong', 'striped', 'none', 'trousers', 'slippers', 'none', 'left', 'none', 'guitar') },
  { id: 'mameng', name: 'Carmen "Mameng" Tiongson', age: 52, job: 'shopkeeper', home: 'plaza', family: 'My son Intoy, eating the profits.', tags: ['sums', 'sweets', 'clogs'], ability: 'trade', voice: { pitch: 1, pace: 1.3, tone: 'sharp' }, ties: [{ who: 'intoy', kind: 'son' }, { who: 'nena', kind: 'rival', rival: true }],
    look: L('woman', 'small', 'heavy', 'light', 'round', 'arched', 'narrow', 'small', 'thin', 2, 'short', 'curly', 'black', 'none', 'dress', 'striped', 'none', 'skirt', 'clogs', 'none', 'left', 'glasses', 'ledger') },
  { id: 'intoy', name: 'Crisanto "Intoy" Tiongson', age: 20, job: 'lamplighter', home: 'plaza', family: 'My mother Mameng, and her ledger.', tags: ['charcoal', 'birds'], ability: 'oil', voice: { pitch: 1.05, pace: 1.35, tone: 'bright' }, ties: [{ who: 'mameng', kind: 'mother' }, { who: 'tinay', kind: 'friend' }],
    look: L('man', 'tall', 'thin', 'tan', 'long', 'thin', 'wide', 'flat', 'wide', 0, 'short', 'curly', 'black', 'none', 'work shirt', 'checked', 'none', 'rolled trousers', 'slippers', 'cap', 'right', 'none', 'lamp pole') },
  { id: 'sepa', name: 'Josefa "Sepa" Luna', age: 74, job: 'doll maker', home: 'church', family: 'My son Ramon. Forty-eight, and still no scarf.', tags: ['toys', 'sews', 'clogs'], ability: 'charm', voice: { pitch: 1.2, pace: .75, tone: 'thin' }, ties: [{ who: 'ramon', kind: 'son' }, { who: 'sion', kind: 'card partner' }],
    look: L('woman', 'small', 'lean', 'light', 'heart', 'soft', 'hooded', 'small', 'small', 3, 'short', 'curly', 'white', 'none', 'kimona', 'lace', 'shawl', 'saya', 'clogs', 'none', 'left', 'glasses', 'doll') },
  { id: 'ramon', name: 'Ramon Luna', age: 48, job: 'radio and clock mender', home: 'church', family: 'My mother Sepa. She will ask if you have eaten.', tags: ['watch', 'smoker'], ability: 'write', voice: { pitch: .85, pace: .9, tone: 'dry' }, ties: [{ who: 'sepa', kind: 'mother' }, { who: 'ising', kind: 'friend' }],
    look: L('man', 'small', 'lean', 'light', 'long', 'thin', 'deep', 'straight', 'thin', 2, 'bald', 'none', 'graying', 'mustache', 'vest', 'striped', 'none', 'trousers', 'shoes', 'none', 'left', 'glasses', 'radio') },
  { id: 'andoy', name: 'Andres "Andoy" Baltazar', age: 50, job: 'rice farmer', home: 'fields', family: 'Pilar, two pigs, and a dog who thinks he is the mayor.', tags: ['farmer', 'animals'], ability: 'dog', voice: { pitch: .65, pace: .75, tone: 'slow' }, ties: [{ who: 'pilar', kind: 'wife' }, { who: 'berto', kind: 'friend' }],
    look: L('man', 'tall', 'sturdy', 'deep', 'round', 'straight', 'soft', 'flat', 'full', 2, 'short', 'cropped', 'black', 'none', 'camisa', 'striped', 'none', 'rolled trousers', 'bare', 'straw', 'right', 'none', 'sack') },
  { id: 'pilar', name: 'Pilar Baltazar', age: 47, job: 'poultry keeper', home: 'fields', family: 'Andoy. And forty hens, all with names.', tags: ['birds', 'farmer'], ability: 'cook', voice: { pitch: 1.05, pace: .95, tone: 'warm' }, ties: [{ who: 'andoy', kind: 'husband' }, { who: 'nena', kind: 'friend' }],
    look: L('woman', 'tall', 'heavy', 'brown', 'square', 'soft', 'wide', 'broad', 'full', 1, 'long', 'braid', 'graying', 'none', 'camisa', 'flowered', 'none', 'saya', 'bare', 'straw', 'left', 'none', 'hen') },
  { id: 'elias', name: 'Elias Cruz', age: 36, job: 'barber', home: 'market', family: 'My wife Remy, when nobody is being born.', tags: ['barber', 'liniment', 'clogs'], ability: 'gossip', voice: { pitch: .95, pace: 1.4, tone: 'smooth' }, ties: [{ who: 'remy', kind: 'wife' }, { who: 'tomas', kind: 'friend' }],
    look: L('man', 'middle', 'thin', 'light', 'heart', 'arched', 'narrow', 'straight', 'wide', 0, 'short', 'combed', 'black', 'mustache', 'barong', 'plain', 'none', 'trousers', 'clogs', 'none', 'left', 'none', 'razor case') },
  { id: 'remy', name: 'Remedios "Remy" Cruz', age: 33, job: 'midwife', home: 'market', family: 'Elias. He talks to the mirror if I am late.', tags: ['herbs', 'candles'], ability: 'heal', voice: { pitch: 1, pace: .9, tone: 'calm' }, ties: [{ who: 'elias', kind: 'husband' }, { who: 'doring', kind: 'teacher' }],
    look: L('woman', 'tall', 'sturdy', 'tan', 'oval', 'heavy', 'deep', 'flat', 'full', 1, 'long', 'bun', 'black', 'none', 'blouse', 'striped', 'apron', 'skirt', 'slippers', 'scarf', 'right', 'none', 'bundle of cloth') },
  { id: 'teban', name: 'Esteban "Teban" Go', age: 56, job: 'baker', home: 'plaza', family: 'The oven. My daughter writes from Manila.', tags: ['sweets', 'cook'], ability: 'mend', voice: { pitch: .8, pace: 1, tone: 'round' }, ties: [{ who: 'mameng', kind: 'old flame' }, { who: 'ambo', kind: 'chess partner' }],
    look: L('man', 'small', 'heavy', 'light', 'round', 'thin', 'soft', 'small', 'small', 2, 'bald', 'none', 'black', 'none', 'undershirt', 'checked', 'apron', 'trousers', 'slippers', 'none', 'right', 'none', 'bread') },
  { id: 'celia', name: 'Celia Montes', age: 40, job: 'piano teacher', home: 'hill', family: 'No one. You know that. You were at the funeral.', tags: ['grief', 'sick'], ability: 'calm', voice: { pitch: 1.1, pace: .8, tone: 'low' }, ties: [{ who: 'lina', kind: 'nurse' }, { who: 'caloy', kind: 'pupil' }],
    look: L('woman', 'tall', 'thin', 'light', 'hollow', 'arched', 'hooded', 'hooked', 'full', 1, 'short', 'combed', 'black', 'none', 'dress', 'lace', 'shawl', 'skirt', 'shoes', 'felt', 'right', 'mole', 'umbrella') },
];

/* What the notebook says about a person. text is printed on their page. */
const TAGS = {
  sews: 'Sews. Always has pins and thread about.', sleepless: 'Sleeps badly.', forgets: 'Forgets things. Ties a thread on a finger to remember.', umbrella: 'Carries an old umbrella with a broken rib.', smoker: 'Smokes.',
  backache: 'Bad back. Wears a cloth binder.', cook: 'Always near hot oil and a stove.', clogs: 'Wears wooden clogs.', candles: 'Handles candles every day.', prays: 'Prays under the breath.', watch: 'Carries a loud pocket watch.',
  gecko: 'Keeps a tame gecko in a pocket.', digs: 'Digs for a living.', flowers: 'Works with sampaguita flowers.', sweets: 'Always has sugar in a pocket.', herbs: 'Gathers bark and leaves in the woods.', liniment: 'Rubs on coconut oil for aches.',
  wood: 'Works with timber.', keepsake: 'Keeps a lock of a dead mother\'s hair.', sums: 'Counts debts out loud.', charcoal: 'Hauls charcoal and lamp soot.', birds: 'Keeps birds, often inside the coat.', toys: 'Makes dolls and toys.',
  farmer: 'Works in the rice fields.', animals: 'Raises pigs and goats.', barber: 'Cuts hair, and keeps some for wigs.', grief: 'In mourning.', sick: 'Weak lungs. Often pale.',
};

/* enters: rooms by which it comes in from outside. order: how early the kind can come. reach: how it hunts (plain words for the notebook). blocks: PREPS that stop it. safe: rooms it will not enter. heal: how bad its touch is. */
const CREATURES = [
  { id: 'aswang', name: 'Aswang', order: 1, sound: 'scratch', what: 'It wears a neighbor\'s shape by day and hunts by night.', hunts: 'Takes someone in its own room or the next one. It prefers the wounded.', weak: ['garlic', 'vinegar', 'tail'], enters: ['hall', 'east'], blocks: ['garlic'], safe: ['kitchen'],
    lore: 'Look into its eyes: you stand there upside down. It has no groove under the nose. Its familiar, the tiktik, clicks softly when it is close and loudly when it is far.', differs: 'From province to province the word means different things: a shape-changer, a witch, a corpse eater. Some towns use it for all of them.' },
  { id: 'manananggal', name: 'Manananggal', order: 1, sound: 'flap', what: 'At night the upper half grows wings and flies. The lower half waits, standing.', hunts: 'Flies out and enters under the roof. It takes someone who sleeps alone, or someone in the attic.', weak: ['salt', 'vinegar', 'tail'], enters: ['attic', 'west'], blocks: ['salt'], safe: ['kitchen'],
    lore: 'It rubs itself with oil before it parts at the waist. Salt or ash on the lower half keeps it from joining again before sunrise. It is said to come for the unborn, with a long thin tongue.', differs: 'In the Visayas a like creature is called a wakwak, after the beat of its wings. Some say it is a woman, some say it can be anyone.' },
  { id: 'tiyanak', name: 'Tiyanak', order: 2, sound: 'cry', what: 'It cries like a lost baby until someone kind picks it up.', hunts: 'Hurts the one who carried it in, or whoever sleeps beside them.', weak: ['garlic', 'holy', 'bell'], enters: ['store', 'dining'], blocks: ['inside'], safe: ['prayer'],
    lore: 'The one who carries it is innocent. Look at the bundle, not the person. Those it leads astray get free by wearing their clothes inside out, or by making a great noise.', differs: 'Some say it is the spirit of a child who died without baptism. In Mindanao some tell of a demon born in a graveyard. We only say: do not follow the crying.' },
  { id: 'tikbalang', name: 'Tikbalang', order: 2, sound: 'hoof', what: 'Tall, bony, with a horse\'s head and knees too high. It makes travelers walk in circles.', hunts: 'Leads away someone near the front door, or someone who sleeps alone. They may find their way back.', weak: ['mirror', 'ash'], enters: ['hall'], blocks: ['inside'], safe: ['prayer'],
    lore: 'Wear your shirt inside out and the road straightens. In its mane grow three thick golden hairs. Whoever plucks them can tame it.', differs: 'Some call it a guardian of the woods, some a trickster. When rain falls while the sun shines, people say two of them are getting married.' },
  { id: 'kapre', name: 'Kapre', order: 1, sound: 'smoke', what: 'A giant who sits in the big balete tree and smokes.', hunts: 'Steals from your stores, and scares whoever sleeps in the largest rooms or the hall.', weak: ['salt', 'ash'], enters: ['sala', 'attic'], blocks: ['offer'], safe: ['prayer'],
    lore: 'Look for the ember in the dark, higher than a man\'s head. It seldom kills. It plays tricks and gets people lost, and it grows fond of some of them.', differs: 'Many stories make it a friend for life. Others say its smoke makes you forget the way home.' },
  { id: 'whitelady', name: 'White Lady', order: 2, sound: 'cold', what: 'Someone who died waiting, and is still waiting.', hunts: 'Drawn to people in mourning and to the old, wherever they sleep. The cold does the rest.', weak: ['holy', 'mirror', 'ash'], enters: ['east', 'west', 'sala'], blocks: ['candle'], safe: ['prayer'],
    lore: 'She has no breath and no footprints, and mirrors do not hold her. The scent of flowers comes first. She wants a candle and a prayer more than she wants you.', differs: 'Every town has its own. The most famous one stands on Balete Drive in Quezon City. She is always somebody\'s daughter.' },
  { id: 'nuno', name: 'Nuno', order: 3, sound: 'mutter', what: 'The old man of the mound. Small, ancient, and easily offended.', hunts: 'Curses whoever sleeps on the ground floor or in the room beside it. The touched limb swells.', weak: ['salt', 'bell', 'tawas'], enters: ['store'], blocks: ['offer'], safe: ['prayer'],
    lore: 'Say "tabi-tabi po" when you pass its mound: excuse me, please. It curses with its spit. A healer reads the cause in melted alum, and the cure is an apology.', differs: 'Some say a nuno is an ancestor, others an earth spirit. Food for it is cooked without salt.' },
  { id: 'mangkukulam', name: 'Mangkukulam', order: 3, sound: 'quiet', what: 'Not a monster. A living person who works harm with a doll, a pin and a candle.', hunts: 'Hurts anyone in the house except those in the same room. Distance does not matter.', weak: ['tawas', 'tail'], enters: [], blocks: ['lock'], safe: [],
    lore: 'Every mark is human, so one mark means nothing. Look for two. Healers use a stingray\'s tail to drive the harm back to the one who sent it.', differs: 'The word covers feared witches and also healers whom people were afraid of. Many were blamed who did nothing. Be sure.' },
];

/* pages: every creature whose page lists the mark (creature is the first of them). where: which part shows it. needs: tool id or null (lamp or ear).
   how: what must be seen or heard. soft marks can also be innocent: why = TAGS ids that explain them. sure marks never are. */
const S = (id, creature, name, where, how, why, needs, pages) => ({ id, creature, pages: pages || [creature], name, where, how, needs: needs || null, sure: !why && !needs, why: why || [] });
const SIGNS = [
  S('eyes', 'aswang', 'Upside-down reflection', 'eyes', 'Your lamp flame stands upside down in both eyes.'),
  S('lip', 'aswang', 'No groove under the nose', 'mouth', 'The skin between nose and lip is perfectly smooth.'),
  S('dogshadow', 'aswang', 'Shadow of a dog', 'shadow', 'The shadow on the wall has a snout and two pointed ears.'),
  S('veins', 'aswang', 'Red eyes', 'eyes', 'The whites of the eyes are full of red veins.', ['sleepless', 'grief']),
  S('tiktik', 'aswang', 'Clicking', 'sound', 'A soft tik, tik, tik. It gets quieter when you bring the lamp close.', ['watch', 'gecko']),
  S('tongue', 'manananggal', 'Thread-thin tongue', 'mouth', 'When they speak, a tongue as thin as string flicks out and back.'),
  S('wings', 'manananggal', 'Folded wings', 'shadow', 'The shadow has two folded bat wings behind the shoulders.'),
  S('waist', 'manananggal', 'Band around the waist', 'waist', 'A tight band of cloth at the waist, a dark line just above it.', ['backache']),
  S('oil', 'manananggal', 'Oiled skin', 'skin', 'Face and arms shine with oil. The rain runs off in beads.', ['liniment', 'cook']),
  S('flap', 'manananggal', 'Something flaps', 'sound', 'Leather or feathers beat twice, close by, then stop.', ['birds', 'umbrella']),
  S('oldeyes', 'tiyanak', 'Old eyes in the bundle', 'bundle', 'Between the folds, two wrinkled old eyes look back at you.'),
  S('teeth', 'tiyanak', 'Teeth in the bundle', 'bundle', 'The small dark mouth in the cloth has rows of needle teeth.'),
  S('claw', 'tiyanak', 'A gripping hand', 'bundle', 'A tiny hand with long black nails holds the edge of the cloth.'),
  S('cry', 'tiyanak', 'Crying', 'sound', 'The bundle cries in short, even sobs, always the same length.', ['animals', 'birds']),
  S('squirm', 'tiyanak', 'It moves too strongly', 'bundle', 'The bundle kicks hard enough to shake the arms that hold it.', ['animals', 'birds']),
  S('knees', 'tikbalang', 'Wrong knees', 'legs', 'The knees sit too high and bend the wrong way.'),
  S('horseshadow', 'tikbalang', 'Shadow of a horse', 'shadow', 'The shadow on the wall has a long horse\'s head and a mane.'),
  S('mane', 'tikbalang', 'Golden hairs', 'neck', 'Three thick golden hairs like wire grow from the back of the neck.'),
  S('hoof', 'tikbalang', 'Hard steps', 'sound', 'Each step knocks on the stone: clop, clop.', ['clogs']),
  S('grass', 'tikbalang', 'Grass and burrs', 'clothes', 'Long grass and burrs hang from the sleeves and hem.', ['farmer', 'animals']),
  S('giant', 'kapre', 'Huge shadow', 'shadow', 'The shadow is twice as tall as the visitor and sits with its knees up.'),
  S('hairhand', 'kapre', 'Hairy hands', 'hands', 'Coarse black fur covers the back of the hands and runs up the sleeves.'),
  S('ember', 'kapre', 'A glowing ember', 'dark', 'In the dark behind them, a red point glows and fades.', ['smoker', 'charcoal']),
  S('smoke', 'kapre', 'Smoke on the breath', 'smoke', 'Smoke curls from the mouth and nose as they talk.', ['smoker', 'cook']),
  S('bark', 'kapre', 'Bark and leaves', 'clothes', 'Flakes of bark and small leaves are caught in hair and collar.', ['wood', 'herbs']),
  S('breath', 'whitelady', 'No breath', 'breath', 'The night is cold. Everyone\'s breath shows. Theirs does not.'),
  S('flame', 'whitelady', 'The lamp bows', 'lamp', 'Your flame leans toward them and shrinks, with no wind.'),
  S('drip', 'whitelady', 'Rain that leaves no mark', 'feet', 'Water runs from the hem, but the floor under them stays dry.'),
  S('pale', 'whitelady', 'Bloodless hands', 'hands', 'The hands are white as wax and the nails are gray.', ['sick', 'sleepless']),
  S('petals', 'whitelady', 'White petals', 'clothes', 'Small white petals drop from the clothes, one by one.', ['flowers', 'grief']),
  S('ears', 'nuno', 'Long ears', 'head', 'The ears are long, with hair at the pointed tips.'),
  S('smallshadow', 'nuno', 'Small shadow', 'shadow', 'The shadow is knee-high, bearded, and wears a wide hat.'),
  S('earth', 'nuno', 'Earth on the hands', 'hands', 'Dry earth is packed under the nails and falls in crumbs.', ['digs', 'farmer']),
  S('ants', 'nuno', 'Ants', 'clothes', 'A line of ants walks up one sleeve and into the collar.', ['sweets', 'herbs']),
  S('mutter', 'nuno', 'Muttering', 'sound', 'A low muttering goes on even while the lips are closed.', ['prays', 'sums']),
  S('pins', 'mangkukulam', 'Rows of pins', 'neck', 'A row of long pins shines inside the collar.', ['sews', 'barber']),
  S('doll', 'mangkukulam', 'A small cloth arm', 'pocket', 'The arm of a cloth doll sticks out of a pocket.', ['toys', 'keepsake']),
  S('thread', 'mangkukulam', 'Black thread', 'fingers', 'Black thread is wound tightly around one finger.', ['sews', 'forgets']),
  S('wax', 'mangkukulam', 'Black wax', 'sleeves', 'Drops of dark candle wax have dried on both cuffs.', ['candles', 'prays']),
  S('lock', 'mangkukulam', 'A lock of hair', 'belt', 'A lock of someone\'s hair, tied with string, hangs at the belt.', ['keepsake', 'barber', 'grief']),
  S('t_empty', 'whitelady', 'Empty mirror', 'mirror', 'The mirror shows the doorway and the rain. Nobody stands in it.', null, 'mirror'),
  S('t_horse', 'tikbalang', 'Long face in the mirror', 'mirror', 'In the mirror the face is a horse\'s, and it knows you saw.', null, 'mirror'),
  S('t_salt', 'manananggal', 'Burned by salt', 'hands', 'The salt hisses on the skin.', null, 'salt', ['manananggal', 'nuno', 'kapre']),
  S('t_garlic', 'aswang', 'Afraid of garlic', 'mouth', 'They pull back from the garlic with the lips off the teeth.', null, 'garlic', ['aswang', 'tiyanak']),
  S('t_vinegar', 'aswang', 'Burned by vinegar', 'skin', 'Where the vinegar lands, the skin smokes.', null, 'vinegar', ['aswang', 'manananggal']),
  S('t_holy', 'whitelady', 'Holy water', 'skin', 'The water does not wet them. It goes through, or it boils.', null, 'holy', ['whitelady', 'tiyanak']),
  S('t_bell', 'nuno', 'Cannot stand the bell', 'head', 'At the first stroke there is a howl, and hands go over the ears.', null, 'bell', ['nuno', 'tiyanak']),
  S('t_hooves', 'tikbalang', 'Hoof prints in the ash', 'feet', 'Two hoof prints in the ash, where two feet stand.', null, 'ash'),
  S('t_giant', 'kapre', 'Giant prints in the ash', 'feet', 'One bare print fills the whole step.', null, 'ash'),
  S('t_none', 'whitelady', 'No prints in the ash', 'feet', 'They walked across the ash. It lies smooth.', null, 'ash'),
  S('t_tawas', 'mangkukulam', 'A shape in the alum', 'tool', 'The melted alum hardens into a small crooked figure.', null, 'tawas', ['mangkukulam', 'nuno']),
  S('t_tail', 'aswang', 'Afraid of the stingray tail', 'face', 'They see the tail in your hand and every muscle stops.', null, 'tail', ['aswang', 'manananggal', 'mangkukulam']),
];

/* marks: creature id -> [react, sign id]. pages: every creature this tool tests for. start: uses at the start of a normal run. nightly: refilled to this each dusk. */
const TOOLS = [
  { id: 'lamp', name: 'Oil lamp', start: 0, pages: [], marks: {}, text: 'Your light. It burns oil while it is lit.', use: 'Move it slowly.' },
  { id: 'mirror', name: 'Hand mirror', start: 2, nightly: 2, marks: { whitelady: ['empty', 't_empty'], tikbalang: ['other', 't_horse'] }, text: 'Shows what stands there. Two looks a night, then it fogs.', use: 'You turn the mirror toward the door.' },
  { id: 'salt', name: 'Rock salt', start: 1, marks: { manananggal: ['burn', 't_salt'], nuno: ['flinch', 't_salt'], kapre: ['flinch', 't_salt'] }, text: 'Spirits eat their food without it. Some burn at its touch.', use: 'You drop a pinch in their palm.' },
  { id: 'garlic', name: 'Garlic', start: 1, marks: { aswang: ['flinch', 't_garlic'], tiyanak: ['silence', 't_garlic'] }, text: 'Hung in windows since before the church was built.', use: 'You hold up a crushed clove.' },
  { id: 'vinegar', name: 'Cane vinegar', start: 2, marks: { aswang: ['burn', 't_vinegar'], manananggal: ['burn', 't_vinegar'] }, text: 'Sour enough to wake the dead. That is the idea.', use: 'You flick a few drops.' },
  { id: 'holy', name: 'Holy water', start: 2, marks: { whitelady: ['empty', 't_holy'], tiyanak: ['burn', 't_holy'] }, text: 'From the font at San Telmo. There is not much left.', use: 'You sprinkle the doorway.' },
  { id: 'bell', name: 'Brass bell', start: 2, marks: { nuno: ['cover', 't_bell'], tiyanak: ['silence', 't_bell'] }, text: 'A loud, clean noise. Old things hate it.', use: 'You ring it once.' },
  { id: 'ash', name: 'Hearth ash', start: 2, marks: { tikbalang: ['prints', 't_hooves'], kapre: ['prints', 't_giant'], whitelady: ['noprints', 't_none'] }, text: 'Spread it on the step and see what walks there.', use: 'You throw ash on the step and ask them to come one pace closer.' },
  { id: 'tawas', name: 'Alum and candle', start: 1, marks: { mangkukulam: ['shape', 't_tawas'], nuno: ['shape', 't_tawas'] }, text: 'Healers melt alum over a flame and read the shape it takes.', use: 'You melt the alum and let it drip into water.' },
  { id: 'tail', name: 'Stingray tail', start: 0, marks: { aswang: ['flinch', 't_tail'], manananggal: ['flinch', 't_tail'], mangkukulam: ['flinch', 't_tail'] }, text: 'A dried stingray\'s tail, long as a whip. You do not have to swing it.', use: 'You let them see the tail.' },
];
for (const t of TOOLS) t.pages = Object.keys(t.marks);

/* The house: an old wood-and-stone house, two floors and an attic. near: rooms that share a wall, a stair or a door. x, y: place in the cut view (0 to 3, floor 0 to 2). */
const ROOMS = [
  { id: 'hall', name: 'Carriage hall', floor: 0, x: 0, w: 2, beds: 3, near: ['store', 'sala'], text: 'Stone floor, big front doors. Things that lead people away find them here first.' },
  { id: 'store', name: 'Storeroom', floor: 0, x: 2, w: 2, beds: 3, near: ['hall', 'kitchen'], text: 'Rice sacks and packed earth. Close to whatever lives in the ground.' },
  { id: 'sala', name: 'Sala', floor: 1, x: 0, w: 1.4, beds: 4, near: ['hall', 'dining', 'east', 'attic'], text: 'The big room with the capiz windows. Four can sleep here, and four pairs of ears are good.' },
  { id: 'dining', name: 'Dining room', floor: 1, x: 1.4, w: .8, beds: 3, near: ['sala', 'kitchen', 'west'], text: 'Long table, portraits, a floor that creaks when anyone gets up.' },
  { id: 'kitchen', name: 'Kitchen', floor: 1, x: 2.2, w: .8, beds: 2, near: ['dining', 'store'], text: 'Garlic, salt and vinegar on every wall. The Aswang and the Manananggal will not hunt in here.' },
  { id: 'prayer', name: 'Prayer room', floor: 1, x: 3, w: .5, beds: 2, near: ['west'], text: 'Two beds, many saints. Spirits stay out. A living person does not have to.' },
  { id: 'east', name: 'East bedroom', floor: 1, x: 3.5, w: .5, beds: 2, near: ['sala', 'attic'], text: 'A real bed. The wounded mend here in one night.' },
  { id: 'west', name: 'West bedroom', floor: 1, x: 4, w: .5, beds: 2, near: ['dining', 'prayer', 'attic'], text: 'Your grandmother\'s room. The wounded mend here in one night.' },
  { id: 'attic', name: 'Attic', floor: 2, x: 1, w: 2.5, beds: 3, near: ['sala', 'east', 'west'], text: 'Right under the roof. You hear the rain, and anything that lands.' },
];
const ROOM = Object.fromEntries(ROOMS.map(r => [r.id, r]));
/* A visitor or guest with something in their arms shows bundle:'bundle' and nothing else. Which one it is, is for the player to find out. */
const BUNDLES = [
  { id: 'foundling', name: 'A crying bundle', text: 'I found it by the road. It was crying. What else could I do?' },
  { id: 'puppy', name: 'A wet puppy in a cloth', text: 'It was crying by the road. I have not looked. I was afraid to look.' },
  { id: 'piglet', name: 'A piglet in a blanket', text: 'It is a pig. Do not laugh. He is all that is left of the litter.', why: 'animals' },
  { id: 'hen', name: 'A brooding hen in a shawl', text: 'It is only my best hen. She cries like that when she is wet.', why: 'birds' },
];
/* ---------- words ---------- */
/* k: at the door. a: turned away. t: let in. x: accused. m: mornings. b: with someone they love in the house. s: the secret, told after some nights under your roof. */
const LINES = {
  rosa: { k: ['I saw your lamp from the market. It is the only one left.', 'I can mend your curtains. I can mend anything, if you open.'], a: 'I hemmed your mother\'s burial dress. Good night, then.', t: 'Thank you. I will sit where I can see the door.', x: 'You are looking at me the way they looked at my aunt. She was innocent too.', m: ['I counted stitches until four. It helps.', 'Your quilt had a hole. It does not now.'], b: 'You are thin. Did you eat? Do not answer, I can see it.', s: 'Kulas asked me to leave with him on the last ferry. I said I had a dress to finish. There was no dress.' },
  ising: { k: ['Good evening. I know how this looks. Let me explain it in order.', 'The school roof is gone. I saved the attendance book.'], a: 'I see. I would mark that answer wrong.', t: 'Thank you. I will be no trouble, and I will correct your spelling.', x: 'Show me your reasoning. Step by step. Please.', m: ['I read by the window until it was light. Nobody asked what I was reading.', 'Eleven of my pupils got out before the bridge went. I keep counting them.'], b: 'You snore, you know. It is the best sound I have heard all week.', s: 'I was offered a post in Manila. The letter is three months old. I have not told Rosa.' },
  berto: { k: ['River\'s in my kitchen. Got any room?', 'Forty years on that water. Never saw it climb stairs.'], a: 'Hm. I have slept in worse than rain.', t: 'Good. I will take the floor. My back prefers it.', x: 'Me? I am too old to be anything but myself.', m: ['Slept like an anchor.', 'Wind is turning. You feel it in the knee first.'], b: 'There you are. I was not worried. Who says I was worried?', s: 'I cannot see the far bank anymore. Kulas has been reading the water for me. Nena does not know.' },
  nena: { k: ['Open up, open up, I am standing in a river!', 'I brought dried fish! Now you have to let me in.'], a: 'After all the fish I gave you at a loss! At a loss!', t: 'Good. Where is your kitchen? Never mind, I smell it.', x: 'Say that again, louder, so your ancestors can hear you!', m: ['Who puts sugar in vinegar? Who raised you people?', 'I heard nothing. I was snoring. Ask anyone.'], b: 'Look at him, wet to the bone. Thirty-four years I tell him: hat.', s: 'I talk loudly because of the quiet at home. We had a boy. The river has him. Berto and I never say it.' },
  anselmo: { k: ['Peace to this house. I would rather be inside it.', 'The church doors would not hold. I did ask them to.'], a: 'Then I will pray for you from out here. It is a short walk to God tonight.', t: 'Bless you. Is there coffee? That was not a prayer. It could be.', x: 'I have heard confessions for forty years. This is what fear sounds like. I forgive it.', m: ['I said morning prayers for everyone, twice for the ones who laughed.', 'I dreamed the bells rang. The bells are in the river.'], b: 'You brought the broom, Sion. Of course you brought the broom.', s: 'I have not heard an answer to a prayer in nine years. I keep the hours anyway. Someone should.' },
  sion: { k: ['Is this the house with the lamp? Good. My knees chose it.', 'Don\'t mind me, child. I only need a chair and a wall.'], a: 'Well. Saint Anthony will find me another door.', t: 'There. A good chair. God sees a good chair.', x: 'At my age it is almost a compliment.', m: ['I swept your stairs. Do not thank me, thank the stairs.', 'I counted one bead for each of you. I had beads left over. I did not like that.'], b: 'I saved you a card. No, I am not telling you which.', s: 'I pretend to forget things. People tell an old woman more when they think it will not stay.' },
  tomas: { k: ['Police. Tomas Lacson. You know me. Open the door.', 'I have checked every house on the plaza. Yours is the last with people in it.'], a: 'That is your right. I will write down that it was your right.', t: 'I will take the first watch. Do not argue.', x: 'Put it in writing. Then look at me and say it again.', m: ['Two noises, ten past two. I wrote them down.', 'I walked the hall. The hall was fine. I was not.'], b: 'At least one person here tells me the truth. Even if it is only about my hair.', s: 'I saw who cut the ferry rope last year. I let him go. He had a family on board. I would do it again.' },
  kulas: { k: ['Evening. I would have used the window, but I am trying to be better.', 'The ferry is gone. I am what is left of the ferry.'], a: 'Fair. I would not let me in either.', t: 'You will not regret it. You may count the spoons.', x: 'For once in my life I did not do it. Funny, no?', m: ['Quiet night. I do not trust those.', 'Someone here sleeps with their shoes on. I am only saying.'], b: 'You kept a chair for me. No, you did. I saw you move the basket.', s: 'The boxes I carried at night were medicine. Doring paid in goats. I have never known what to do with goats.' },
  ambo: { k: ['The graves are under water. I thought I should say it to someone.', 'No hurry. I am used to people who do not answer.'], a: 'All right. We will meet later. Everyone does.', t: 'Kind of you. I will leave the shovel outside. It upsets people.', x: 'I buried your father with these hands. Look at them well.', m: ['Everyone was breathing. I checked. It is a habit.', 'Good earth, under this house. I only mention it.'], b: 'She has eaten? She has dry shoes? Then I am a rich man.', s: 'Tinay\'s mother is not in the grave with her name on it. She left us. I dug it so the child could have somewhere to bring flowers.' },
  tinay: { k: ['It\'s Tinay! From the church steps! Garlands, two for five!', 'Please, it is so dark, I walked with my eyes shut and it was the same.'], a: 'Oh. Okay. Okay. Can I leave the flowers? They will drown with me.', t: 'Thank you thank you thank you. I\'ll be so quiet. Is that a radio?', x: 'I sold you flowers on Sunday. You said they smelled like your mother.', m: ['I hung sampaguita on the stairs. It smells less like fear now.', 'Something walked over my head all night. Maybe a cat. A big, big cat.'], b: 'Lolo, you are staring at the door again. I am here. Look, here.', s: 'I know the grave is empty. I have always known. Don\'t tell Lolo. The flowers are for him.' },
  doring: { k: ['You have salt on the step. Good. Now move it and let me by.', 'The hill is talking tonight. I did not like what it said.'], a: 'Remember this when your stomach hurts.', t: 'Hm. Your house is worried. I will burn something for it.', x: 'Every town needs a witch to blame. I am used to it. I still set your arm when you were six.', m: ['Drink this. Do not ask.', 'The air in the hall is wrong. Not all of it. A piece.'], b: 'You tie that knot the way I showed you. Good. Tighter.', s: 'I send the bad fevers to the nurse. At night, by the back way, so neither of us has to be thanked.' },
  lina: { k: ['I am a nurse. If anyone is hurt in there, you want this door open.', 'Forgive the hour. The clinic has no roof and I have no feeling in my feet.'], a: 'Then boil your water. Keep wounds dry. Please. I mean it.', t: 'Thank you. Who is hurt? Do not be brave about it.', x: 'You are tired and frightened. Drink water. Then think again.', m: ['Pulse, pulse, pulse. All of you have one. A good morning.', 'I slept two hours. That is a feast.'], b: 'You took your medicine? Show me the spoon.', s: 'I failed the board exam. Twice. The doctor knew and let me work, because there was no one else.' },
  goyo: { k: ['That hinge is loose. I can fix it from the inside.', 'Hill\'s sliding. House went with it. I was in the yard. Lucky.'], a: 'Sure. Sure. That door will not hold, though. Top hinge.', t: 'Thanks. I will look at your roof before I sleep.', x: 'I built this door you want to throw me out of.', m: ['Fixed the third stair. It was going to get somebody.', 'Something leaned on the wall last night. The wall leaned back. Good wood.'], b: 'Play the one about the boat. No, the other one about the boat.', s: 'Caloy was seven. I let go of his hand to buy a mango. That is how he lost his eyes. He tells people he was born so.' },
  caloy: { k: ['I followed the sound of rain on tin. You have a very fine roof.', 'Someone in there is holding their breath. Is it you?'], a: 'I understand. Which way is the road? No, do not point.', t: 'Thank you. This room is bigger than it was in my head.', x: 'I cannot see your face. Tell me you are crying at least.', m: ['Somebody walked past me at three. They did not have the weight they have by day.', 'I tuned to your gecko. He is a little flat.'], b: 'Goyo is here. I heard him pretend not to limp.', s: 'I remember the color yellow. I have never told Goyo. He would ask what else I remember.' },
  mameng: { k: ['It is Mameng! You owe me four pesos and a dry place to stand.', 'My shop is floating. I watched the sardines go by.'], a: 'I will remember this. I will write it in the book. With interest.', t: 'Good. We will call it two pesos.', x: 'I gave credit to this whole town! Would a monster give credit?', m: ['Someone took two eggs. I am not angry. I am counting.', 'I kept the ledger dry. At least the truth is dry.'], b: 'Stand straight. You are thin. Eat. Not that, that is for sale.', s: 'I burned half the ledger on the first night. Nobody owes me now. Do not tell them, they will stop being polite.' },
  intoy: { k: ['I lit every lamp on the plaza, boss. They all went out. One after another. Toward me.', 'Hey! Hey, it is me, it is Intoy, I run fast but not that fast!'], a: 'Boss. Boss, it is right there at the corner. Boss.', t: 'You are the best. I will do your lamps for free, forever, or a month.', x: 'Is this because of the eggs?', m: ['I topped up the oil. The dark was looking at it.', 'I was not scared. I was sitting up all night with a stick for no reason.'], b: 'Ma, not in front of people.', s: 'One lamp stayed lit, at the end of Calle Real. Someone was standing under it. They had my face. I have not lit that one since.' },
  sepa: { k: ['Do you have room for an old woman and eleven dolls? Ten. One is swimming.', 'I made you a doll once. You bit its ear off. May I come in?'], a: 'Oh, dear. Then take this one. She is afraid of rain.', t: 'What a warm house. The dolls say thank you. I do their voices.', x: 'My hands shake too much to be a villain, dear.', m: ['I sewed little coats out of your curtain. I should have asked.', 'I do not sleep much now. I sit and sew, and listen to who else is awake.'], b: 'Forty-eight years old and no scarf. Look at him. No scarf.', s: 'Each doll is a child I taught to sew. I keep one for every child who moved away. There are so many now.' },
  ramon: { k: ['The radio said the storm would pass by Tuesday. Then the radio stopped.', 'It is ten past nine. In case you were wondering how long I have been standing here.'], a: 'Noted. Nine fourteen.', t: 'Thank you. Your clock is six minutes slow. It has been bothering me from the street.', x: 'I would like to point out that I am very bad at lying. Ask my mother.', m: ['I got the radio to speak for a minute. It was a dance band. Then a voice that knew my name.', 'Your clock stopped at three. I started it. It stopped at three.'], b: 'Yes, Mother. I ate. Yes, Mother. Rice.', s: 'I answer letters in the newspaper, as "Lonely in San Telmo." Someone writes back. Her spelling is perfect.' },
  andoy: { k: ['Evening. Fields are gone. Thought I would try here.', 'Dog would not come past your gate. Then he did. So I came too.'], a: 'All right. All right. Come on, dog.', t: 'Thank you. Dog can stay by the door. He likes doors.', x: 'I don\'t know how to argue. I just know it is not so.', m: ['Dog growled twice. Then he put his head on my foot.', 'If the rain stops today, half the rice may stand. It will not stop today.'], b: 'There you are. I kept the dry side for you.', s: 'I sold the good carabao in May. I told Pilar he was stolen. She lit a candle for him. Every night she lights it.' },
  pilar: { k: ['I have Governor under my coat. He is a rooster. Please, he is very upset.', 'Forty hens this morning. I do not want to say the number now.'], a: 'Not even the hens? They have done nothing to you.', t: 'God reward you. I will make eggs. Not from friends. Only from acquaintances.', x: 'Look at my hands. These hands have only ever fed things.', m: ['Governor did not crow today. He always crows. I do not like it.', 'I made rice cakes. Eat. Grief is worse on an empty stomach.'], b: 'You left your hat in the field. You went back for it, didn\'t you? Foolish man.', s: 'I know Andoy sold the carabao. I light the candle so he will tell me. He is very slow, my husband.' },
  elias: { k: ['Friend! You need a haircut and I need a roof. Fate, no?', 'I have the news from every street. It is short. There are no streets.'], a: 'Ha. Good one. ...It is a joke, yes?', t: 'You have saved the best mustache in San Telmo.', x: 'I have held a razor to every throat in this town. If I were bad, friend, you would know.', m: ['I offered three shaves. Nobody wants a blade near them. I understand.', 'Did you hear? No? Me neither. That is what worries me.'], b: 'She is here! Then I can stop talking. No, I cannot.', s: 'I talk because Remy comes home from bad births and cannot. If I stop, the house goes quiet, and she hears it.' },
  remy: { k: ['I was at a birth. Mother and child are safe on the hill. Now I would like to be safe.', 'I have clean cloth and steady hands. You may need both.'], a: 'I have been turned away before. Usually by husbands. They always call me back.', t: 'Thank you. Boil some water. Not for anything. It calms people.', x: 'I was the first person who ever held you. I will remember that for both of us.', m: ['Everyone breathing. I listened at each door.', 'Fear makes people hold their breath. Let it go. There.'], b: 'He is talking, so he is well. Let him talk.', s: 'I have caught two hundred and six babies. None of them mine. Elias paints the little room again every year.' },
  teban: { k: ['Bread! It is wet, but it is bread. May the baker come in with it?', 'The oven went out. Thirty years, never once. Then a wind came down the chimney like a hand.'], a: 'Take the bread at least. It is no good to me out here.', t: 'Ah. Warm. Show me your stove and I will show you breakfast.', x: 'My grandfather came here with one pot. They said this at his door as well.', m: ['I made pan de sal from almost nothing. Mostly nothing. Eat while it is hot.', 'I nailed the back shutter. Something had been trying the latch. Politely.'], b: 'Mameng. You look well. You look dry. I mean well.', s: 'I asked Mameng to marry me in 1921. She said, ask me when you can afford it. I can afford it now. I bring her bread instead.' },
  celia: { k: ['I would not have come. But the piano began to play, and I live alone.', 'I will not stay long. I only do not want to be the last one on the hill.'], a: 'It is all right. I know the way to an empty house.', t: 'Thank you. If you hear me cough, it is only coughing.', x: 'If I were what you say, I would have gone to him by now.', m: ['I dreamed in a minor key.', 'Someone was humming a waltz under the floor. It was one my husband wrote. Nobody else has the music.'], b: 'You play it too slowly. No. Go on. It was meant to be slow.', s: 'His debts were not cards. He was paying for a boy\'s music lessons. He never said whose. Caloy does not know.' },
};
const pool = {
  again: ['You sent me away last night. I am asking again.', 'I found a boat to lie under. I would rather not do that twice.', 'You were wrong about me. I am not angry. I am only wet.'],
  astray: ['I walked until I came to the same tree four times. Then I wore my shirt inside out and there was your lamp.', 'I heard you calling me from the road. You were not calling me, were you?'],
  called: ['I heard you call. I followed your voice the whole way. Was it your voice?', 'You came back for me. I had stopped shouting. I want you to know that.'],
  hurt: ['It is not deep. It is only that it was so quiet.', 'I did not see it. I smelled it. Then I was on the floor.', 'My arm is cold. The rest of me is not.', 'Do not fuss. No, do fuss. Sit here a minute.'],
  bad: ['I slept through it. I will not forgive myself for that.', 'I made their bed. I did not know what else to do with my hands.', 'Do not say it was nobody\'s fault. Say who it was.', 'One cup too many on the table. I put it back.', 'I heard the door. I told myself it was the wind.'],
  last: ['We are all here. Light everything.', 'If I go to that window, will you hold my coat?', 'I am not brave. I am only on this side of the door.', 'Tell me one thing you will do tomorrow. Anything.'],
};
const TO = { celia: 'caloy', sion: 'sepa', tomas: 'elias' }; // the line b is meant for this one, otherwise for the first of their ties
const HOMES = { market: 'Over the shops by the market.', river: 'On the river bank, past the ice plant.', church: 'Behind the church, the blue gate.', plaza: 'On the plaza, across from the bandstand.', cemetery: 'By the cemetery wall.', hill: 'Up the hill road, near the balete tree.', fields: 'Out in the rice fields.' };
const ROADS = [
  { id: 'river', name: 'the river road', closed: 'The river road is under water.', say: 'By the river road.' }, { id: 'hill', name: 'the hill road', closed: 'The hill road slid away at noon.', say: 'Down the hill road.' },
  { id: 'church', name: 'the church road', closed: 'A mango tree fell across the church road. Nobody can pass.', say: 'Along the church road.' }, { id: 'market', name: 'the market road', closed: 'Wires are down on the market road. Nobody can pass.', say: 'Through the market road.' },
];
const QUESTIONS = [
  { id: 'home', text: 'Where do you live?', check: 'the notebook page' }, { id: 'family', text: 'Who waits for you at home?', check: 'the notebook page' },
  { id: 'road', text: 'Which road did you take?', check: 'tonight\'s board by the door' }, { id: 'last', text: 'Who were you with today?', check: 'who has been in your house since yesterday' },
  { id: 'about', text: 'What is that?', check: 'the habits on the notebook page' },
];
/* reason given for a mark, by TAGS id: [own, borrowed from someone]. A creature uses the same words. Only the notebook tells which is true. */
const REASON = {
  sews: ['I sew. You know I sew.', 'sews, and I helped with the hems.'], sleepless: ['I have not slept. I never sleep.', 'kept me up all night.'], forgets: ['It is so I do not forget something. I forget what.', 'tied it, so I would remember.'], umbrella: ['My umbrella. The rib is broken.', 'lent me that old umbrella.'],
  smoker: ['Just a smoke. My one pleasure.', 'smokes. I was standing close.'], backache: ['It is a binder, for my back.', 'lent me a binder for my back.'], cook: ['I have been at the stove all day.', 'was frying, and I stood too near.'], clogs: ['My wooden clogs. They are loud, I know.', 'lent me these wooden clogs.'],
  candles: ['Candles. I handle them every day.', 'had me carry the candles.'], prays: ['I was praying. You should too.', 'taught me the prayer. I cannot stop saying it.'], watch: ['My watch. It is loud, but it is honest.', 'gave me this watch to keep dry.'], gecko: ['That is my gecko. He lives in my pocket.', 'asked me to carry the gecko.'],
  digs: ['I dig for a living. It does not wash off.', 'needed help digging a ditch.'], flowers: ['Sampaguita. I work with them all day.', 'put flowers in my coat, for luck.'], sweets: ['Sugar in my pocket. They love me.', 'gave me sweets. They melted.'], herbs: ['I was in the woods for bark and leaves.', 'sent me to the woods for leaves.'],
  liniment: ['Coconut oil, for my joints.', 'rubbed me with coconut oil. It helps.'], wood: ['Timber. I work with it. Look at my sleeves.', 'needed a beam carried.'], keepsake: ['It belonged to my mother. Please do not touch it.', 'gave me that to keep safe.'], sums: ['I was counting what people owe me.', 'made me learn the accounts by heart.'],
  charcoal: ['Charcoal. I haul it, it still glows.', 'gave me a pan of coals to carry.'], birds: ['It is my bird. She is cold.', 'gave me a bird to keep warm.'], toys: ['I make them. This one is not finished.', 'made it for my niece.'], farmer: ['I came straight from the fields.', 'needed hands in the rice field.'], animals: ['I keep animals. You know how it is.', 'asked me to bring one of the animals.'],
  barber: ['From my shop. It is a barber\'s thing.', 'cut my hair today, and he is careless.'], grief: ['I am in mourning. Leave it.', 'is in mourning, and I sat with her.'], sick: ['It is my lungs. It is not catching.', 'has the fever. I may have it too.'],
};
const SHRUG = ['I do not know. It has been a strange night.', 'What? Oh. I had not noticed.', 'Is that what you want to talk about? Now?', 'Please. Let us talk about it inside.', 'I cannot explain it. Can you explain any of this?'];
const NOTHING = ['There is nothing there. Are you all right?', 'What do you mean? I do not see it.'];

const ABILITIES = {
  heal: { name: 'Heals', text: 'Each dusk, one wounded guest gets well.' }, mend: { name: 'Bars the room', text: 'Nothing can enter their room, from the yard or from the hall.' }, cook: { name: 'Cooks', text: 'Each dusk, one more use of salt, garlic or vinegar.' },
  pray: { name: 'Prays', text: 'The White Lady, Tiyanak and Nuno do not come into their room or the rooms beside it.' }, calm: { name: 'Calms people', text: 'You lose one less trust when things go wrong.' }, watch: { name: 'Keeps watch', text: 'Nobody in their room is taken, only hurt. Nothing comes in from the yard through it. You find one more clue after an attack.' },
  fetch: { name: 'Knows the water', text: 'Brings back a true neighbor you turned away, if one is still out there.' }, dig: { name: 'Counts the living', text: 'Each dusk, says how many in the house are not breathing right.' }, lore: { name: 'Reads signs', text: 'After an attack, names the kind that did it. Brings alum every third night.' },
  ears: { name: 'Good ears', text: 'Tells you what they hear when someone is at the door.' }, trade: { name: 'Has supplies', text: 'Every second dusk, one more use of your rarest tool.' }, oil: { name: 'Fills the lamp', text: 'A quarter more lamp oil each night.' },
  charm: { name: 'Sews charms', text: 'Keeps the Tikbalang, Tiyanak and Nuno out of their room.' }, write: { name: 'Checks the notebook', text: 'Tells you when an answer does not fit, once a night.' }, dog: { name: 'Has a dog', text: 'It growls at Aswang, Manananggal and Tikbalang, and keeps them out of the room. It also growls at anyone who smells of food.' }, gossip: { name: 'Knows everyone', text: 'One more question for each visitor.' },
};
const PREPS = [
  { id: 'salt', name: 'Salt on the sills', text: 'Nothing flies in or out tonight.', stops: ['manananggal'] }, { id: 'garlic', name: 'Garlic on every door', text: 'The Aswang will not cross it. Nobody is hunted by it tonight.', stops: ['aswang'] },
  { id: 'inside', name: 'Clothes inside out', text: 'Nobody can be led astray tonight. Not by the road, not by crying.', stops: ['tiyanak', 'tikbalang'] }, { id: 'offer', name: 'A plate for the unseen', text: 'Rice without salt, and one cigar, left by the mound and the big tree.', stops: ['nuno', 'kapre'] },
  { id: 'candle', name: 'Candles for the dead', text: 'Say the names of those you miss. The White Lady will listen instead.', stops: ['whitelady'] }, { id: 'lock', name: 'Lock one door', text: 'Choose a guest. Until morning they cannot leave the bed, hurt anyone, or be hurt.', who: true, stops: [] },
  { id: 'ash', name: 'Ash on the floors', text: 'If something walks tonight, you will find two more clues.', stops: [] }, { id: 'pairs', name: 'Watch in pairs', text: 'Nobody is taken tonight. The worst is a wound.', stops: [] },
  { id: 'broth', name: 'Hot ginger broth', text: 'Every wounded guest gets well. One more trust.', stops: [] }, { id: 'wick', name: 'Trim the wick', text: 'A third more lamp oil tonight, and a third question for everyone.', stops: [] },
  { id: 'search', name: 'Search the storeroom', text: 'Three more tool uses, whatever turns up.', stops: [] }, { id: 'tale', name: 'Ask what they know', text: 'Learn how many of tonight\'s visitors are not people.', stops: [] },
];
/* none: what is really there when nothing else is. effect: look (may stop a killing, gives a clue, may cost a heart) | stay (nothing) | wake (nobody is taken, one trust lost) | kind (oil for trust) */
const NIGHTS = [
  { id: 'steps', none: 'The hall is empty. A loose shutter knocks, and knocks, like someone walking in place.', text: 'Steps in the hall. They stop outside a door that is not yours.', options: [['look', 'Take the lamp and look'], ['stay', 'Stay still'], ['wake', 'Wake the house']] },
  { id: 'roof', none: 'A branch of the mango tree lies across the roof. It shifts when the thunder does.', text: 'Something heavy lands on the roof. It waits for the thunder before it moves.', options: [['look', 'Climb to the attic door'], ['stay', 'Listen'], ['wake', 'Bang on the walls']] },
  { id: 'crying', none: 'Nobody on the stairs. Rain is running down inside the wall, and that is how it sounds.', text: 'Someone is crying downstairs. Softly, so as not to be heard.', options: [['look', 'Go down quietly'], ['kind', 'Bring a lamp and a blanket'], ['stay', 'Let them be']] },
  { id: 'window', none: 'Nobody in the yard. The latch is worn through. You tie it shut with a curtain cord.', text: 'A capiz shutter slides open by itself. Rain blows across the floor.', options: [['look', 'Close it, and look out'], ['stay', 'Leave it']] },
  { id: 'light', none: 'The room is as you left it. A candle end is still warm. Someone here is afraid of the dark, and ashamed of it.', text: 'There is a light under one of the doors. It goes out as you notice it.', options: [['look', 'Open the door'], ['stay', 'Go back to bed'], ['wake', 'Call everyone by name']] },
  { id: 'gecko', none: 'Only the gecko, on the beam, looking at you as if you had asked for something.', text: 'The gecko calls seven times. You count, as your grandmother did. Then it calls once more, in a voice that is nearly right.', options: [['look', 'Find it'], ['stay', 'Do not answer']] },
  { id: 'chair', none: 'The chair is empty, and slowing down. A draft comes under the door at just that height.', text: 'In the sala, the rocking chair is moving. The rain covers every other sound.', options: [['look', 'Walk toward it'], ['kind', 'Say good evening, and leave a candle'], ['stay', 'Watch from the stairs']] },
  { id: 'name', none: 'Nobody in the yard. The wind blows across the mouth of the old well. It has your name, almost.', text: 'Someone calls your name from the yard. It is a voice you buried.', options: [['stay', 'Do not answer'], ['look', 'Look from the window'], ['wake', 'Sing, loudly']] },
  { id: 'radio', none: 'The radio is warm. Nobody sits beside it. The song ends. It was one voice, and an echo.', text: 'The dead radio is playing a slow song. Two people are humming along. One of them is not breathing between the lines.', options: [['look', 'Follow the song'], ['stay', 'Wait for it to end']] },
  { id: 'door', none: 'The hall is empty. The bar lies on the floor with its peg snapped. The wind is strong enough tonight.', text: 'The front door is unbarred. You barred it yourself.', options: [['look', 'Check the hall'], ['wake', 'Count everyone, now'], ['stay', 'Bar it again, and do not turn around']] },
];
const WARDS = [
  ...TOOLS.filter(t => t.pages.length).map(t => ({ id: t.id, name: t.name, beats: t.pages })),
  { id: 'inside', name: 'Clothes inside out', beats: ['tiyanak', 'tikbalang', 'kapre'] }, { id: 'offer', name: 'A plate of unsalted rice', beats: ['kapre', 'nuno'] }, { id: 'candle', name: 'A candle and a prayer', beats: ['whitelady'] },
];
for (const c of CREATURES) c.wards = WARDS.filter(w => w.beats.includes(c.id)).map(w => w.id);
const TWISTS = {
  fog: { name: 'Fog', text: 'Marks are fainter. You start with one more use of ash and salt.', tools: { ash: 1, salt: 1 }, faint: .15 }, crowd: { name: 'Full road', text: 'One more visitor each night.', crowd: 1 }, broken: { name: 'Broken mirror', text: 'No hand mirror. More of everything else.', tools: { holy: 1, ash: 1, bell: 1, tawas: 1 }, nomirror: 1 },
  dry: { name: 'Dry lamp', text: 'A quarter less oil. You start with one more heart.', oil: .75, hearts: 1 }, twins: { name: 'Two of everyone', text: 'Many will come wearing a face you already know.', twins: 1 }, secrets: { name: 'Small secrets', text: 'More people lie, for reasons of their own.', secrets: 1 },
};
const HEIRLOOMS = {
  tail: { name: 'Grandmother\'s stingray tail', text: 'Begin with two uses of the stingray tail.', tools: { tail: 2 } }, lantern: { name: 'Ship\'s lantern', text: 'A fifth more lamp oil every night.', oil: 1.2 },
  rosary: { name: 'Silver rosary', text: 'Begin with one more heart.', hearts: 1 }, almanac: { name: 'Old almanac', text: 'One more question for each visitor on the first three nights.', ask: 1 },
};
const ENDINGS = {
  all: { name: 'Everyone\'s Lamp', text: 'The sun comes up on a full house. Nobody wants to leave first. Someone starts the coffee.' }, dawn: { name: 'The Seventh Dawn', text: 'The rain stops as if someone closed a door. You count the people at your table, and the count is good.' },
  few: { name: 'A Few Chairs', text: 'You lived. So did a few others. There are many cups on the shelf that nobody takes down.' }, alone: { name: 'The Last House', text: 'The storm is over. You kept everything out. The house is very clean and very quiet.' },
  host: { name: 'One Too Many', text: 'At breakfast you count the plates. There is one more than there should be. It thanks you for the coffee, by name.' }, taken: { name: 'The Lamp Goes Out', text: 'Your light goes out before the week does. In the morning a neighbor finds the door open, and someone who looks like you in the window.' },
  cast: { name: 'The Wrong Side of the Door', text: 'They no longer believe you. They put you out, kindly, with a coat. You knock. Someone inside lifts a lamp to your face.' },
};
/* empty: chance on the last night that holding an empty room yourself costs a heart. breach: hearts lost when a wave gets in. second: chance from night 4 that two things come in one night. betray: hearts lost when a creature inside opens the door on the last night. prowl: chance that the thing from outside also reaches you when it gets in. bold: nights inside before a creature strikes twice in one night. quiet: chance that a creature rests on its first night. extra: clues beyond the needed ones. sly: how early the hard cases come. return: chance that a true neighbor comes back. */
const LEVELS = {
  gentle: { name: 'Gentle', text: 'Clear marks, more tools, more time.', visitors: [4, 4, 4, 5, 5, 5, 2], creatures: [1, 1, 1, 2, 2, 2, 1], hearts: 4, oil: 60, bold: 2, prowl: .8, betray: 2, second: .6, empty: .8, breach: 2, quiet: .7, extra: 2, sly: -.25, back: .6, waves: 6, tools: { salt: 1, garlic: 1, ash: 1, holy: 1 }, faint: -.1 },
  normal: { name: 'Normal', text: 'The storm as it was.', visitors: [4, 4, 5, 5, 5, 6, 3], creatures: [1, 1, 2, 2, 2, 3, 2], hearts: 3, oil: 45, bold: 2, prowl: 1, betray: 2, second: .75, empty: 1, breach: 3, quiet: .7, extra: 1, sly: 0, back: .4, waves: 8, tools: {}, faint: 0 },
  hard: { name: 'Hard', text: 'Fainter marks, better liars.', visitors: [4, 5, 5, 5, 6, 6, 3], creatures: [1, 2, 2, 2, 3, 3, 2], hearts: 3, oil: 38, bold: 1, prowl: 1, betray: 2, second: .9, empty: 1, breach: 3, quiet: .2, extra: 0, sly: .2, back: .3, waves: 9, tools: {}, faint: .1 },
  cruel: { name: 'Cruel', text: 'For those who sleep with the lamp off.', visitors: [5, 5, 5, 6, 6, 6, 3], creatures: [2, 2, 2, 3, 3, 3, 2], hearts: 2, oil: 32, bold: 0, prowl: 1, betray: 2, second: 1, empty: 1, breach: 3, quiet: 0, extra: 0, sly: .4, back: .2, waves: 10, tools: {}, faint: .2, locked: true },
};
const UNLOCKS = [
  { id: 'heir:lantern', name: 'Ship\'s lantern', need: 'Finish any run.', test: (r, p) => p.runs >= 1 }, { id: 'heir:almanac', name: 'Old almanac', need: 'Reach night 5.', test: (r, p) => p.night >= 5 },
  { id: 'heir:tail', name: 'Grandmother\'s stingray tail', need: 'Drive out three creatures in one run.', test: r => r.stats.driven >= 3 }, { id: 'heir:rosary', name: 'Silver rosary', need: 'Reach the seventh dawn.', test: (r, p) => p.wins >= 1 },
  { id: 'twists', name: 'Choose the weather', need: 'Reach the seventh dawn.', test: (r, p) => p.wins >= 1 }, { id: 'level:cruel', name: 'Cruel nights', need: 'Reach the seventh dawn on Hard.', test: (r, p) => (p.levels || []).includes('hard') },
  { id: 'page:secrets', name: 'What they told you', need: 'Hear twelve secrets.', test: (r, p) => (p.secrets || []).length >= 12 }, { id: 'page:book', name: 'The full notebook', need: 'Meet all eight creatures.', test: (r, p) => (p.creatures || []).length >= 8 },
];
const NOTE = 'Salt, garlic, vinegar, ash, holy water, noise, alum, the stingray tail and clothes worn inside out all come from things people really did, or say they did. Which one works on what changes with the teller. The mirror, the marks at the door and the footprints in the ash are partly this book\'s own.'; // for the last notebook page
const RULES = [
  'One odd thing is only a bad night. Look for a second one from the same page.', 'Some marks no person ever has. One of those is enough.', 'A lie counts as a mark. Check answers against the notebook and the board.',
  'If a mark fits what the notebook says about them, it is innocent.', 'If a tool does nothing, cross out every creature it works on.', 'Nobody should sleep alone. The one who sleeps alone is the one who is gone.',
  'People who love each other wake each other. Put them in one room.', 'When the same face knocks twice, one of them is lying. Letting one in puts the other out.', 'You may accuse one guest each dusk. If you are wrong, someone walks into the rain because of you.',
];

/* ---------- engine ---------- */
const by = a => Object.fromEntries(a.map(x => [x.id, x]));
const P = by(PEOPLE), SG = by(SIGNS), T = by(TOOLS), C = by(CREATURES), W = by(WARDS), PR = by(PREPS), NG = by(NIGHTS), RD = by(ROADS), BN = by(BUNDLES);
for (const p of PEOPLE) p.call = p.id === 'anselmo' ? 'Padre Anselmo' : (p.name.match(/"(.+)"/) || [0, p.name.split(' ')[0]])[1]; // what the town calls them
const FACT = { tall: { small: 'Short.', middle: 'Middle height.', tall: 'Tall.' }, hair: { bald: 'Bald.', short: 'Short hair.', long: 'Long hair.' }, feet: { bare: 'Goes barefoot.', slippers: 'Wears slippers.', clogs: 'Wears wooden clogs.', shoes: 'Wears hard shoes.' },
  hand: { left: 'Left-handed.', right: 'Right-handed.' }, cloth: { plain: 'Dresses in plain cloth.', checked: 'Dresses in checked cloth.', striped: 'Dresses in striped cloth.', flowered: 'Dresses in flowered cloth.', lace: 'Wears lace.' } };
for (const p of PEOPLE) p.facts = TRAITS.map(key => ({ key, value: p.look[key], text: FACT[key][p.look[key]] }));
const fact = (id, key) => P[id].facts.find(f => f.key === key).value; // clues and proofs read these, never the look
const LAST = 7, copy = o => JSON.parse(JSON.stringify(o)), uniq = a => [...new Set(a)];
function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n); f.pick = l => l[f.int(l.length)]; f.range = (x, y) => x + f() * (y - x); f.chance = p => f() < p;
  f.shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = f.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return f;
}
const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
const dice = (run, ...key) => rng(hash(run.seed + ':' + run.night + ':' + key.join(':'))); // every roll has its own name, so a reload never changes it
const dailySeed = d => hash('san telmo ' + d) % 1000000007;

const lvl = run => LEVELS[run.level], tw = run => TWISTS[run.twist] || {}, heir = run => HEIRLOOMS[run.heirloom] || {};
const guests = run => Object.keys(run.guests).map(id => run.guests[id]);
const inRoom = (run, room, not) => guests(run).filter(g => g.room === room && g.id !== not);
const tied = (a, b) => P[a].ties.some(t => t.who === b && !t.rival) || P[b].ties.some(t => t.who === a && !t.rival);
const rivals = (a, b) => P[a].ties.some(t => t.who === b && t.rival) || P[b].ties.some(t => t.who === a && t.rival);
const helping = (run, ability) => run.trust < 2 ? [] : guests(run).filter(g => g.hurt < 1 && g.busy !== run.night && P[g.id].ability === ability && g.locked !== run.night);
const isBad = g => g.kind && g.kind !== 'tiyanak';
const maxAsk = run => 2 - (run.askOff === run.night ? 1 : 0) + (helping(run, 'gossip').length ? 1 : 0) + (run.prep === 'wick' ? 1 : 0) + (heir(run).ask && run.night <= 3 ? 1 : 0);

function newRun(o) {
  o = o || {};
  const level = LEVELS[o.level] ? o.level : 'normal', seed = o.daily ? dailySeed(o.daily) : (o.seed === undefined ? 1 : o.seed) >>> 0, r = rng(seed ^ 0x5a17), tk = Object.keys(TWISTS);
  const run = { v: 2, seed, level, daily: o.daily || null, twist: o.daily ? r.pick(tk) : TWISTS[o.twist] ? o.twist : null, heirloom: HEIRLOOMS[o.heirloom] && !o.daily ? o.heirloom : null,
    night: 1, phase: 'dusk', hearts: 3, trust: 3, oil: 0, oilMax: 0, tools: {}, guests: {}, real: {}, folk: {}, came: [], backs: [], queue: [], qi: 0, cases: [], evidence: [], prep: null, preps: [], accused: null,
    grid: {}, log: [], misses: [], secrets: [], road: null, scene: null, siege: null, ending: null, outside: [], stats: { driven: 0, wrong: 0, refusedTrue: 0, lost: 0, evid: 0 }, wrote: 0 };
  for (const p of PEOPLE) { run.real[p.id] = 'out'; run.folk[p.id] = 'unknown'; }
  run.hearts = LEVELS[level].hearts + (tw(run).hearts || 0) + (heir(run).hearts || 0); run.heartsMax = run.hearts;
  for (const t of TOOLS) run.tools[t.id] = t.start + (LEVELS[level].tools[t.id] || 0) + ((tw(run).tools || {})[t.id] || 0) + ((heir(run).tools || {})[t.id] || 0);
  if (tw(run).nomirror) run.tools.mirror = 0;
  // Each run hides its own set: gentle kinds first, the two hardest from the third night on.
  const early = r.shuffle(CREATURES.filter(c => c.order === 1).map(c => c.id)), mid = r.shuffle(CREATURES.filter(c => c.order === 2).map(c => c.id)), late = r.shuffle(['nuno', 'mangkukulam']);
  run.kinds = [early[0], mid[0], early[1], late[0], mid[1], ...r.shuffle([early[2], mid[2], late[1]]).slice(0, 1)];
  dusk(run, []);
  return run;
}

/* ---------- who comes tonight ---------- */
const softOf = k => SIGNS.filter(s => s.creature === k && !s.needs && !s.sure), sureOf = k => SIGNS.filter(s => s.creature === k && s.sure);
const fits = (sign, person) => SG[sign].why.some(t => P[person].tags.includes(t));
/* A mark is only given to someone on whom it can be seen. sign: test on the person's look */
const HIDDEN = {
  lip: l => ['mustache', 'goatee', 'full'].includes(l.beard), eyes: l => l.eyes === 'blind' || l.extra === 'eyepatch', veins: l => l.eyes === 'blind' || l.extra === 'eyepatch',
  knees: l => !['trousers', 'rolled trousers'].includes(l.bottom), ears: l => l.hat === 'scarf' || l.over === 'veil' || (l.hair === 'long' && l.style === 'loose'),
  mane: l => l.over === 'veil' || l.hat === 'scarf' || (l.hair === 'long' && l.style === 'loose'), waist: l => ['apron', 'raincoat', 'cape'].includes(l.over) || l.top === 'cassock' || l.bottom === 'cassock',
  pins: l => l.top === 'undershirt', wax: l => l.top === 'undershirt', ants: l => l.top === 'undershirt', hairhand: l => l.top === 'undershirt', lock: l => l.over === 'apron' || l.over === 'raincoat',
};
const shows = (sign, person) => !(HIDDEN[sign] && HIDDEN[sign](P[person].look));
const testsFor = pages => TOOLS.filter(t => pages.every(p => t.pages.includes(p)));

/* Some cases need a tool. need(stock, pages) books one only if every case booked tonight can still be tested, whatever order the tools are spent in. */
function need(stock, pages, dry) {
  const all = stock.booked.concat([pages]), left = {}; for (const t of TOOLS) left[t.id] = stock[t.id] - all.filter(p => p.every(x => t.pages.includes(x))).length;
  const fine = all.every(p => testsFor(p).some(t => stock[t.id] > 0 && left[t.id] >= 0)); if (fine && !dry) stock.booked = all; return fine;
}
function makeCreature(run, r, k, person, stock) {
  const L = lvl(run), hard = Math.min(1, Math.max(0, (run.night - 1) / 6 + L.sly)), carrier = k === 'tiyanak';
  const soft = r.shuffle(softOf(k).filter(s => !fits(s.id, person) && shows(s.id, person))).map(s => s.id), sure = r.shuffle(sureOf(k).filter(s => shows(s.id, person))).map(s => s.id);
  const v = { person, kind: k, signs: [], about: {}, lies: {}, bundle: carrier ? 'foundling' : null, plan: '' };
  const roll = r(), can = need(stock, [k], true);
  let plan = roll < .62 - .42 * hard ? 'plain' : roll < .8 - .22 * hard ? 'sly' : roll < .93 - .1 * hard ? 'liar' : 'hidden';
  if (plan === 'plain' && !sure.length) plan = 'sly';
  if (plan === 'hidden' && !can) plan = 'liar';
  if (carrier && plan === 'liar') plan = can ? 'hidden' : 'plain'; // the one who carries it does not lie
  if (plan === 'sly' && soft.length < 2) plan = sure.length ? 'plain' : 'liar';
  if (!soft.length) plan = 'plain';
  v.plan = plan;
  if (plan === 'plain') { v.signs = [sure[0]]; const more = r.shuffle([...sure.slice(1), ...soft]); v.signs.push(...more.slice(0, r.chance(.75 - .5 * hard) ? 2 : 1)); }
  if (plan === 'sly') v.signs = soft.slice(0, soft.length > 2 && r.chance(.3) ? 3 : 2);
  if (plan === 'liar' || plan === 'hidden') v.signs = soft.slice(0, 1);
  if (plan === 'hidden') need(stock, [k]);
  for (const s of v.signs) if (!carrier) {
    const lie = plan === 'liar' || (plan !== 'hidden' && r.chance(.5));
    if (SG[s].sure || !lie) v.about[s] = { how: 'shrug' };
    else { // the reason it gives does not fit the notebook: a habit this neighbor does not have, or a friend who does not have it
      const tag = r.pick(SG[s].why), friend = r.chance(.35) ? P[person].ties.map(t => t.who).filter(w => !P[w].tags.includes(tag)) : [];
      v.about[s] = friend.length ? { how: 'claim', tag, who: r.pick(friend) } : { how: 'claim', tag, who: person };
    }
  }
  if (!carrier && k !== 'mangkukulam') for (const q of ['home', 'family', 'road', 'last']) if (r.chance(plan === 'hidden' ? 0 : .3)) v.lies[q] = 1;
  return v;
}
function makePerson(run, r, person, stock) {
  const v = { person, kind: null, signs: [], about: {}, lies: {}, bundle: null, plan: 'clean' }, p = P[person], roll = r(), n = run.night, secrets = tw(run).secrets ? .14 : 0;
  const all = r.shuffle(SIGNS.filter(s => !s.needs && !s.sure && s.creature !== 'tiyanak' && shows(s.id, person) && (s.id !== 'hoof' || p.look.feet === 'clogs'))), own = all.filter(s => fits(s.id, person)), odd = all.filter(s => !fits(s.id, person));
  const add = (s, about) => { v.signs.push(s.id); v.about[s.id] = about; };
  const addOdd = () => { // a mark that is not their habit: a friend explains it, or they shrug and only a tool can clear them
    for (const s of odd) {
      if (v.signs.some(x => SG[x].creature === s.creature)) continue;
      const friend = p.ties.find(t => s.why.some(w => P[t.who].tags.includes(w)));
      if (friend && r.chance(.75)) { add(s, { how: 'claim', tag: s.why.find(w => P[friend.who].tags.includes(w)), who: friend.who }); return true; }
      if (!friend && n > 1 && need(stock, s.pages)) { add(s, { how: 'shrug' }); return true; }
    }
    return false;
  };
  if ((p.tags.includes('animals') || p.tags.includes('birds')) && r.chance(.4) || (n > 1 && !run.puppy && need(stock, ['tiyanak'], true) && r.chance(.06))) {
    const own = p.tags.includes('animals') ? 'piglet' : p.tags.includes('birds') ? 'hen' : 'puppy';
    v.bundle = own; v.plan = 'bundle'; if (own === 'puppy') run.puppy = 1; const s = r.pick(['cry', 'squirm']); v.signs = [s];
    if (own === 'puppy') { need(stock, ['tiyanak']); v.about[s] = { how: 'shrug' }; } else v.about[s] = { how: 'claim', tag: BN[own].why, who: person };
    return v;
  }
  if (roll < .13 + secrets && n > 1) { v.plan = 'secret'; v.lies[r.pick(['road', 'last', 'home', 'family'])] = 1; return v; }
  const more = Math.min(.25, n * .04);
  if (roll < .42 && own.length) { const s = own[0]; add(s, { how: 'claim', tag: s.why.find(t => p.tags.includes(t)), who: person }); v.plan = 'habit'; if (r.chance(more + .1) && addOdd()) v.plan = 'two'; }
  else if (roll < .62) { if (addOdd()) { v.plan = 'odd'; if (r.chance(more) && addOdd()) v.plan = 'two'; } }
  return v;
}
function makeNight(run) {
  const r = dice(run, 'door'), L = lvl(run), n = run.night, size = L.visitors[n - 1] + (tw(run).crowd || 0), out = [], used = new Set();
  const stock = { ...run.tools, booked: [] }, bad = Math.min(size - 1, L.creatures[n - 1]);
  const free = () => r.shuffle(PEOPLE.map(p => p.id).filter(id => !used.has(id)));
  // creatures first: they pick a face. Sometimes the face of someone already in the house.
  for (let i = 0; i < bad; i++) {
    const poolK = run.kinds.slice(0, Math.min(run.kinds.length, 1 + n)), last = out.map(v => v.kind), k = r.pick(poolK.filter(x => !last.includes(x) && (x !== 'mangkukulam' || !Object.values(run.real).includes('kulam')))); // a town has one Mangkukulam, not three
    let faces = free().filter(id => run.real[id] === 'out' && !run.guests[id] && !run.backs.some(b => b.id === id));
    if (k === 'tiyanak') faces = faces.filter(id => !P[id].tags.some(t => t === 'animals' || t === 'birds'));
    if (k === 'mangkukulam') faces = faces.filter(id => run.folk[id] === 'unknown');
    const inside = free().filter(id => run.guests[id] && !isBad(run.guests[id]));
    let twin = k !== 'tiyanak' && k !== 'mangkukulam' && n > 1 && inside.length && r.chance(tw(run).twins ? .5 : .16);
    if (!faces.length) { if (!inside.length || k === 'tiyanak' || k === 'mangkukulam') continue; twin = true; }
    const person = twin ? inside[0] : faces.find(id => run.folk[id] === 'unknown') || faces[0];
    used.add(person); const v = makeCreature(run, r, k, person, stock); v.twin = !!twin; out.push(v);
  }
  // the ones who come back, then the true owners of stolen faces, then new faces
  const want = size - out.length, comers = [];
  for (const b of run.backs.slice().sort((a, b) => (b.why === 'called') - (a.why === 'called'))) if (comers.length < want && !used.has(b.id) && run.real[b.id] !== 'lost') { comers.push({ id: b.id, again: b.why }); used.add(b.id); }
  run.backs = [];
  for (const id of free()) if (comers.length < want && run.guests[id] && isBad(run.guests[id]) && run.guests[id].kind !== 'mangkukulam' && run.real[id] === 'out' && r.chance(.3)) { comers.push({ id, twin: true }); used.add(id); }
  for (const id of free().sort((a, b) => (run.folk[a] !== 'unknown') - (run.folk[b] !== 'unknown'))) if (comers.length < want && run.real[id] === 'out' && !run.guests[id]) { comers.push({ id }); used.add(id); }
  for (const c of comers) { const v = makePerson(run, r, c.id, stock); v.again = c.again || null; v.twin = !!c.twin; if (v.twin && v.bundle) Object.assign(v, { bundle: null, signs: [], about: {} }); if (v.twin) v.lies = {}; out.push(v); }
  const mix = r.shuffle(out);
  for (const v of mix) {
    v.strength = {}; for (const s of v.signs) v.strength[s] = Math.round(Math.max(.35, Math.min(1, r.range(.62, 1) - n * .035 - L.faint - (tw(run).faint || 0))) * 100) / 100;
    v.asked = []; v.answers = []; v.tests = {}; v.marked = []; v.shown = []; v.done = null;
  }
  // a run opens on a person: the first knock is never a trap
  if (n === 1) { const i = mix.findIndex(v => !v.kind); if (i > 0) mix.unshift(...mix.splice(i, 1)); }
  return mix;
}

/* the same marks, seen from a window at dusk */
const SEEN = {
  eyes: 'It looked in through the glass, and the lamp stood upside down in its eyes.', lip: 'The skin under its nose was smooth.', dogshadow: 'It stood like a man and threw the shadow of a dog.', veins: 'Its eyes were red all through.', tiktik: 'There was a clicking, loud at first, then softer and softer.',
  tongue: 'Something like a thread came out of its mouth and touched the window.', wings: 'It had wings folded behind its shoulders.', waist: 'There was a tight band around its waist.', oil: 'It shone with oil from head to foot.', flap: 'Something flapped twice over the roof.',
  oldeyes: 'It had the eyes of an old man.', teeth: 'Its mouth was small and full of needles.', claw: 'Its nails were long and black.', cry: 'It cried in short sobs, always the same length.', squirm: 'It was small, and very strong.',
  knees: 'Its knees were too high.', horseshadow: 'Its shadow had a horse\'s head.', mane: 'Three golden hairs shone on its neck.', hoof: 'It walked with a hard step, clop, clop.', grass: 'Long grass and burrs hung from it.',
  giant: 'Its shadow was twice as tall as the gate.', hairhand: 'Its hands were covered in black fur.', ember: 'A red point glowed in the dark, high up.', smoke: 'Smoke came from its mouth.', bark: 'Bark and leaves were stuck in its hair.',
  breath: 'It had no breath, in all that cold.', flame: 'Every candle leaned toward it.', drip: 'Water fell from it and left the ground dry.', pale: 'Its hands were white as wax.', petals: 'It left white petals on the path.',
  ears: 'Its ears were long and pointed.', smallshadow: 'Its shadow was knee-high, with a wide hat.', earth: 'Dry earth fell from its hands.', ants: 'Ants followed it in a line.', mutter: 'It muttered without moving its lips.',
};

/* ---------- the day ---------- */
const log = (run, text) => run.log.push({ night: run.night, text });
const setTrust = (run, d, ev) => { if (d < 0 && helping(run, 'calm').length) d = Math.min(0, d + 1); if (!d) return; run.trust = Math.max(0, Math.min(5, run.trust + d)); ev.push(['trust', run.trust]); };
const heartsDown = (run, ev, n) => { run.hearts = Math.max(0, run.hearts - (n || 1)); ev.push(['you', run.hearts]); if (!run.hearts) finish(run, 'taken', ev); };
const mendHeart = (run, ev) => { if (run.hearts < run.heartsMax) ev.push(['you', ++run.hearts]); };
const lowest = (run, ids) => ids.slice().sort((a, b) => run.tools[a] - run.tools[b])[0];

/* takes something this run has not had yet. Only when all are used does the deck start again, and never with the last one. */
function fresh(run, deck, list, r) {
  const used = (run.used = run.used || {})[deck] || (run.used[deck] = []); let left = list.filter(x => !used.includes(x));
  if (!left.length) { const last = used[used.length - 1]; run.used[deck] = []; left = list.filter(x => x !== last || list.length === 1); }
  const x = r.pick(left); run.used[deck].push(x); return x;
}
function dusk(run, ev) {
  run.phase = 'dusk'; run.prep = null; run.accused = null; run.wrote = 0; run.scene = null; run.queue = []; run.qi = 0;
  const r = dice(run, 'dusk'), n = run.night;
  run.road = fresh(run, 'road', ROADS.map(x => x.id), r);
  if (!tw(run).nomirror) run.tools.mirror = Math.max(run.tools.mirror, T.mirror.nightly);
  if (n > 1) { const t = ['ash', 'garlic', 'salt', 'vinegar', 'bell', 'holy', 'tawas'][(n + run.seed) % 7]; run.tools[t]++; }
  ev.push(['phase', 'dusk', n], ['tell', RD[run.road].closed]);
  // trust gone: people would rather face the rain
  if (run.trust <= 0) { const g = r.shuffle(guests(run).filter(x => !x.kind))[0]; if (g) { drop(run, g.id, 'lost'); ev.push(['leaves', g.id, 'trust']); log(run, P[g.id].call + ' left. They no longer trusted the house.'); } }
  const help = (g, text) => ev.push(['help', g.id, P[g.id].ability, text]);
  for (const g of helping(run, 'heal')) { const h = guests(run).filter(x => x.hurt).sort((a, b) => b.hurt - a.hurt)[0]; if (h) { h.hurt = 0; help(g, 'Sat with ' + P[h.id].call + ' until the fever broke.'); ev.push(['healed', h.id]); } }
  for (const g of guests(run)) if (g.hurt && (g.room === 'east' || g.room === 'west') && g.hurtOn < n - 1) { g.hurt = 0; ev.push(['healed', g.id]); }
  for (const g of helping(run, 'cook')) { const t = lowest(run, ['salt', 'garlic', 'vinegar']); if (run.tools[t] < 4) { run.tools[t]++; help(g, 'Put aside something for the door: ' + T[t].name.toLowerCase() + '.'); } }
  if (n % 2 === 0) for (const g of helping(run, 'trade')) { const t = lowest(run, ['holy', 'bell', 'ash', 'tawas']); run.tools[t]++; help(g, 'Found it at the bottom of a box: ' + T[t].name.toLowerCase() + '.'); }
  if (n % 3 === 0) for (const g of helping(run, 'lore')) { run.tools.tawas++; help(g, 'Cut a new piece of alum.'); }
  for (const g of helping(run, 'dig')) { const c = guests(run).filter(x => x.kind && x.id !== g.id).length; help(g, isBad(g) || !c ? 'Listened to everyone sleep. Says every breath sounded right.' : c === 1 ? 'Listened to everyone sleep. Says one breath in this house is wrong.' : 'Listened to everyone sleep. Says ' + c + ' breaths in this house are wrong.'); }
  for (const g of helping(run, 'fetch')) { const t = r.shuffle(PEOPLE.map(p => p.id).filter(id => run.real[id] === 'turned'))[0]; if (t) { run.real[t] = 'out'; run.backs.unshift({ id: t, why: 'away' }); help(g, 'Went out with a rope and a plank. Found someone.'); break; } }
  // a small secret, when two people who love each other or one who has stayed long wants to talk
  const pair = r.shuffle(guests(run)).map(g => [g, run.guests[TO[g.id] || P[g.id].ties[0].who]]).find(([g, h]) => h && !(run.told || []).includes(g.id));
  if (pair) { (run.told = run.told || []).push(pair[0].id); ev.push(['tie', pair[0].id, pair[1].id, LINES[pair[0].id].b]); }
  const teller = r.shuffle(guests(run)).find(g => n - g.since >= 2 && !g.kind && run.trust >= 2 && !run.secrets.includes(g.id));
  if (teller) { run.secrets.push(teller.id); ev.push(['say', teller.id, LINES[teller.id].s, 'secret']); }
  const opts = r.shuffle(PREPS.filter(p => (p.id !== 'broth' || guests(run).some(g => g.hurt)) && (p.id !== 'lock' || guests(run).length) && (n < LAST || !['tale', 'ash'].includes(p.id)) && (n > 1 || ['wick', 'search', 'tale', 'salt', 'garlic'].includes(p.id))));
  const guard = opts.filter(p => p.stops.some(k => run.kinds.includes(k)) || p.id === 'lock' || p.id === 'pairs'), other = opts.filter(p => !guard.includes(p));
  run.prowl = null;
  if (n === LAST) ev.push(['tell', 'Tonight they all come. Every room needs someone well enough to hold up a ward, and the ones who can hold a door should not share one.']);
  if (n > 1 && n < LAST) { // something is seen before dark: name it, and one of the three preparations will keep it out
    const k = fresh(run, 'omen', uniq(run.outside.concat(run.kinds.slice(0, n + 1))).filter(x => x !== 'mangkukulam'), r), all = r.shuffle(SIGNS.filter(s => s.creature === k && !s.needs && s.where !== 'bundle')), soft = all.filter(s => !s.sure), t = n > 3 && soft.length > 1 ? soft.slice(0, 2) : all.slice(0, 2);
    const right = r.pick(PREPS.filter(p => p.stops.includes(k))); run.prowl = { n, kind: k, tells: t.map(s => s.id) }; run.preps = r.shuffle([right, ...r.shuffle(guard.filter(p => !p.stops.includes(k))).slice(0, 1), ...other, ...guard].filter((p, i, a) => a.indexOf(p) === i && (p === right || !p.stops.includes(k))).slice(0, 3)).map(p => p.id);
    ev.push(['omen', run.prowl.tells.slice(), omenText(run.prowl)]);
  } else run.preps = uniq([...guard.slice(0, guard.length > 1 && r.chance(.6) ? 2 : 1), ...other, ...guard].map(p => p.id)).slice(0, 3);
  run.oilMax = Math.round(lvl(run).oil * (lvl(run).visitors[n - 1] + (tw(run).crowd || 0)) * (tw(run).oil || 1) * (heir(run).oil || 1) * (helping(run, 'oil').length ? 1.25 : 1) * (run.oilCut && run.oilCut.night === n ? run.oilCut.k : 1)); run.oil = run.oilMax;
  ev.push(['oil', run.oil, run.oilMax], ['tools', { ...run.tools }]);
  return ev;
}
const OMEN = ['Before dark, two people saw something at the edge of the yard.', 'Something has been around the house. It did not hide.', 'The dogs in the street stopped, all at once. Someone looked out.'];
const omenText = w => OMEN[(w.n || w.tells[0].length) % 3] + ' ' + w.tells.map(t => SEEN[t]).join(' ') + ' It is still out there.';
function drop(run, id, real) { const g = run.guests[id]; delete run.guests[id]; if (g && g.kind) { closeCases(run, id); if (!run.outside.includes(g.kind)) run.outside.push(g.kind); } if (g && isBad(g) && g.kind !== 'mangkukulam') { run.folk[id] = 'out'; return; } run.real[id] = real; run.folk[id] = real === 'turned' ? 'turned' : real === 'astray' ? 'astray' : 'lost'; if (real === 'lost') { run.stats.lost++; if (run.phase === 'night') run.gone = run.night; } }

const ACT = {
  accuse(run, d, ev) {
    const g = run.guests[d.who], p = P[d.who];
    run.accused = d.who; ev.push(['say', d.who, LINES[d.who].x, 'accused']);
    if (d.bundle) {
      const right = g.kind === 'tiyanak'; ev.push(['bundleout', d.who, right]); g.bundle = null;
      if (right) { g.kind = null; run.stats.driven++; run.outside.push('tiyanak'); ev.push(['reveal', d.who, 'tiyanak']); setTrust(run, 1, ev); closeCases(run, d.who); log(run, 'The bundle in ' + p.call + '\'s arms was a Tiyanak. It is outside now.'); }
      else { setTrust(run, -1, ev); log(run, 'The bundle was only an animal. ' + p.call + ' has not spoken since.'); }
      return;
    }
    if (isBad(g)) {
      ev.push(['accused', d.who, true, g.kind], ['reveal', d.who, g.kind]); run.stats.driven++; run.outside.push(g.kind); const kulam = g.kind === 'mangkukulam'; drop(run, d.who, 'lost'); if (kulam) { run.real[d.who] = 'kulam'; run.folk[d.who] = 'out'; run.stats.lost--; }
      setTrust(run, 1, ev); closeCases(run, d.who); mendHeart(run, ev); log(run, 'You accused ' + p.call + '. It was the ' + C[g.kind].name + '.'); return;
    }
    // wrong: an innocent walks into the rain, and someone who loves them follows
    ev.push(['accused', d.who, false, null]); run.stats.wrong++; run.misses.push({ night: run.night, person: d.who, creature: null, missed: [], text: 'You put ' + p.call + ' out. They were who they said they were.' });
    drop(run, d.who, 'lost'); log(run, 'You accused ' + p.call + '. You were wrong.');
    const cast = run.trust === 0; setTrust(run, -2, ev);
    const f = guests(run).find(x => !isBad(x) && tied(x.id, d.who)); if (f && !helping(run, 'calm').length) { drop(run, f.id, 'lost'); ev.push(['leaves', f.id, 'grief']); log(run, P[f.id].call + ' followed ' + p.call + ' into the rain.'); }
    if (cast) finish(run, 'cast', ev);
  },
  prep(run, d, ev) {
    run.prep = d.id; ev.push(['prep', d.id, PR[d.id].text]); const r = dice(run, 'prep');
    if (d.id === 'lock') { run.guests[d.who].locked = run.night; }
    if (d.id === 'broth') { for (const g of guests(run)) if (g.hurt) { g.hurt = 0; ev.push(['healed', g.id]); } setTrust(run, 1, ev); }
    if (d.id === 'wick') { run.oilMax = Math.round(run.oilMax * 1.33); run.oil = run.oilMax; ev.push(['oil', run.oil, run.oilMax]); }
    if (d.id === 'search') { for (let i = 0; i < 3; i++) run.tools[r.pick(['salt', 'garlic', 'vinegar', 'ash', 'ash', 'holy', 'bell', 'tawas', 'tail'])]++; ev.push(['tools', { ...run.tools }]); }
    if (d.id === 'tale') run.tale = run.night;
  },
  door(run, d, ev) {
    run.phase = 'door'; run.queue = makeNight(run); run.qi = 0; ev.push(['phase', 'door', run.night]);
    if (run.tale === run.night) { const k = run.queue.filter(v => v.kind).length; ev.push(['tell', k === 1 ? 'They put it together from what each of them saw. One of tonight\'s visitors is not what they seem.' : 'They put it together from what each of them saw. ' + k + ' of tonight\'s visitors are not what they seem.']); run.taleN = k; }
    if (run.queue.length) knock(run, ev); else { ev.push(['tell', 'Nobody knocks tonight. That is worse.']); toRooms(run, ev); }
  },
  burn(run, d, ev) { const was = run.oil; run.oil = Math.max(0, run.oil - Math.max(0, +d.s || 0)); ev.push(['oil', run.oil, run.oilMax]); if (was > 0 && !run.oil) ev.push(['dark']); },
  mark(run, d) { const v = cur(run), on = d.on !== false; v.marked = v.marked.filter(s => s !== d.sign); if (on) v.marked.push(d.sign); },
  ask(run, d, ev) {
    const v = cur(run), a = Object.assign(answer(run, v, d), { night: run.night, closed: run.road }); if (a.claim) { a.claim.closed = run.road; if (a.claim.fact === 'last') { const g = run.guests[a.claim.value]; a.claim.inside = !!g && g.since < run.night; } } v.asked.push(d.q === 'about' ? 'about:' + d.sign : d.q); v.answers.push(a);
    ev.push(['say', v.person, a.text, d.q === 'about' ? (a.claim ? 'explain' : 'shrug') : 'answer'], ['answer', d.q, a.text, a.claim]);
    const w = helping(run, 'write').find(g => g.id !== v.person); if (w && !run.wrote && a.claim && isLie(run, v.person, a.claim)) { run.wrote = 1; ev.push(['help', w.id, 'write', 'Looks up from the notebook. "That is not what it says here."']); }
  },
  tool(run, d, ev) {
    const v = cur(run), t = T[d.id], k = v.kind; run.tools[d.id]--; const m = k && t.marks[k]; let react = 'none', sign = null, text = 'Nothing happens.';
    if (m) { react = m[0]; sign = m[1]; text = SG[sign].how; if (!v.shown.includes(sign)) v.shown.push(sign); }
    else { const i = PEOPLE.indexOf(P[v.person]); if (d.id === 'garlic' && i % 5 === 2) { react = 'sneeze'; text = 'They sneeze, twice, and say sorry.'; } else if ((d.id === 'vinegar' || d.id === 'salt') && i % 5 === 4) { react = 'sting'; text = 'It stings in a small cut. They shake the hand and wait.'; } else text = NONE[d.id]; }
    v.tests[d.id] = react; ev.push(['react', d.id, react, sign, text], ['tools', { ...run.tools }]);
  },
  admit(run, d, ev) {
    const v = cur(run); v.done = 'in'; const old = run.guests[v.person];
    if (old) { // the same face is already inside: one of them has to go
      if (isBad(old)) { ev.push(['reveal', old.id, old.kind]); run.stats.driven++; run.outside.push(old.kind); closeCases(run, old.id); log(run, 'Two came as ' + P[v.person].call + '. The one inside was the ' + C[old.kind].name + '. It is outside now.'); delete run.guests[v.person]; }
      else { delete run.guests[v.person]; if (old.kind) { closeCases(run, old.id); run.outside.push(old.kind); } run.stats.lost++; log(run, 'Two came as ' + P[v.person].call + '. You chose one, and put the other out.'); run.real[v.person] = v.kind ? 'lost' : 'in'; ev.push(['refused', v.person]); }
    }
    enter(run, v, v.bundle, ev); next(run, ev);
  },
  bundle(run, d, ev) { const v = cur(run); v.done = 'split'; ev.push(['leftbundle', v.person, 'bundle']); if (v.kind === 'tiyanak') { run.outside.push('tiyanak'); run.stats.driven++; ev.push(['reveal', v.person, 'tiyanak']); v.kind = null; log(run, P[v.person].call + ' put the bundle down in the rain. It stopped crying. It laughed.'); } else { setTrust(run, -1, ev); log(run, P[v.person].call + ' came in without the animal, and without a word.'); } v.bundle = null; enter(run, v, null, ev); next(run, ev); },
  refuse(run, d, ev) {
    const v = cur(run); v.done = 'out'; ev.push(['say', v.person, LINES[v.person].a, 'away'], ['refused', v.person]);
    if (isBad(v)) { run.outside.push(v.kind); if (v.kind === 'mangkukulam') run.real[v.person] = 'kulam'; if (!run.guests[v.person]) run.folk[v.person] = 'turned'; }
    else {
      came(run, v.person); if (v.kind) run.outside.push('tiyanak'); run.stats.refusedTrue++; const inside = run.guests[v.person];
      run.misses.push({ night: run.night, person: v.person, creature: null, missed: [], text: v.kind ? P[v.person].call + ' was only the one who carried it. You could have left the bundle outside.' : 'You turned ' + P[v.person].call + ' away. They were who they said they were.' });
      if (!inside) run.folk[v.person] = 'turned'; const r = dice(run, 'back', v.person); run.real[v.person] = 'turned';
      if (!inside && !v.again && r.chance(lvl(run).back)) { run.real[v.person] = 'out'; run.backs.push({ id: v.person, why: 'away' }); }
      const f = guests(run).find(g => !g.kind && g.id !== v.person && tied(g.id, v.person)); if (f && !v.twin) setTrust(run, -1, ev);
    }
    next(run, ev);
  },
  place(run, d, ev) { run.guests[d.who].room = d.room; ev.push(['placed', d.who, d.room]); },
  auto(run, d, ev) { // company first, then an empty room if someone else can still join it
    const wait = guests(run).filter(g => !g.room);
    wait.forEach((g, i) => {
      const val = o => { const m = inRoom(run, o.id); return (m.length === 1 ? 4 : m.length ? 1 : i < wait.length - 1 ? 2 : -3) + (m.some(h => tied(h.id, g.id)) ? 3 : 0) + (o.id === 'kitchen' ? .5 : 0); };
      const o = ROOMS.filter(o => !isShut(run, o.id) && inRoom(run, o.id).length < o.beds).sort((a, b) => val(b) - val(a))[0]; g.room = o.id; ev.push(['placed', g.id, o.id]);
    });
  },
  sleep(run, d, ev) {
    run.phase = 'night'; ev.push(['phase', 'night', run.night]);
    if (run.night === LAST) return startSiege(run, ev);
    const r = dice(run, 'scene'), left = NIGHTS.filter(n => !(run.scenes || []).includes(n.id)), s = r.pick(left.length ? left : NIGHTS); (run.scenes = run.scenes || []).push(s.id); run.scene = s.id; ev.push(['night', s.id, s.text]);
  },
  choose(run, d, ev) { const o = NG[run.scene].options.find(x => x[0] === d.id); ev.push(['chose', d.id, o[1]]); const at = ev.length; run.saw = null; nightWork(run, d.id, ev); if (d.id === 'look' || d.id === 'kind') ev.splice(at, 0, there(run)); if (run.phase !== 'end') morning(run, ev); },
  find(run, d, ev) { const e = run.evidence.find(x => x.id === d.id); e.found = true; run.stats.evid++; ev.push(['found', e.id, e.text]); if (e.who) ev.push(['say', e.who, e.text, 'word']); },
  note(run, d) { (run.grid[d.who] = run.grid[d.who] || {})[d.sign] = d.v | 0; if (!d.v) delete run.grid[d.who][d.sign]; },
  settle(run, d, ev) { settle(run, d.id, ev); },
  rest(run, d, ev) { if (run.matter && run.matter.night === run.night && !run.matter.done) settle(run, optionsOf(run).slice(-1)[0].id, ev); run.night++; dusk(run, ev); },
  ward(run, d, ev) { wave(run, d.id, ev); },
};
const NONE = { mirror: 'The mirror shows the same tired face.', salt: 'They look at the salt, then at you. "Thank you?"', garlic: 'They take the garlic and hold it, not sure what it is for.', vinegar: 'It drips off. They wipe their face and say nothing.', holy: 'They cross themselves. The water runs down like water.', bell: 'They jump. Then they laugh a little, at themselves.', ash: 'Two ordinary footprints in the ash.', tawas: 'The alum hardens into a lump. Only a lump.', tail: 'They ask if you are going to cook that.' };

const cur = run => run.phase === 'door' ? run.queue[run.qi] || null : null;
const came = (run, id) => { if (!run.came.includes(id)) run.came.push(id); };
function knock(run, ev) {
  const v = cur(run), r = dice(run, 'knock', run.qi); ev.push(['knock', run.qi, run.queue.length]);
  ev.push(['say', v.person, v.again ? r.pick(pool[['astray', 'called'].includes(v.again) ? v.again : 'again']) : LINES[v.person].k[(run.seed + run.night) % 2], 'knock']);
  if (v.twin) ev.push(['tell', P[v.person].call + ' is already in your house. If you let this one in, the other goes out.']);
  const e = helping(run, 'ears').find(g => g.id !== v.person), snd = v.signs.filter(s => SG[s].where === 'sound'); if (e && snd.length) { v.heard = snd; ev.push(['help', e.id, 'ears', 'Whispers: "Do you hear that? ' + SG[snd[0]].name + '."']); }
  const g = helping(run, 'dog').find(x => x.id !== v.person); if (g && (['aswang', 'manananggal', 'tikbalang'].includes(v.kind) || P[v.person].tags.includes('cook') || P[v.person].tags.includes('birds'))) { v.growl = true; ev.push(['help', g.id, 'dog', 'The dog growls at the door.']); }
}
function next(run, ev) { run.qi++; if (run.qi < run.queue.length) knock(run, ev); else toRooms(run, ev); }
function toRooms(run, ev) { run.phase = 'rooms'; if (run.shut && isShut(run, run.shut.room)) for (const g of inRoom(run, run.shut.room)) g.room = null; ev.push(['phase', 'rooms', run.night]); if (!guests(run).length) ev.push(['tell', 'Nobody to make a bed for. You listen to the rain alone.']); }
function enter(run, v, bundle, ev) {
  const seen = [...v.signs, ...v.shown], bad = isBad(v);
  run.guests[v.person] = { id: v.person, kind: v.kind, room: null, since: run.night, hurt: 0, hurtOn: 0, bundle: bundle, locked: 0, marked: v.marked.slice(), answers: v.answers, tests: v.tests };
  if (v.kind) run.misses.push({ night: run.night, person: v.person, creature: v.kind, missed: seen, text: '' });
  if (bad) { if (v.kind === 'mangkukulam') run.real[v.person] = 'kulam'; } else { run.real[v.person] = 'in'; came(run, v.person); }
  run.folk[v.person] = 'house'; ev.push(['enter', v.person, bundle ? 'bundle' : null], ['say', v.person, LINES[v.person].t, 'thanks']);
}

/* ---------- questions ---------- */
function answer(run, v, d) {
  const r = dice(run, 'answer', run.qi, d.q, d.sign || ''), p = P[v.person], lie = v.lies[d.q], others = PEOPLE.filter(x => x.id !== p.id), open = ROADS.filter(x => x.id !== run.road);
  if (d.q === 'home') { const h = lie ? r.pick(Object.keys(HOMES).filter(x => x !== p.home)) : p.home; return { q: 'home', text: HOMES[h], claim: { fact: 'home', value: h } }; }
  if (d.q === 'family') { const o = lie ? r.pick(others) : p; return { q: 'family', text: o.family, claim: { fact: 'family', value: o.id } }; }
  if (d.q === 'road') { const x = lie ? RD[run.road] : r.pick(open); return { q: 'road', text: x.say, claim: { fact: 'road', value: x.id } }; }
  if (d.q === 'last') {
    const inside = guests(run).filter(g => g.since < run.night && g.id !== p.id).map(g => g.id), away = others.filter(x => !inside.includes(x.id)).map(x => x.id), known = p.ties.map(t => t.who).filter(w => away.includes(w));
    if (lie && !inside.length) { const x = RD[run.road]; return { q: 'last', text: 'I was alone. I came straight here. ' + x.say, claim: { fact: 'road', value: x.id } }; }
    if (!lie && !away.length) return { q: 'last', text: 'Nobody. Everyone I know is already in your house.', claim: null };
    const w = lie ? r.pick(inside) : r.pick(known.length ? known : away); return { q: 'last', text: 'With ' + P[w].call + ', all day, until it got dark.', claim: { fact: 'last', value: w } };
  }
  const s = d.sign, a = v.about[s]; if (!v.signs.includes(s)) return { q: 'about', sign: s, text: r.pick(NOTHING), claim: null, nothing: true };
  if (v.bundle && SG[s].creature === 'tiyanak') { const b = BN[v.bundle]; return { q: 'about', sign: s, text: b.text, claim: b.why ? { fact: 'habit', value: b.why, who: p.id } : null }; }
  if (!a || a.how === 'shrug') return { q: 'about', sign: s, text: r.pick(SHRUG), claim: null };
  return { q: 'about', sign: s, text: a.who === p.id ? REASON[a.tag][0] : P[a.who].call + ' ' + REASON[a.tag][1], claim: { fact: 'habit', value: a.tag, who: a.who } };
}
/* The same check the player can make with the notebook, the board and the guest list. */
function isLie(run, person, c) {
  if (c.fact === 'home') return P[person].home !== c.value; if (c.fact === 'family') return c.value !== person; if (c.fact === 'road') return c.value === (c.closed || run.road);
  if (c.fact === 'last') { if (c.inside !== undefined) return c.inside; const g = run.guests[c.value]; return !!g && g.since < run.night; }
  return !P[c.who].tags.includes(c.value) || (c.who !== person && !P[person].ties.some(t => t.who === c.who));
}

/* ---------- the night ---------- */
function targets(run, g) {
  const c = C[g.kind], near = ROOM[g.room].near, ok = guests(run).filter(x => x.id !== g.id && !isBad(x) && x.locked !== run.night && !c.safe.includes(x.room));
  const same = ok.filter(x => x.room === g.room), next = ok.filter(x => near.includes(x.room)), alone = ok.filter(x => !inRoom(run, x.room, x.id).length || (x.room === g.room && inRoom(run, x.room, x.id).length === 1));
  if (g.kind === 'aswang') { const l = [...same, ...next]; return [...l, ...l.filter(x => x.hurt), ...l.filter(x => x.hurt)]; }
  if (g.kind === 'manananggal') { const l = ok.filter(x => x.room === 'attic' || (alone.includes(x) && x.room !== g.room)); return l.length ? l : [...next, ...same]; }
  if (g.kind === 'tiyanak') return same.length ? [...same, ...same, g] : g.hurt ? next : [g];
  if (g.kind === 'tikbalang') { const l = ok.filter(x => x.room === 'hall' || alone.includes(x)); return l.length ? l : same.length ? same : next; }
  if (g.kind === 'kapre') return ok.filter(x => x.room === 'hall' || x.room === 'sala' || x.room === g.room);
  if (g.kind === 'whitelady') { const l = ok.filter(x => P[x.id].tags.includes('grief') || P[x.id].tags.includes('keepsake') || P[x.id].age >= 60); return l.length ? l : [...same, ...next]; }
  if (g.kind === 'nuno') return [...same, ...next, ...ok.filter(x => ROOM[x.room].floor === 0)];
  return ok.filter(x => x.room !== g.room);
}
const WEEP = ['It is nothing. It is only everything.', 'I did not want to wake anyone. Go back to bed.', 'I was fine until it got quiet.', 'Sit a minute. You do not have to say anything.'];
function there(run) { // what the lamp finds. It never says who a creature is.
  if (run.saw) return ['there', run.saw.what, run.saw.room, null, run.saw.what === 'creature' ? 'Someone is there. You see a back, going around a corner. It left something behind.' : 'Something is there, and it never slept in this house. It goes out the way it came.'];
  const r = dice(run, 'there'), g = run.scene === 'crying' && r.pick(guests(run)); if (g) return ['there', 'guest', g.room, g.id, P[g.id].call + ' is sitting on the stairs in the dark. "' + r.pick(WEEP) + '"'];
  return ['there', 'nobody', null, null, NG[run.scene].none];
}
function nightWork(run, choice, ev) {
  const r = dice(run, 'work'), n = run.night, bads = guests(run).filter(g => g.kind); let struck = 0;
  if (choice === 'wake') setTrust(run, -1, ev);
  if (choice === 'kind') setTrust(run, 1, ev);
  const hands = r.shuffle(bads); for (const g of hands.slice()) if (n - g.since >= lvl(run).bold) hands.push(g); // the longer it stays, the bolder it gets
  for (const g of hands) {
    if (!run.guests[g.id] || run.phase === 'end') continue; const c = C[g.kind];
    if (g.locked === n) { ev.push(['sound', 'scratch', g.room], ['blocked', 'lock']); continue; }
    if (run.prep && PR[run.prep].stops.includes(g.kind)) { ev.push(['sound', c.sound, g.room], ['blocked', run.prep]); continue; }
    if (g.since === n && r.chance(lvl(run).quiet)) { ev.push(['sound', 'quiet', g.room]); continue; }
    const list = targets(run, g); ev.push(['sound', c.sound, g.room]);
    if (!list.length) { if (r.chance(.55)) { ev.push(['tell', 'It found nobody it wanted. So it came for you.']); makeCase(run, g, [{ id: 'you', how: 'hurt' }], choice, ev); heartsDown(run, ev); } continue; }
    const v = r.pick(list), room = v.room, mates = inRoom(run, room, v.id).filter(x => !isBad(x) && x.id !== g.id), out = room !== g.room;
    if (out && mates.concat(v).some(x => helping(run, 'mend').includes(x) && !isBad(x)) && g.kind !== 'mangkukulam') { ev.push(['blocked', 'mend']); continue; }
    if (['whitelady', 'tiyanak', 'nuno'].includes(g.kind) && helping(run, 'pray').some(x => x.id !== g.id && (x.room === room || ROOM[x.room].near.includes(room)))) { ev.push(['blocked', 'pray']); continue; }
    if (['tikbalang', 'tiyanak', 'nuno'].includes(g.kind) && helping(run, 'charm').some(x => x.id !== g.id && x.room === room)) { ev.push(['blocked', 'charm']); continue; }
    struck++;
    let how = g.kind === 'tikbalang' ? 'astray' : (g.kind === 'aswang' || g.kind === 'manananggal') && !mates.length ? 'lost' : v.hurt ? 'lost' : 'hurt';
    if (v.id === g.id) how = 'hurt';
    if (g.kind === 'kapre') { const t = r.shuffle(Object.keys(run.tools).filter(x => run.tools[x] > 0 && x !== 'mirror')).slice(0, 2); for (const x of t) run.tools[x]--; if (t.length) ev.push(['tell', 'Something went through the stores. ' + t.map(x => T[x].name).join(' and ') + ', gone, and the smell of a cigar.'], ['tools', { ...run.tools }]); if (r.chance(.4) && how !== 'lost') { makeCase(run, g, [], choice, ev); continue; } }
    if (how !== 'hurt' && (mates.some(x => tied(x.id, v.id)) || mates.some(x => P[x.id].ability === 'watch' && !x.hurt))) how = 'hurt';
    if (how !== 'hurt' && (choice === 'look' || choice === 'wake' || run.prep === 'pairs')) how = 'hurt';
    if (how === 'hurt' && v.hurt && v.id !== g.id && (choice === 'look' || choice === 'wake' || run.prep === 'pairs')) { ev.push(['tell', 'Something let go of ' + P[v.id].call + ' and was gone before you reached the door.']); makeCase(run, g, [], choice, ev); continue; }
    if (how === 'hurt') { v.hurt = Math.min(2, v.hurt + 1); v.hurtOn = n; ev.push(['hurt', v.id, room], ['say', v.id, r.pick(pool.hurt), 'hurt']); log(run, P[v.id].call + ' was hurt in the ' + ROOM[room].name.toLowerCase() + '.'); }
    makeCase(run, g, [{ id: v.id, how }], choice, ev);
    if (how === 'astray') { const back = r.chance(.6) || helping(run, 'fetch').length; drop(run, v.id, back ? 'astray' : 'lost'); if (back) { run.real[v.id] = 'out'; run.backs.push({ id: v.id, why: 'astray' }); } run.folk[v.id] = 'astray'; ev.push(['astray', v.id, room]); log(run, P[v.id].call + ' walked out in the night. The door was open.'); setTrust(run, -1, ev); }
    if (how === 'lost') { drop(run, v.id, 'lost'); ev.push(['lost', v.id, room]); log(run, P[v.id].call + ' is gone. The bed in the ' + ROOM[room].name.toLowerCase() + ' is still warm.'); setTrust(run, -1, ev); heartsDown(run, ev); }
  }
  if (run.prowl && run.phase !== 'end') prowl(run, run.prowl.kind, choice, ev);
  if ((n > 3 || run.lure === n) && run.prowl && run.phase !== 'end' && (run.lure === n || r.chance(lvl(run).second))) { const l = uniq(run.outside.concat(run.kinds)).filter(k => k !== 'mangkukulam' && k !== run.prowl.kind); if (l.length) { ev.push(['tell', 'Something else came while you were watching the first.']); prowl(run, r.pick(l), choice, ev); } }
  if (choice === 'look' && run.phase !== 'end') { run.oil = Math.max(0, run.oil - 10); if (struck && r.chance(.22)) { ev.push(['tell', 'It passed you on the stairs. You will feel that for a while.']); heartsDown(run, ev); } else if (!struck && r.chance(.3)) { const t = r.pick(['salt', 'garlic', 'vinegar', 'ash']); run.tools[t]++; ev.push(['tell', 'On the way back you find ' + T[t].name.toLowerCase() + ' behind a loose board.'], ['tools', { ...run.tools }]); } }
}

function prowl(run, k, choice, ev) { // the thing that was seen before dark
  const c = C[k], r = dice(run, 'prowl', k), room = r.pick(c.enters), here = inRoom(run, room).filter(x => !isBad(x) && x.locked !== run.night); ev.push(['sound', c.sound, room]);
  if (run.prep && PR[run.prep].stops.includes(k)) { ev.push(['blocked', run.prep]); log(run, 'The ' + c.name + ' came to the house and could not get in.'); return; }
  const guard = helping(run, 'mend').concat(helping(run, 'watch'), ['whitelady', 'tiyanak', 'nuno'].includes(k) ? helping(run, 'pray') : [], ['tikbalang', 'tiyanak', 'nuno'].includes(k) ? helping(run, 'charm') : [], ['aswang', 'manananggal', 'tikbalang'].includes(k) ? helping(run, 'dog') : []).find(g => g.room === room && !isBad(g));
  if (guard) { ev.push(['blocked', P[guard.id].ability], ['help', guard.id, P[guard.id].ability, 'Heard it first, in the ' + ROOM[room].name.toLowerCase() + ', and kept it out.']); return; }
  if (!here.length) { ev.push(['tell', 'It came in by the ' + ROOM[room].name.toLowerCase() + '. Nobody was there. So it came up the stairs to you.']); run.saw = run.saw || { what: 'prowler', room }; if (r.chance(lvl(run).prowl)) heartsDown(run, ev); else ev.push(['tell', 'You held the lamp in front of you until morning. It stayed at the edge of the light.']); return; }
  const v = here.find(x => x.hurt) || r.pick(here);
  const gone = (v.hurt || inRoom(run, room).length === 1) && run.prep !== 'pairs' && choice !== 'look' && choice !== 'wake', id = run.night + '-out-' + run.evidence.length, page = r.pick(PAGE[k]);
  run.evidence.push({ id, night: run.night, case: null, room, kind: page[0], icon: page[0], text: page[1] + ' The tracks come in from the yard and go back to the yard. Nobody in the house did this.', points: { type: 'none' }, found: false }); 
  if (gone) { drop(run, v.id, 'lost'); ev.push(['lost', v.id, room]); log(run, P[v.id].call + ' was taken by something from outside.'); setTrust(run, -1, ev); } else { v.hurt = Math.min(2, v.hurt + 1); v.hurtOn = run.night; ev.push(['hurt', v.id, room]); log(run, P[v.id].call + ' was hurt by something from outside.'); }
  run.saw = run.saw || { what: 'prowler', room }; ev.push(['evidence', id, room]); if (gone) heartsDown(run, ev);
}

/* ---------- evidence: always enough to name one, and only one ---------- */
const PAGE = {
  aswang: [['claw', 'Four deep scratches in the floor, from the bed to the door.', ['aswang', 'tikbalang']], ['pot', 'Every pot in the kitchen is turned face down. None of you did it.', ['aswang']], ['tongue', 'The oil lamp by the bed boiled over, with no flame under it.', ['aswang', 'manananggal']]],
  manananggal: [['roof', 'A hole in the roof thatch, pushed in from above.', ['manananggal']], ['oil', 'A thin film of oil on the windowsill, and the print of a palm.', ['manananggal', 'aswang']], ['legs', 'By the wall, two footprints pressed deep. Someone stood here for hours without moving.', ['manananggal']]],
  tiyanak: [['bite', 'Small half-moon marks on the bedpost, too many and too sharp.', ['tiyanak']], ['crawl', 'Tiny muddy handprints. They go up the wall.', ['tiyanak']], ['cloth', 'A wet piece of blanket, and the smell of a ditch.', ['tiyanak']]],
  tikbalang: [['hoof', 'Half circles cut into the wood of the stairs. Hooves.', ['tikbalang']], ['doors', 'Every door in the house stands open, and the mats are in the wrong rooms.', ['tikbalang', 'kapre']], ['circle', 'Wet prints circle the yard eleven times and stop.', ['tikbalang']]],
  kapre: [['cigar', 'A cigar stub as thick as a wrist, still warm.', ['kapre']], ['burn', 'A round burn on the ceiling beam, higher than you can reach.', ['kapre']], ['leaf', 'Balete leaves on the pillow, laid out in a neat row.', ['kapre', 'nuno']]],
  whitelady: [['frost', 'The water jar has a skin of ice.', ['whitelady']], ['petal', 'White petals on the blanket, and no wind to bring them.', ['whitelady']], ['mirror', 'Every mirror in the hall is turned to the wall.', ['whitelady', 'aswang']]],
  nuno: [['mound', 'A small new mound of earth in the corner, between the floor stones.', ['nuno']], ['swell', 'A gray mark like a thumb on the bedpost. The hand that touched it has swollen.', ['nuno', 'mangkukulam']], ['spit', 'A dark, dry stain on the floor. The wood under it has gone soft.', ['nuno']]],
  mangkukulam: [['doll', 'Behind the water jar, a cloth doll with one pin in the arm.', ['mangkukulam']], ['wax', 'A ring of black wax on the floor, and a burned hair in the middle.', ['mangkukulam']], ['knot', 'Someone tied nine knots in a thread and pushed it under the door.', ['mangkukulam', 'nuno']]],
};
const TRAIT_TEXT = {
  tall: { small: 'The smear on the wall is low. Whoever leaned here is short.', middle: 'A shoulder brushed the soot beside the door. Someone of middle height.', tall: 'The hanging lamp was knocked aside. Only a tall person hits that lamp.' },
  hair: { bald: 'A round damp mark on the back of the chair, where a head rested. Not one hair in it.', short: 'A few short hairs caught in the door latch.', long: 'One long hair wound around the door handle.' },
  feet: { bare: 'Muddy prints of bare feet, going out and coming back.', slippers: 'The flat print of a slipper in spilled oil.', clogs: 'Two square dents in the soft floor. Wooden clogs.', shoes: 'A heel mark on the stair. Hard shoes.' },
  hand: { left: 'The latch was forced from the left side. A left hand did it.', right: 'The candle was moved with the right hand. You can see the thumb in the wax.' },
  cloth: { plain: 'A torn corner of plain cloth on a nail.', checked: 'A torn corner of checked cloth on a nail.', striped: 'A torn corner of striped cloth on a nail.', flowered: 'A torn corner of flowered cloth on a nail.', lace: 'A thread of lace on a nail.' },
};
const ICON = { tall: 'smear', hair: 'hair', feet: 'print', hand: 'latch', cloth: 'cloth' };
function hits(p, id, sus) { // does this clue allow this suspect? sus: {id: {room, bundle}} on that night
  if (p.type === 'trait') return p.key === 'bundle' ? !!sus[id].bundle === p.value : fact(id, p.key) === p.value;
  if (p.type === 'rooms') return p.rooms.includes(sus[id].room); if (p.type === 'clear') return !p.who.includes(id); if (p.type === 'either' || p.type === 'own') return p.who.includes(id); return true;
}
function makeCase(run, g, victims, choice, ev) {
  const n = run.night, r = dice(run, 'case', g.id, run.cases.length), c = C[g.kind], small = g.kind === 'tiyanak', sus = {}, id = n + '-' + run.cases.length;
  for (const x of guests(run)) if (x.locked !== n && (small || !victims.some(v => v.id === x.id))) sus[x.id] = { room: x.room, bundle: !!x.bundle };
  const vr = victims[0] && run.guests[victims[0].id] ? run.guests[victims[0].id].room : g.room, items = [], where = () => r.pick([vr, vr, g.room, ...ROOM[vr].near]);
  const add = (kind, text, points, room, who) => { const e = { id: id + '-' + items.length, night: n, case: id, room: room || where(), kind, icon: kind, text, points, found: false }; if (who) e.who = who; items.push(e); };
  const page = helping(run, 'lore').some(x => x.id !== g.id) ? PAGE[g.kind].find(x => x[2].length === 1) : r.pick(PAGE[g.kind]); add(page[0], page[1], { type: 'page', pages: page[2] });
  let left = Object.keys(sus); const me = Object.fromEntries(P[g.id].facts.map(f => [f.key, f.value])), room = g.room, use = p => { left = left.filter(x => hits(p, x, sus)); };
  const mates = left.filter(x => x !== g.id && sus[x].room === room && !run.guests[x].kind), cand = [];
  if (small) cand.push(() => ['cloth', 'A strip of the wrapping, dragged across the floor. It was carried in. Look at what people hold.', { type: 'trait', key: 'bundle', value: true }]);
  else for (const k of TRAITS) cand.push(() => [ICON[k], TRAIT_TEXT[k][me[k]], { type: 'trait', key: k, value: me[k] }]);
  const roomsClue = () => { const other = r.shuffle(uniq(left.filter(x => sus[x].room !== room).map(x => sus[x].room)))[0], rs = r.shuffle([room, other].filter(Boolean)); return ['trail', rs.length > 1 ? 'Drops of water lead back toward the ' + ROOM[rs[0]].name.toLowerCase() + ' or the ' + ROOM[rs[1]].name.toLowerCase() + '. Then they dry up.' : 'Drops of water lead back to the ' + ROOM[rs[0]].name.toLowerCase() + ', and end there.', { type: 'rooms', rooms: rs }]; };
  cand.push(roomsClue);
  const honest = left.filter(x => x !== g.id && !run.guests[x].kind); // two true people who shared a room speak for each other
  const pairs = []; for (const a of honest) for (const b of honest) if (a < b && sus[a].room === sus[b].room && !rivals(a, b)) pairs.push([a, b]);
  for (const [a, b] of r.shuffle(pairs).slice(0, 2)) cand.push(() => ['word', '"' + P[b].call + ' was beside me all night." ' + P[b].call + ' says the same.', { type: 'clear', who: [a, b] }, sus[a].room, a]);
  if (mates.length && !small) cand.push(() => ['word', '"I woke, and the place beside me was empty. Ask ' + P[g.id].call + '." ' + P[g.id].call + ' says it was the other way around.', { type: 'either', who: r.shuffle([mates[0], g.id]) }, room, mates[0]]);
  const list = r.shuffle(cand), later = []; let extra = lvl(run).extra + (choice === 'look' ? 1 : 0) + (run.prep === 'ash' ? 2 : 0) + (helping(run, 'watch').some(x => x.id !== g.id) ? 1 : 0);
  for (const f of list) { if (left.length === 1 && items.length > 1) { later.push(f); continue; } const x = f(), k = left.filter(y => hits(x[2], y, sus)).length; if (k === left.length || (k === 1 && left.length > 3 && items.length === 1)) { later.push(f); continue; } add(...x); use(x[2]); }
  for (const f of later) { if (left.length === 1) break; const x = f(); if (left.filter(y => hits(x[2], y, sus)).length < left.length) { add(...x); use(x[2]); } }
  if (left.length > 1) { const p = { type: 'own', who: [g.id] }; add('own', small ? 'The strap of a bundle, caught on a nail. You saw it on ' + P[g.id].call + '\'s shoulder.' : 'Something small, dropped under the bed. It belongs to ' + P[g.id].call + ', and it was not there last evening.', p); use(p); }
  for (const f of later) { if (extra <= 0) break; const x = f(); if (items.some(i => i.text === x[1])) continue; add(...x); extra--; }
  const inn = innocent(run, r); if (inn && r.chance(.6)) add(...inn);
  if (!run.saw || run.saw.what !== 'creature') run.saw = { what: 'creature', room: vr };
  run.cases.push({ id, night: n, victims, suspects: sus, by: g.id, kind: g.kind, open: true });
  for (const e of r.shuffle(items)) { run.evidence.push(e); ev.push(['evidence', e.id, e.room]); }
}
function innocent(run, r) { // odd things with a plain reason, and the reason is in the text
  const has = t => guests(run).find(g => !g.kind && P[g.id].tags.includes(t)), l = []; let g;
  if (g = has('smoker')) l.push(['ash', 'Ash on the stairs, and a small pipe on the step. ' + P[g.id].call + ' could not sleep.', { type: 'none' }, 'sala']);
  if (g = has('sews')) l.push(['pins', 'Three pins on the floor, beside a half-mended curtain. ' + P[g.id].call + ' has been busy.', { type: 'none' }, 'dining']);
  if (g = has('birds')) l.push(['feather', 'Feathers on the landing, and one offended hen.', { type: 'none' }, 'hall']);
  if (g = has('prays')) l.push(['wax', 'White candle wax before the saints. ' + P[g.id].call + ' was up early to pray.', { type: 'none' }, 'prayer']);
  if (g = has('cook')) l.push(['spill', 'Vinegar all over the kitchen floor. ' + P[g.id].call + ' says the jar was cracked. It was.', { type: 'none' }, 'kitchen']);
  l.push(['leak', 'A puddle in the attic. You look up. A drop hits your eye. Only the roof.', { type: 'none' }, 'attic'], ['mouse', 'Something has eaten the corner of the rice sack. The droppings say mouse.', { type: 'none' }, 'store']);
  return r.pick(l);
}
const closeCases = (run, id) => { for (const c of run.cases) if (c.by === id) c.open = false; };
function morning(run, ev) {
  if (run.phase !== 'end' && guests(run).filter(g => g.hurt).length > 2) { ev.push(['tell', 'Three beds with bandages. People have stopped looking at you.']); setTrust(run, -1, ev); }
  run.phase = 'morning'; ev.push(['phase', 'morning', run.night]);
  const r = dice(run, 'morning'), g = r.shuffle(guests(run)); for (const x of g.slice(0, 2)) ev.push(['say', x.id, x.hurt ? r.pick(pool.hurt) : run.gone === run.night ? r.pick(pool.bad) : LINES[x.id].m[(run.night + run.seed) % 2], 'morning']);
  if (!run.cases.some(c => c.night === run.night) && run.gone !== run.night) newMatter(run, ev);
}

/* ---------- mornings when nothing struck: the house still needs you ---------- */
const isShut = (run, room) => !!run.shut && run.shut.night === run.night && run.shut.room === room && guests(run).length <= ROOMS.reduce((a, o) => a + (o.id === room ? 0 : o.beds), 0); // a full house has to use it anyway
const wellOnes = run => guests(run).filter(g => !g.hurt);
/* pick: who it is about, or null when it cannot happen now. text and options get (names, m, run). An option: [id, text, cost in plain words, what it does, can it be paid]. The last one is what happens if you do nothing.
   what it does: trust, oil (share lost tomorrow night), ask (one question fewer tomorrow night), busy (their help rests a night), tool / pay, hurt, shut (room closed for a night), lure (a second thing will come), come (a neighbor will knock), secret, test */
const MATTERS = [
  { id: 'roof', pick: (run, r) => { const w = r.shuffle(wellOnes(run))[0]; return w && { who: w.id, room: r.pick(['attic', 'west', 'east']) }; }, text: (N, m) => 'The wind took a sheet of the roof over the ' + m.place + '. ' + N.who + ' is already looking for a ladder.',
    options: [['mend', (N) => 'Let ' + N.who + ' climb up', 'They rest tonight: no help from them.', { busy: 'who' }], ['cloth', () => 'Cover it with cloth soaked in lamp oil', 'A fifth of tonight\'s oil.', { oil: .8 }], ['shut', () => 'Close the room', 'Nobody can sleep there tonight.', { shut: 1 }]] },
  { id: 'water', pick: (run, r) => ({ room: r.pick(['store', 'hall']) }), text: (N, m) => 'Water is coming up through the floor of the ' + m.place + '. It is slow, and it does not stop.',
    options: [['bail', () => 'Everyone carries buckets', 'You are all tired: one question fewer for each visitor.', { ask: 1 }], ['ash', () => 'Pack the cracks with ash', 'One use of ash.', { pay: 'ash' }], ['shut', () => 'Give up the room', 'Nobody can sleep there tonight.', { shut: 1 }]] },
  { id: 'quarrel', pick: (run, r) => { const g = r.shuffle(wellOnes(run)), pair = g.flatMap(a => g.filter(b => a.id < b.id && rivals(a.id, b.id)).map(b => [a, b]))[0] || (g.length > 1 && [g[0], g[1]]); return pair && { who: pair[0].id, other: pair[1].id }; },
    text: (N) => N.who + ' and ' + N.other + ' have been shouting since dawn. It began with a blanket. It is not about the blanket.',
    options: [['one', (N) => 'Take ' + N.who + '\'s side', '', { busy: 'other' }, , (N) => N.other + ' will not help tonight.'], ['two', (N) => 'Take ' + N.other + '\'s side', '', { busy: 'who' }, , (N) => N.who + ' will not help tonight.'], ['out', () => 'Stay out of it', 'Lose one trust.', { trust: -1 }]] },
  { id: 'rice', pick: run => guests(run).length > 2 && {}, text: () => 'There is rice for one more pot, and more mouths than bowls.',
    options: [['share', () => 'Share it evenly', 'Everyone is hungry: one question fewer for each visitor.', { ask: 1 }], ['fish', () => 'Open the last salt fish', 'One use of salt and one of vinegar.', { pay: ['salt', 'vinegar'], trust: 1 }], ['first', () => 'The working ones eat first', 'Lose one trust.', { trust: -1 }]] },
  { id: 'fever', pick: (run, r) => { const w = r.shuffle(wellOnes(run))[0]; return w && { who: w.id }; }, text: (N) => N.who + ' is shaking under two blankets and says it is nothing.',
    options: [['sit', () => 'Sit with them, with the lamp lit', 'A fifth of tonight\'s oil.', { oil: .8, trust: 1 }], ['sour', () => 'Cool cloths with vinegar', 'One use of vinegar.', { pay: 'vinegar' }], ['sleep', () => 'Let them sleep it off', '', { hurt: 'who' }, , (N) => N.who + ' may be in bed tomorrow, wounded or as good as.']] },
  { id: 'secret', pick: (run, r) => { const w = r.shuffle(guests(run).filter(g => !run.secrets.includes(g.id)))[0]; return w && { who: w.id }; }, text: (N) => N.who + ' could not sleep either. "I have never told anyone this," they say, and look at the lamp, and wait.',
    options: [['hear', () => 'Listen until it is light', 'You are tired: one question fewer for each visitor.', { ask: 1, trust: 1, secret: 'who' }], ['later', () => '"Tell me when the rain stops"', '', { busy: 'who' }, , (N) => N.who + ' keeps to themselves tonight: no help from them.']] },
  { id: 'caller', pick: (run, r) => { const c = r.shuffle(outsiders(run)); const w = c.find(id => guests(run).some(g => tied(g.id, id))) || c[0]; return w && { who: w }; }, text: (N) => 'A voice from the flooded lane. It is ' + N.who + ', on the roof of a cart, too far to walk and too tired to swim.',
    options: [['rope', () => 'Go out with a rope and the lamp', 'A quarter of tonight\'s oil. They will reach your door tonight.', { oil: .75, come: 'who' }], ['bell', () => 'Ring the bell until they find the way', 'They will come. So will something else.', { come: 'who', lure: 1 }], ['shutter', () => 'Close the shutter', 'Lose one trust. Everyone heard.', { trust: -1 }]] },
  { id: 'search', pick: (run, r) => { const c = outsiders(run), l = r.shuffle(wellOnes(run).flatMap(g => c.filter(id => tied(g.id, id)).map(id => ({ who: g.id, other: id })))); return l[0]; }, text: (N) => N.who + ' has tied a rope to the gate and means to go and look for ' + N.other + '.',
    options: [['go', (N) => 'Hold the rope for ' + N.who, 'They rest tonight: no help from them. They may not find anyone.', { busy: 'who', come: 'other', luck: .65 }], ['lamp', () => 'Go along, with your lamp', 'A third of tonight\'s oil. Two will find what one may not.', { oil: .67, come: 'other' }], ['bar', () => 'Bar the gate', 'Lose one trust.', { trust: -1 }]] },
  { id: 'lampoil', pick: (run, r) => { const w = r.pick(guests(run)); return w && { who: w.id }; }, text: (N) => 'The oil can is lighter than it was. ' + N.who + ' will not look at you. "I kept one lit. Only a small one. I do not like the dark."',
    options: [['keep', () => '"Keep it lit"', 'A fifth of tonight\'s oil.', { oil: .8, trust: 1 }], ['candle', () => 'Sprinkle their corner with holy water, and take the oil back', 'One use of holy water.', { pay: 'holy' }], ['lock', () => 'Lock up the oil', 'Lose one trust.', { trust: -1 }]] },
  { id: 'damp', pick: run => ['salt', 'garlic', 'ash'].every(t => run.tools[t] > 0) && {}, text: () => 'The damp has reached the shelf. You have two hands and time for one trip.',
    options: [['salt', () => 'Save the salt', 'Lose one garlic and one ash.', { pay: ['garlic', 'ash'] }], ['garlic', () => 'Save the garlic', 'Lose one salt and one ash.', { pay: ['salt', 'ash'] }], ['ash', () => 'Save the ash', 'Lose one salt and one garlic.', { pay: ['salt', 'garlic'] }]] },
  { id: 'window', pick: (run, r) => { const w = r.shuffle(guests(run).filter(g => P[g.id].tags.some(t => ['grief', 'prays', 'candles', 'keepsake'].includes(t))))[0]; return w && { who: w.id }; }, text: (N) => N.who + ' wants to leave a candle in the window tonight, for someone who is not coming back.',
    options: [['light', () => 'Light it together', 'One more trust. A light is seen by everything.', { trust: 1, lure: 1 }], ['inside', () => 'Light it in an inner room', 'A tenth of tonight\'s oil.', { oil: .9 }], ['dark', () => 'Say no', '', { busy: 'who' }, , (N) => N.who + ' will not help tonight.']] },
  { id: 'song', pick: run => guests(run).length > 2 && {}, text: () => 'Someone has found the guitar. Someone else has found the words. They look at you, because you are the one who says no.',
    options: [['sing', () => 'Sing, and loudly', 'One more trust. The yard will hear it.', { trust: 1, lure: 1 }], ['hum', () => 'Quietly, by one good lamp', 'A fifth of tonight\'s oil. One more trust.', { oil: .8, trust: 1 }], ['no', () => 'Not tonight', 'Nothing. Only the rain.', {}]] },
  { id: 'doubt', pick: (run, r) => { const g = r.shuffle(guests(run)); const t = r.shuffle(['salt', 'garlic', 'vinegar', 'tawas']).find(x => run.tools[x] > 0); return g.length > 2 && t && { who: g[0].id, other: g[1].id, tool: t }; }, text: (N) => N.other + ' takes you aside. "It is about ' + N.who + '. Have you ever seen them asleep?"',
    options: [['test', (N, m) => 'Ask ' + N.who + ' to be tested, with the ' + T[m.tool].name.toLowerCase(), 'One use. If it does nothing, lose one trust.', { test: 1 }], ['speak', (N) => 'Speak up for ' + N.who + ' before everyone', '', { busy: 'other' }, , (N) => N.other + ' will not help tonight.'], ['nod', () => 'Nod, and say nothing', 'Lose one trust. Whispers grow.', { trust: -1 }]] },
];
const MT = by(MATTERS), outsiders = run => PEOPLE.map(p => p.id).filter(id => !run.guests[id] && (run.real[id] === 'turned' || (run.real[id] === 'out' && run.folk[id] !== 'house')) && !run.backs.some(b => b.id === id));
const nm = m => ({ who: m.who && P[m.who].call, other: m.other && P[m.other].call });
function newMatter(run, ev) {
  run.matter = null; if (!guests(run).length) return; const r = dice(run, 'matter'), hit = {};
  for (const x of MATTERS) { const p = x.pick(run, r); if (p) hit[x.id] = p; } const ids = Object.keys(hit); if (!ids.length) return;
  const id = fresh(run, 'matter', ids, r), m = run.matter = { id, night: run.night, done: null, ...hit[id] }; if (m.room) m.place = ROOM[m.room].name.toLowerCase(); ev.push(['matter', id, MT[id].text(nm(m), m)]);
}
function optionsOf(run) { const m = run.matter, N = nm(m); return MT[m.id].options.map(o => ({ id: o[0], text: o[1](N, m), cost: o[5] ? o[5](N, m) : o[2], off: [].concat(o[3].pay || []).some(t => run.tools[t] < 1) || (!!o[3].test && run.tools[m.tool] < 1) || undefined })); }
function matterView(run) { const m = run.matter; return m && run.phase === 'morning' && m.night === run.night ? { id: m.id, night: m.night, who: m.who || null, other: m.other || null, room: m.room || null, text: MT[m.id].text(nm(m), m), options: optionsOf(run), done: m.done, result: m.result || null } : null; }
function settle(run, id, ev) {
  const m = run.matter, o = MT[m.id].options.find(x => x[0] === id), e = o[3], N = nm(m), next = run.night + 1, r = dice(run, 'settle'), said = []; m.done = id;
  const at = ev.length;
  if (e.pay) { for (const t of [].concat(e.pay)) run.tools[t]--; ev.push(['tools', { ...run.tools }]); }
  if (e.oil) { run.oilCut = { night: next, k: e.oil }; said.push('The lamp will burn shorter tonight.'); }
  if (e.ask) { run.askOff = next; said.push('You will not have the patience for many questions tonight.'); }
  if (e.busy) { const g = run.guests[m[e.busy]]; if (g) g.busy = next; said.push(N[e.busy] + ' will rest tonight.'); }
  if (e.shut) { run.shut = { night: next, room: m.room }; said.push('The ' + m.place + ' is closed tonight. Whoever slept there needs another bed.'); }
  if (e.hurt) { const g = run.guests[m[e.hurt]]; if (g && r.chance(.7)) { g.hurt = Math.max(1, g.hurt); g.hurtOn = run.night; ev.push(['hurt', g.id, g.room]); said.push('By noon the fever is worse.'); } else said.push('By noon the fever is gone. Luck.'); }
  if (e.come) { if (!e.luck || (!isBad(run.guests[m.who] || {}) && r.chance(e.luck))) { run.real[m[e.come]] = 'out'; run.backs.unshift({ id: m[e.come], why: 'called' }); said.push(N[e.come] + ' will be at your door tonight.'); } else said.push(N.who + ' comes back alone, wet to the neck.'); }
  if (e.lure) { run.lure = next; said.push('Something out there has turned its head.'); }
  if (e.secret) { run.secrets.push(m.who); ev.push(['say', m.who, LINES[m.who].s, 'secret']); }
  let trust = e.trust || 0;
  if (e.test) { const g = run.guests[m.who], t = T[m.tool], k = isBad(g) && t.marks[g.kind], react = k ? k[0] : 'none', sign = k ? k[1] : null, text = k ? SG[sign].how : NONE[t.id]; run.tools[t.id]--; g.tests[t.id] = react; g.tested = { tool: t.id, react }; if (!k) trust = -1; ev.push(['tested', g.id, t.id, react, sign, text], ['tools', { ...run.tools }]); said.push(k ? 'Nobody says anything. No person does that.' : N.who + ' puts the cup down carefully. "Now you."'); }
  if (trust) setTrust(run, trust, ev);
  m.result = said.join(' ') || 'It is settled, for today.'; ev.splice(at, 0, ['settled', id, m.result]); log(run, MT[m.id].text(N, m) + ' ' + m.result);
}

/* ---------- the last night ---------- */
function startSiege(run, ev) {
  const r = dice(run, 'siege');
  for (const g of guests(run).filter(x => x.kind)) { // whatever is still inside opens the door for the rest
    const v = r.shuffle(guests(run).filter(x => !isBad(x) && x.id !== g.id)).slice(0, 2); ev.push(['reveal', g.id, g.kind], ['tell', g.kind === 'tiyanak' ? 'The bundle climbs out of its cloth and lifts the bar from the front door.' : P[g.id].call + ' lifts the bar from the front door, and smiles at you with too much of the mouth.']);
    for (const x of v) strikeLast(run, x, ev); if (!run.host) heartsDown(run, ev, lvl(run).betray); run.host = true; if (run.phase === 'end') return; if (isBad(g)) drop(run, g.id, 'lost'); else { g.kind = null; g.bundle = null; }
  }
  const kinds = r.shuffle(uniq(run.outside.concat(run.kinds))), n = lvl(run).waves + (run.host ? 2 : 0) + (run.lure === run.night ? 1 : 0), spots = r.shuffle(ROOMS.filter(x => x.id !== 'prayer').map(x => x.id)); run.siege = { i: 0, n, waves: [], tired: [] };
  if (run.host) { ev.push(['tell', 'The front door is open now. There will be more of them.']); }
  for (let i = 0; i < n; i++) {
    const k = kinds[i % kinds.length], right = W[r.pick(C[k].wards)], wrong = r.shuffle(WARDS.filter(w => !w.beats.includes(k))).slice(0, 3), tells = r.shuffle(SIGNS.filter(s => s.creature === k && !s.needs)).slice(0, 2).map(s => s.id);
    run.siege.waves.push({ kind: k, room: spots[i % spots.length], tells, options: r.shuffle([right, ...wrong]).map(w => w.id) });
  }
  ev.push(['tell', 'They do not knock tonight.']); tellWave(run, ev);
}
function tellWave(run, ev) { const s = run.siege, w = s.waves[s.i]; ev.push(['wave', s.i, s.n, w.room, waveText(w)], ['sound', C[w.kind].sound, w.room]); }
const waveText = w => 'At the ' + ROOM[w.room].name.toLowerCase() + '. ' + w.tells.map(t => SG[t].how).join(' ');
function strikeLast(run, x, ev) { const mates = inRoom(run, x.room, x.id).length; if (x.hurt || !mates) { drop(run, x.id, 'lost'); ev.push(['lost', x.id, x.room]); } else { x.hurt = 1; x.hurtOn = run.night; ev.push(['hurt', x.id, x.room]); } }
const DOORS = ['mend', 'watch', 'pray', 'dog']; // guests who can hold a door once on the last night
function wave(run, ward, ev) {
  const s = run.siege, w = s.waves[s.i], ok = W[ward].beats.includes(w.kind), here = inRoom(run, w.room).filter(g => !isBad(g)), well = here.filter(g => !g.hurt);
  const guard = well.find(g => DOORS.includes(P[g.id].ability) && !s.tired.includes(g.id)), spare = C[w.kind].wards.find(x => run.tools[x] > 1 && x !== 'mirror');
  const hold = text => { s.tired.push(guard.id); ev.push(['help', guard.id, P[guard.id].ability, text]); };
  if (ok && well.length) ev.push(['held', ward, w.kind]);
  else if (ok) { // the right thing, and nobody with two good hands to hold it up
    ev.push(['held', ward, w.kind], ['tell', here.length ? 'Nobody well enough to hold the door. You hold it yourself.' : 'The room is empty. You run there and hold the door yourself.']); if (dice(run, 'alone', s.i).chance(lvl(run).empty)) heartsDown(run, ev);
  } else if (guard) { ev.push(['broke', ward, w.kind, null]); hold('Holds the door shut with both arms until it goes away. Will not manage that twice.'); }
  else if (spare && !s.spare) { s.spare = 1; run.tools[spare] -= 2; ev.push(['broke', ward, w.kind, null], ['tell', 'It is not enough. You throw everything you have after it, two measures of ' + T[spare].name.toLowerCase() + ', and that is.'], ['tools', { ...run.tools }]); }
  else { const r = dice(run, 'wave', s.i), near = guests(run).filter(g => ROOM[w.room].near.includes(g.room)), v = r.pick(here.length ? here : near.length ? near : [null]); ev.push(['broke', ward, w.kind, v ? v.id : null]); if (v) strikeLast(run, v, ev); heartsDown(run, ev, lvl(run).breach); }
  if (run.phase === 'end') return;
  s.i++; if (s.i < s.n) return tellWave(run, ev);
  const sc = score(run); finish(run, run.host ? 'host' : !sc.saved ? 'alone' : sc.saved * 2 < sc.came ? 'few' : sc.saved === sc.came ? 'all' : 'dawn', ev);
}
function finish(run, id, ev) { if (run.phase === 'end') return; run.phase = 'end'; run.ending = id; ev.push(['phase', 'end', run.night], ['end', id]); }
function score(run) {
  const saved = guests(run).filter(g => !isBad(g)).length, n = run.came.length, alive = run.ending !== 'taken' && run.ending !== 'cast';
  const points = Math.max(0, (alive ? saved * 100 : 0) + run.stats.driven * 60 + run.hearts * 40 + run.trust * 20 - run.stats.wrong * 100), won = !!run.ending && alive && saved > 0 && saved * 2 >= n;
  return { saved: alive ? saved : 0, came: n, won, points, rank: !won ? 'The town will remember this' : saved === n ? 'Keeper of the lamp' : saved >= n * .75 ? 'Good neighbor' : 'Survivor', ending: run.ending };
}

/* ---------- what may be done ---------- */
function why(run, name, d) {
  if (!ACT[name]) return 'No such act.'; const v = cur(run), ph = run.phase, need = p => ph !== p ? 'Not now.' : null;
  switch (name) {
    case 'accuse': return need('dusk') || (run.accused ? 'Only one accusation each dusk.' : !run.guests[d.who] ? 'They are not in the house.' : d.bundle && !run.guests[d.who].bundle ? 'They carry nothing.' : null);
    case 'prep': return need('dusk') || (run.prep ? 'There is only time for one.' : !run.preps.includes(d.id) ? 'Not possible tonight.' : PR[d.id].who && !run.guests[d.who] ? 'Choose a guest.' : null);
    case 'door': return need('dusk');
    case 'burn': case 'admit': case 'refuse': return need('door');
    case 'mark': return need('door') || (!SG[d.sign] ? 'No such mark.' : null);
    case 'ask': return need('door') || (v.asked.length >= maxAsk(run) ? 'No more questions. Decide.' : d.q === 'about' ? (!SG[d.sign] || SG[d.sign].needs ? 'Point at something.' : v.asked.includes('about:' + d.sign) ? 'You asked that.' : null) : !QUESTIONS.some(q => q.id === d.q) ? 'No such question.' : v.asked.includes(d.q) ? 'You asked that.' : null);
    case 'tool': return need('door') || (!T[d.id] || d.id === 'lamp' ? 'No such tool.' : run.tools[d.id] < 1 ? 'None left.' : v.tests[d.id] ? 'You tried that.' : null);
    case 'bundle': return need('door') || (!v.bundle ? 'They carry nothing.' : null);
    case 'place': return need('rooms') || (!run.guests[d.who] ? 'They are not in the house.' : !ROOM[d.room] ? 'No such room.' : isShut(run, d.room) ? 'Nobody can sleep there tonight.' : inRoom(run, d.room, d.who).length >= ROOM[d.room].beds ? 'That room is full.' : run.guests[d.who].locked === run.night && run.guests[d.who].room ? 'That door is locked tonight.' : null);
    case 'auto': return need('rooms');
    case 'sleep': return need('rooms') || (guests(run).some(g => !g.room) ? 'Someone still needs a bed.' : null);
    case 'choose': return need('night') || (run.siege || !NG[run.scene].options.some(o => o[0] === d.id) ? 'Not now.' : null);
    case 'ward': return need('night') || (!run.siege || !run.siege.waves[run.siege.i].options.includes(d.id) ? 'Not now.' : null);
    case 'find': { const e = run.evidence.find(x => x.id === d.id); return ph !== 'morning' && ph !== 'dusk' ? 'Not now.' : !e ? 'Nothing there.' : e.found ? 'You have that.' : null; }
    case 'note': return !P[d.who] || !(SG[d.sign] || C[d.sign]) ? 'No such mark.' : null;
    case 'rest': return need('morning');
    case 'settle': { const m = run.matter; if (ph !== 'morning' || !m || m.night !== run.night) return 'Not now.'; if (m.done) return 'That is decided.'; const o = optionsOf(run).find(x => x.id === d.id); return !o ? 'No such choice.' : o.off ? 'You do not have that.' : null; }
  }
}
const can = (run, name, d) => !why(run, name, d || {});
function act(run, name, d) { d = d || {}; const no = why(run, name, d); if (no) return [['no', no]]; const ev = []; ACT[name](run, d, ev); return ev; }

/* ---------- what may be known ---------- */
const PROPS = p => P[p].look.prop;
function visitor(run) {
  const v = cur(run); if (!v) return null; const dark = run.oil <= 0, signs = v.signs.filter(s => !dark || SG[s].where === 'sound').concat(v.shown), r = dice(run, 'face', run.qi);
  return { index: run.qi, count: run.queue.length, person: v.person, signs, strength: Object.fromEntries(signs.map(s => [s, v.strength[s] || 1])), face: r.pick(['calm', 'afraid', 'afraid', 'sad', 'sick', 'angry', 'proud']), prop: PROPS(v.person), bundle: v.bundle ? 'bundle' : null,
    ask: ['home', 'family', 'road', 'last', 'about'], left: maxAsk(run) - v.asked.length, asked: v.asked.slice(), twin: !!v.twin, again: !!v.again && v.again !== 'called', marked: v.marked.slice(), heard: (v.heard || []).slice(), growl: !!v.growl, tests: { ...v.tests }, answers: copy(v.answers), dark };
}
const KNOWN = Object.fromEntries(PEOPLE.map(p => [p.id, { call: p.call, facts: p.facts }]));
function view(run) {
  const sg = run.siege, w = sg && sg.waves[sg.i], sc = NG[run.scene];
  return {
    people: KNOWN, matter: matterView(run),
    phase: run.phase, night: run.night, last: LAST, level: run.level, twist: run.twist, daily: run.daily, heirloom: run.heirloom, hearts: run.hearts, heartsMax: run.heartsMax, trust: run.trust, oil: run.oil, oilMax: run.oilMax, board: { closed: run.road, text: RD[run.road].closed },
    tools: TOOLS.filter(t => t.id !== 'lamp').map(t => ({ id: t.id, uses: run.tools[t.id] })), visitor: visitor(run),
    guests: guests(run).map(g => ({ id: g.id, room: g.room, since: g.since, hurt: g.hurt, bundle: g.bundle ? 'bundle' : null, ability: P[g.id].ability, locked: g.locked === run.night, marks: g.marked.slice(), answers: copy(g.answers), tests: { ...g.tests }, tested: g.tested || null })),
    rooms: ROOMS.map(r => ({ id: r.id, beds: isShut(run, r.id) ? 0 : r.beds, shut: isShut(run, r.id), guests: inRoom(run, r.id).map(g => g.id) })), preps: run.preps.slice(), prep: run.prep, omen: run.prowl ? { tells: run.prowl.tells.slice(), text: omenText(run.prowl) } : null, accused: run.accused, tale: run.tale === run.night && run.phase !== 'dusk' ? run.taleN : null,
    evidence: run.evidence.map(e => e.found ? copy(e) : { id: e.id, night: e.night, case: e.case, room: e.room, kind: e.kind, icon: e.icon, found: false }),
    cases: run.cases.map(c => ({ id: c.id, night: c.night, victims: copy(c.victims), suspects: Object.keys(c.suspects), rooms: copy(c.suspects), open: c.open })),
    scene: run.phase === 'night' && sc && !sg ? { id: sc.id, text: sc.text, options: sc.options.map(o => ({ id: o[0], text: o[1] })) } : null,
    siege: run.phase === 'night' && w ? { i: sg.i, n: sg.n, room: w.room, text: waveText(w), tells: w.tells.slice(), options: w.options.slice() } : null,
    folk: { ...run.folk }, grid: copy(run.grid), log: copy(run.log), secrets: run.secrets.slice(), ending: run.ending, score: run.phase === 'end' ? score(run) : null,
  };
}

/* ---------- proof ---------- */
/* Reads marks, answers and tests of one visitor. Never looks at the truth. Returns null while undecided. */
function judge(run, x) {
  const signs = x.signs, sure = signs.find(s => SG[s].sure), steps = [], open = []; let lies = x.answers.filter(a => a.claim && isLie(run, x.person, a.claim)).length;
  const what = c => ({ verdict: c === 'tiyanak' ? 'bundle' : 'creature', creature: c });
  if (sure) return { ...what(SG[sure].creature), steps: [SG[sure].name + '. No person has that.'] };
  const page = {}; for (const s of signs) for (const c of SG[s].pages) (page[c] = page[c] || []).push(s);
  const two = Object.keys(page).filter(c => page[c].length > 1).sort((a, b) => page[b].length - page[a].length)[0]; if (two) return { ...what(two), steps: page[two].map(s => SG[s].name + '.').concat('Both are on the page of the ' + C[two].name + '.') };
  for (const s of signs) {
    if (fits(s, x.person)) { steps.push(SG[s].name + ': the notebook explains it.'); continue; }
    const a = x.answers.find(y => y.sign === s && y.claim);
    if (a && !isLie(run, x.person, a.claim)) { steps.push(SG[s].name + ': the reason checks out.'); continue; }
    const t = Object.keys(x.tests).find(y => ['none', 'sneeze', 'sting'].includes(x.tests[y]) && SG[s].pages.every(c => T[y].pages.includes(c)));
    if (t) { steps.push(SG[s].name + ': but the ' + T[t].name.toLowerCase() + ' did nothing.'); continue; }
    open.push(s);
  }
  if (signs.length && lies) return { ...what(SG[open[0] || signs[0]].creature), steps: ['One mark: ' + SG[open[0] || signs[0]].name + '.', 'And one lie.'] };
  if (!open.length) return { verdict: 'person', creature: null, steps: steps.concat(signs.length ? 'Nothing is left unexplained.' : lies ? 'A lie, but not one mark. A person with a secret.' : 'Not one mark.') };
  return { open };
}
function solveDoor(run) {
  const plan = []; let R = run, own = false; const go = (n, d) => { if (!own) { R = copy(run); own = true; } act(R, n, d); plan.push([n, d]); };
  for (let i = 0; i < 12; i++) {
    const x = visitor(R), j = judge(R, x); if (j.verdict) return { ok: true, who: x.person, plan, ...j };
    const ask = j.open.find(s => !x.asked.includes('about:' + s)); if (ask && x.left > 0) { go('ask', { q: 'about', sign: ask }); continue; }
    // test the tool that covers the open mark and that we have most of; the nightly mirror first
    const tl = TOOLS.filter(t => t.pages.length && R.tools[t.id] > 0 && !x.tests[t.id] && SG[j.open[0]].pages.every(c => t.pages.includes(c))).sort((a, b) => (b.nightly ? 99 : R.tools[b.id]) - (a.nightly ? 99 : R.tools[a.id]))[0];
    if (tl) { go('tool', { id: tl.id }); continue; }
    return { ok: false, who: x.person, plan, verdict: 'unsure', creature: null, steps: ['No way left to test ' + SG[j.open[0]].name + '. The tools are spent.'] };
  }
}
function solveCase(run, all) {
  const vw = view(run); let miss = false;
  for (const c of vw.cases.slice().reverse()) {
    if (!c.open) continue; const ev = run.evidence.filter(e => e.case === c.id), known = ev.filter(e => e.found || all); if (known.length < ev.length) miss = true;
    let left = c.suspects.slice(); const steps = ['Night ' + c.night + '. It could be ' + left.length + ' of your guests.'], pages = known.filter(e => e.points.type === 'page').map(e => e.points.pages);
    for (const e of known) { if (e.points.type === 'page' || e.points.type === 'none') continue; const k = left.filter(id => hits(e.points, id, c.rooms)); if (k.length < left.length) steps.push(e.text + ' That leaves ' + (k.length < 5 ? k.map(id => P[id].call).join(', ') : k.length) + '.'); left = k; }
    if (left.length === 1 && run.guests[left[0]]) { const pg = pages[0] || [], bundle = pg.includes('tiyanak'); return { ok: true, verdict: bundle ? 'bundle' : 'creature', who: left[0], creature: pg[0] || null, steps, plan: [['accuse', bundle ? { who: left[0], bundle: true } : { who: left[0] }]] }; }
  }
  for (const g of vw.guests) { const t = g.tested && g.tested.react !== 'none' && g.tested.tool; if (t) return { ok: true, verdict: 'creature', who: g.id, creature: T[t].pages[0], steps: [P[g.id].call + ' could not bear the ' + T[t].name.toLowerCase() + '. No person does that.'], plan: [['accuse', { who: g.id }]] }; }
  return { ok: !miss, verdict: miss ? 'unsure' : 'quiet', who: null, creature: null, steps: [miss ? 'There is still something to find.' : 'Nothing points at anyone in the house.'], plan: [] };
}
/* all: true reasons as if every clue had been picked up */
function solve(run, all) {
  if (cur(run)) return solveDoor(run);
  if (run.phase === 'morning' || run.phase === 'dusk') return solveCase(run, all);
  if (run.phase === 'night' && run.siege) { const w = view(run).siege, k = SG[w.tells[0]].creature, o = w.options.find(id => W[id].beats.includes(k)); return { ok: !!o, verdict: 'ward', who: null, creature: k, steps: w.tells.map(t => SG[t].name + '.').concat('The ' + C[k].name + '. ' + W[o].name + '.'), plan: [['ward', { id: o }]] }; }
  return { ok: true, verdict: 'quiet', who: null, creature: null, steps: [], plan: [] };
}
function lesson(run) {
  return run.misses.map(m => m.creature ? { ...m, text: P[m.person].call + (m.creature === 'tiyanak' ? ' carried in a Tiyanak. ' : ' was the ' + C[m.creature].name + '. ') + m.missed.map(s => SG[s].how).join(' ') } : m);
}
function speak(run, person, kind) {
  const l = LINES[person], r = dice(run, 'speak', person, kind); if (kind === 'plead') return r.pick(['Please. It is behind me. Please.', 'I will say anything you want. Only open.', 'Look at me. Look properly. You know me.', 'My hands have stopped hurting. That is bad, no?']);
  if (kind === 'knock') return l.k[(run.seed + run.night) % 2]; if (kind === 'morning') return l.m[(run.seed + run.night) % 2]; const m = { thanks: 't', away: 'a', accused: 'x', tie: 'b', secret: 's' }[kind]; return m ? l[m] : pool[kind] ? r.pick(pool[kind]) : '';
}
function unlock(progress, run) {
  const p = Object.assign({ runs: 0, wins: 0, night: 0, best: 0, levels: [], secrets: [], creatures: [], endings: [], open: [], daily: {} }, copy(progress || {})), sc = score(run);
  p.runs++; p.night = Math.max(p.night, run.night); p.best = Math.max(p.best, sc.points); if (sc.won) { p.wins++; p.levels = uniq(p.levels.concat(run.level)); }
  p.secrets = uniq(p.secrets.concat(run.secrets)); p.creatures = uniq(p.creatures.concat(run.outside, run.misses.map(m => m.creature).filter(Boolean))); if (run.ending) p.endings = uniq(p.endings.concat(run.ending)); if (run.daily) p.daily[run.daily] = Math.max(p.daily[run.daily] || 0, sc.points);
  const fresh = UNLOCKS.filter(u => !p.open.includes(u.id) && u.test(run, p)).map(u => u.id); p.open = p.open.concat(fresh); return { progress: p, fresh };
}
/* which preparation answers what was seen at dusk */
function answerOmen(run) { const o = view(run).omen; if (!o) return null; const k = SG[o.tells[0]].creature; return { creature: k, prep: run.preps.find(id => PR[id].stops.includes(k)) || null }; }
const ALL = [PEOPLE, SIGNS, TOOLS, ROOMS, PREPS, CREATURES, WARDS, NIGHTS, BUNDLES, ROADS, QUESTIONS, UNLOCKS], find = id => { for (const l of ALL) { const x = l.find(y => y.id === id); if (x) return x; } return null; };

for (const p of PEOPLE) p.lines = LINES[p.id];
root.Town = { LOOKS, TRAITS, PEOPLE, TAGS, CREATURES, SIGNS, TOOLS, ROOMS, BUNDLES, LINES, HOMES, ROADS, QUESTIONS, ABILITIES, PREPS, NIGHTS, MATTERS, WARDS, TWISTS, HEIRLOOMS, ENDINGS, LEVELS, UNLOCKS, RULES, NOTE, newRun, view, visitor, act, can, solve, answerOmen, lesson, score, unlock, dailySeed, rng, find, speak, isLie, fits, shows };
})(typeof window === 'undefined' ? globalThis : window);
