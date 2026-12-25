// Tournament Arc 2: the flow from title to ending, saves, the fight clock, first lessons and settings.
// Author: Karl Bien Madrid
/* The run is saved at every choice. A fight that is cut short by a reload starts again from the draft. A finished fight counts at once.
   Every button of the interface arrives in act(name, data); the names are listed in ui.js. More acts than the ones listed there:
   title (leave to the title, the run stays saved) · draft.arrange · bind {k} · bind.reset · set {k: 'cast', v: 'quick' | 'confirm'}
   Testers: window.__arc, see the end of this file. */
(function () {
'use strict';
const A = window.Arc, In = window.Input, STEP = .05, SAVE = 1, KEEP = 'arc3:';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), obj = v => v !== null && typeof v === 'object' && !Array.isArray(v), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, num = (v, a = -1e6, b = 1e6) => typeof v === 'number' && isFinite(v) && v >= a && v <= b, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), copy = v => JSON.parse(JSON.stringify(v)), any = l => l[Math.random() * l.length | 0];
/* ---- colleagues: a missing or broken function must never stop the game ---- */
const told = new Set(), errors = [], complain = (name, e) => { if (!told.has(name)) { told.add(name); errors.push(name + ': ' + (e && e.message || e)); console.error('Tournament Arc, ' + name, e); } };
function call(who, fn, a, b, c, d) { const o = window[who], g = o && o[fn]; if (typeof g !== 'function') return undefined; try { return g.call(o, a, b, c, d); } catch (e) { complain(who + '.' + fn, e); return undefined; } }
const sound = k => call('Sound', 'ui', k), note = (t, k) => call('UI', 'note', t, k), calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ================= saves. Nothing read from storage is trusted ================= */
const load = (k, p = KEEP) => { if (p === KEEP && mem.has(k)) return JSON.parse(mem.get(k)); try { return JSON.parse(localStorage.getItem(p + k)); } catch (e) { return null; } };
const save = (k, v) => { if (trial) return; const t = v === null || v === undefined ? null : JSON.stringify(v); try { if (t === null) localStorage.removeItem(KEEP + k); else localStorage.setItem(KEEP + k, t); mem.delete(k); nosave = mem.size > 0; } catch (e) { mem.set(k, t); nosave = true; } };
const mem = new Map(); let nosave = false; // a page that may not store anything keeps the saves in memory, as text, until it is closed
let trial = false; // a match started by a tester never touches the saves
const BASE = { music: .6, sfx: .8, crowd: .6, quality: 'auto', size: 'm', slowAim: true, shake: true, flash: true, hints: true, cast: 'quick', speed: 1, auto: false };
const ONE = { quality: ['auto', 0, 1, 2], size: ['s', 'm', 'l'], cast: ['quick', 'confirm'], speed: [1, 2] };
const goodOpt = (k, v) => has(BASE, k) && (ONE[k] ? ONE[k].includes(v) : typeof BASE[k] === 'boolean' ? typeof v === 'boolean' : num(v, 0, 1));
const readOpts = o => { const r = { ...BASE }; if (obj(o)) for (const k in BASE) if (goodOpt(k, o[k])) r[k] = o[k]; return r; };
const LOOK = { hairCol: 'hair', col: 'cloth', col2: 'cloth', skin: 'skin' }, lookOk = (k, v) => LOOK[k] ? A.SWATCH[LOOK[k]].some(s => s[0] === v) : has(A.LOOKS, k) && A.LOOKS[k].some(s => s[0] === v);
const TEXT = { name: 14, move: 22, say: 60 }, SET = { el: A.ELEMENTS, tr: A.TROPES, style: A.STYLES, key: A.MOVES, mod: A.MODS };
const words = (v, n, d) => { if (typeof v !== 'string') return d; v = v.replace(/[\u0000-\u001f<>]/g, '').slice(0, n); return v.trim() ? v : d; };
/* Captains saved before the frame was a choice are sturdy. */
const lookKeys = () => [...new Set([...Object.keys(A.CAPTAIN.look), ...(A.LOOKS.frame ? ['frame'] : [])])];
function readCap(c) { if (!obj(c)) return null; const D = A.CAPTAIN, r = { ...D, look: { ...D.look } }; if (A.LOOKS.frame) r.look.frame = 'sturdy'; for (const k in TEXT) r[k] = words(c[k], TEXT[k], D[k]); for (const k in SET) if (has(SET[k], c[k])) r[k] = c[k]; if (obj(c.look)) for (const k of lookKeys()) if (lookOk(k, c.look[k])) r.look[k] = c.look[k]; return r; }
/* A captain of version 1 keeps the name, the fighting style and, as near as possible, the looks. Its looks were numbers in these lists. */
const OLD = { h: ['hair', 'bald spikes slick long ponytail twintails bob topknot mane mohawk afro curls flame'], e: ['eyes', 'wide sharp closed narrow tired kind blank sleepy'], o: ['outfit', 'gi coat robe armor tracksuit raincoat suit wraps sailor'], k: ['build', 'slim average heavy'], w: ['weapon', 'none sword staff hammer gauntlets scythe fan spear twin book umbrella cards shield'], a: ['head', 'none horns straw mask goggles flower eyepatch headband crown ears glasses none helmet flower none'], b: ['back', 'none scarf cape wings tail drum'] };
const TINT = { fire: 'red', bolt: 'gold', tide: 'blue', wind: 'green', dark: 'plum', iron: 'orange' }, TINT2 = { fire: 'red', bolt: 'blond', tide: 'navy', wind: 'teal', dark: 'plum', iron: 'orange' };
function oldCap() {
  const c = load('cap', 'arc2:'); if (!obj(c)) return null; const L = obj(c.look) ? c.look : {}, look = {}, el = has(A.ELEMENTS, c.el) ? c.el : 'fire'; for (const k in OLD) { const [name, l] = OLD[k], v = l.split(' ')[L[k]]; if (v) look[name] = v; }
  look.hairCol = ['black', 'white', TINT2[el]][L.t] || 'black'; look.col = [TINT[el], 'ink', 'cream'][L.c] || TINT[el]; look.aura = { fire: 'flame', bolt: 'sparks', tide: 'bubbles', wind: 'leaves', dark: 'smoke', iron: 'gears' }[el]; if (L.a === 11) look.face = 'beard'; if (L.a === 14) look.face = 'scar'; return readCap({ ...c, look });
}
const strs = (l, ok, max) => Array.isArray(l) && l.length <= max && l.every(ok), nums = o => o === undefined || o === null || obj(o) && Object.values(o).every(v => num(v, -100, 1000)), fighter = id => A.FIGHTERS.some(f => f.id === id), gearOk = id => has(A.gearById, id);
const unitOk = u => u === null || obj(u) && (u.id === 'cap' || fighter(u.id)) && int(u.form, 1, 3) && (u.gear == null || gearOk(u.gear)) && (u.path == null || u.path === 0 || u.path === 1) && nums(u.plus) && (u.second == null || has(A.MOVES, u.second));
const listOk = (l, ok) => l === null || Array.isArray(l) && l.length > 0 && l.length <= 5 && l.every(ok);
function runOk(r) { // field by field, then tried out
  try {
    const fresh = A.newRun(1, 0); if (!obj(r) || r.v !== fresh.v) return false; for (const k in fresh) if (typeof fresh[k] === 'number' ? !num(r[k], 0, 1e12) : typeof fresh[k] === 'boolean' ? typeof r[k] !== 'boolean' : Array.isArray(fresh[k]) ? !Array.isArray(r[k]) : !(k in r)) return false;
    if (!int(r.rank, 0, A.RANKS.length - 1) || !int(r.round, 1, A.WINS) || !int(r.lives, 1, A.LIVES) || !int(r.gold, 0, 9999) || !int(r.fights, 0, 99) || r.team.length !== 6 || r.bench.length !== A.BENCH || !r.team.every(unitOk) || !r.bench.every(unitOk) || r.team.filter(u => u && u.id === 'cap').length !== 1 || r.bench.some(u => u && u.id === 'cap') || r.team.filter(Boolean).length > A.teamSize(r.round)) return false;
    if (!strs(r.bag, gearOk, 200) || !strs(r.shop, id => id === null || fighter(id), 9) || !strs(r.tech, k => has(A.TECHS, k), 12) || !listOk(r.offer, gearOk) || !listOk(r.camp, k => has(A.campById, k)) || !listOk(r.learn, k => has(A.TECHS, k)) || !listOk(r.seconds, k => has(A.MOVES, k)) || !nums(r.mods) || !nums(r.perk) || !obj(r.rival) || !strs(r.log, obj, 60)) return false;
    r.team.forEach((u, i) => { if (u) u.slot = i; }); const t = copy(r); A.foe(t); A.begin(t).step(); return true;
  } catch (e) { return false; }
}
const TOT = () => ({ time: 0, best: 1, combos: [], counters: 0 }), totOk = t => obj(t) && num(t.time, 0) && num(t.best, 0) && num(t.counters, 0) && Array.isArray(t.combos) && t.combos.every(k => has(A.COMBOS, k));
function readRun() { // {cap, slot, run, tot} or, after the last match, {cap, over}
  const s = load('run'); if (!obj(s) || s.save !== SAVE) return null; const c = readCap(s.cap); if (!c) return null; const now_ = capNow(); A.setCaptain(c); let r = null;
  if (obj(s.over) && obj(s.over.run) && Array.isArray(s.over.run.team) && s.over.run.team.every(unitOk) && int(s.over.run.round, 1, A.WINS + 1) && totOk(s.over)) r = { cap: c, over: { ...s.over, won: !!s.over.won, rankUp: int(s.over.rankUp, 1, 9) ? s.over.rankUp : null } };
  else if (runOk(s.run)) r = { cap: c, slot: int(s.slot, 0, 2) ? s.slot : 0, run: s.run, tot: totOk(s.tot) ? s.tot : TOT() }; A.setCaptain(now_); return r;
}
function readBook(b) { b = obj(b) ? b : {}; const n = (k, m = 1e6) => int(b[k], 0, m) ? b[k] : 0, S = obj(b.seen) ? b.seen : {}, rivals = {}; if (obj(S.rivals)) for (const k in S.rivals) if (has(A.leaderById, k) && obj(S.rivals[k])) rivals[k] = { won: int(S.rivals[k].won, 0, 1e6) ? S.rivals[k].won : 0, lost: int(S.rivals[k].lost, 0, 1e6) ? S.rivals[k].lost : 0 };
  const l = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(ok))] : []; return { runs: n('runs'), wins: n('wins'), best: n('best', A.WINS), chain: n('chain', 999), rank: n('rank', A.RANKS.length - 1), seen: { fighters: l(S.fighters, fighter), combos: l(S.combos, k => has(A.COMBOS, k)), rivals } }; }

/* ================= state ================= */
let opts, book, caps, slot, rank, taught; // kept between visits
let run = null, runCap = null, runSlot = 0, tot = TOT(), saved = null, last = null /* the last result */, ended = null;
let drafted = 0, ready = false, mode = 'boot', first = false, undo = [], capUndo = [], sel = null, scout = false, sub = null /* what the settings or the rules lie on top of */, clock = 0;
let f = null, foe = null, paused = false, acc = 0, tail = 0, begun = false, took = [], stats0 = null, forced = null, lesson = null, slowT = 0, teachText = null, lost = false;
let view = { part: 'body', turn: 0, form: 1, show: null, t: 0 }, turbo = 0, bot = false, log = [], frames = 0, fps = 60, lastT = 0, tune = '', tuneT = 0;
function readAll() { opts = readOpts(load('opts')); book = readBook(load('book')); const c = load('caps'); caps = [0, 1, 2].map(i => Array.isArray(c) ? readCap(c[i]) : null); if (!caps.some(Boolean) && !Array.isArray(c)) { const o = oldCap(); if (o) { caps[0] = o; save('caps', caps); } } slot = load('slot'); if (!int(slot, 0, 2) || !caps[slot]) slot = Math.max(0, caps.findIndex(Boolean)); rank = load('rank'); if (!int(rank, 0, book.rank)) rank = book.rank; taught = load('taught') === 1; ready = load('ready') === 1; drafted = load('drafted'); if (!int(drafted, 0, 3)) drafted = 0; In.setBinds(load('keys')); In.opts.cast = opts.cast; }
const capNow = () => run && runCap || caps && caps[slot] || A.CAPTAIN;
const keep = () => { if (run) save('run', { save: SAVE, cap: runCap, slot: runSlot, run, tot }); };
const screen = (name, data) => call('UI', 'screen', name, data || {});
function go(m, data) { if (mode !== m) { clock = 0; if (teachText !== null) teach(null); } mode = m; if (m !== 'fight') In.play('off'); screen(m, data); music(true); }

/* ================= screens ================= */
function title() { run = null; sub = null; f = null; paused = false; sel = null; scout = false; saved = readRun(); if (saved && saved.over) { A.setCaptain(saved.cap); ended = saved.over; return go('end', { ...ended, cap: saved.cap, team: ended.run.team, book }); } A.setCaptain(capNow()); call('FX', 'clear'); go('title', titleData()); }
const titleData = () => ({ canGo: !!saved, round: saved ? saved.run.round : 0, cap: capNow(), rank, maxRank: book.rank, book, nosave });
const capData = () => ({ cap: caps[slot], slots: caps, slot, first, canUndo: capUndo.length > 0 });
function captain(isFirst) { first = !!isFirst; if (!caps[slot]) caps[slot] = copy(A.CAPTAIN); A.setCaptain(caps[slot]); capUndo = []; view = { part: 'body', turn: 0, form: 1, show: null, t: 0 }; go('captain', capData()); }
function capSaved(draw = true) { A.setCaptain(caps[slot]); save('caps', caps); save('slot', slot); if (draw && mode === 'captain') screen('captain', capData()); }
const capMark = () => { const s = JSON.stringify([slot, caps[slot]]); if (capUndo[capUndo.length - 1] !== s) capUndo.push(s); if (capUndo.length > 40) capUndo.shift(); };
function randomCap(part) {
  const c = caps[slot], look = c.look; if (part !== 'fight') { for (const k of lookKeys()) { const l = LOOK[k] ? A.SWATCH[LOOK[k]] : A.LOOKS[k]; look[k] = any(l)[0]; } for (const k of ['head', 'back', 'face']) if (Math.random() < .4) look[k] = 'none'; if (look.col === look.col2) look.col2 = look.col === 'cream' ? 'ink' : 'cream'; }
  if (part !== 'look') for (const k in SET) c[k] = any(Object.keys(SET[k]));
}
function begin(seed) { if (!caps[slot]) return captain(true); runCap = copy(caps[slot]); runSlot = slot; A.setCaptain(runCap); run = A.newRun(seed ?? Math.floor(Math.random() * 1e9), rank); tot = TOT(); undo = []; last = null; saved = null; step(); }
function resume() { saved = readRun(); if (!saved || saved.over) return title(); run = saved.run; runCap = saved.cap; runSlot = saved.slot; tot = saved.tot; undo = []; A.setCaptain(runCap); step(); }
// Between two matches there may be several choices. What is still open is written in the run itself.
function step() {
  if (!run) return title(); sub = null; f = null; paused = false; if (run.camp && !run.camp.some(id => A.canCamp(run, id) && (!A.campById[id].pick || spots(id).length))) run.camp = null; keep();
  if (run.offer) return go('pick', { kind: 'gear', run }); if (run.learn) return go('pick', { kind: 'tech', run }); if (run.seconds) return go('pick', { kind: 'second', run }); if (run.camp) return go('camp', { run });
  const p = A.needPath(run)[0]; if (p) return go('path', { at: { where: p.where, i: p.i }, u: p.u, run }); draft();
}
const spots = id => ['team', 'bench'].flatMap(w => run[w].map((u, i) => u && A.campOk(run, id, w, i) ? { where: w, i } : null).filter(Boolean));
function draft() { foe = A.foe(run); go('draft', { run, foe, canUndo: undo.length > 0, sel, scout }); hints(); }
/* The first draft: buy a fighter, how many can fight, two copies merge. Each is shown once, and leaves when it is done or the match starts. */
let hintT = 0; function hints() {
  if (run.round > 1 || run.fights || drafted >= 3 || bot || trial || !opts.hints) return; const n = run.team.filter(Boolean).length, max = A.teamSize(run.round), twin = run.shop.some(id => id && A.owned(run, id)), all = n + run.bench.filter(Boolean).length; let k = drafted; if (k === 0 && all > 1) k = 1; if (k === 1 && n >= max) k = 2; if (k !== drafted) { drafted = k; hintT = clock; save('drafted', k); }
  const t = [`Buy a fighter. You have ${run.gold} budget.`, `${max} can fight in this match. You have ${n}.`, twin ? 'You own a fighter in the shop. Buy the second one and they merge.' : 'Two of the same fighter merge into a stronger form.'][k]; teach(t);
}
const mark = () => { undo.push(JSON.stringify(run)); if (undo.length > 30) undo.shift(); };
function change(ok, kind, back) { if (ok === false) { if (back) undo.pop(); sound('deny'); return false; } if (kind) sound(kind); step(); return true; }
const atOk = at => obj(at) && (at.where === 'team' || at.where === 'bench') && int(at.i, 0, run[at.where].length - 1);
const total = id => [...run.team, ...run.bench].filter(u => u && u.id === id).reduce((s, u) => s + [0, 1, 2, 4][u.form], 0), topForm = id => Math.max(0, ...[...run.team, ...run.bench].filter(u => u && u.id === id).map(u => u.form));

/* ================= every button ================= */
const IN = l => l.includes(mode), CHOICE = ['draft', 'path', 'camp', 'pick', 'versus', 'result'];
const ACT = {
  go() { if (mode === 'title') resume(); },
  new() { if (mode !== 'title') return; const s = readRun(), start = () => { if (!caps[slot] || !ready) captain(true); else begin(); }; /* the creator opens until a captain was confirmed once */ if (!s || s.over) return start(); ask({ text: `This ends your tournament in match ${s.run.round}. Start over?`, yes: 'Start over', no: 'Keep it' }, start); },
  captain() { if (mode === 'title') captain(false); }, rank(d) { if (d && int(d.n, 0, book.rank)) { rank = d.n; save('rank', rank); if (mode === 'title') screen('title', titleData()); } },
  book() { if (mode === 'title') go('book', { tab: 'fighters', seen: book.seen, book }); }, settings() { over('settings'); }, how() { over('how'); }, menu() { over('settings'); }, title() { if (mode === 'boot') return; In.play('off'); teach(null); if (f) { call('Stage', 'bars', false); lesson = null; paused = false; } if (trial) { trial = false; run = null; ended = null; } keepNow(); call('Sound', 'pause', false); title(); }, back() { sound('back'); back(); },
  'cap.set'(d) { if (mode !== 'captain' || !d) return; const c = caps[slot], k = String(d.key), v = d.value, L = k.startsWith('look.') ? k.slice(5) : null; if (L) { if (!lookOk(L, v)) return; if (c.look[L] !== v) { capMark(); c.look[L] = v; } } else if (has(TEXT, k)) { if (typeof v !== 'string') return; if (!d.typing || !capMark.key) capMark(); capMark.key = d.typing; c[k] = v.replace(/[\u0000-\u001f<>]/g, '').slice(0, TEXT[k]); } else if (has(SET, k) && has(SET[k], v)) { if (c[k] !== v) { capMark(); c[k] = v; } } else return; if (!d.typing) { if (L === 'pose') show('win'); if (k === 'key' || k === 'mod') show('special'); } capSaved(!d.typing); },
  'cap.slot'(d) { if (mode !== 'captain' || !d || !int(d.i, 0, 2)) return; if (!caps[d.i]) { caps[d.i] = copy(A.CAPTAIN); slot = d.i; randomCap(null); caps[d.i].name = 'Captain ' + (d.i + 1); } slot = d.i; capUndo = []; capSaved(); }, 'cap.random'(d) { if (mode !== 'captain') return; capMark(); randomCap(d && d.part); capSaved(); },
  'cap.undo'() { if (mode !== 'captain' || !capUndo.length) return; const [i, c] = JSON.parse(capUndo.pop()); slot = i; caps[i] = c; capSaved(); }, 'cap.wipe'(d) { if (mode !== 'captain') return; const i = d && int(d.i, 0, 2) ? d.i : slot; if (!caps[i]) return; ask({ text: `Erase ${caps[i].name.trim() || 'this captain'}?`, yes: 'Erase', no: 'Keep' }, () => { caps[i] = null; if (i === slot) { const j = caps.findIndex(Boolean); slot = j < 0 ? 0 : j; if (j < 0) caps[0] = copy(A.CAPTAIN); } capUndo = []; capSaved(); }); },
  'cap.turn'(d) { if (d && num(d.dx)) view.turn += d.dx * .011; }, 'cap.view'(d) { if (d && ['face', 'body', 'back'].includes(d.part)) { view.part = d.part; view.turn = 0; } }, 'cap.form'(d) { if (d && int(d.n, 1, 3)) { view.form = d.n; if (mode === 'captain') screen('captain', capData()); } }, 'cap.show'(d) { if (d) show(d.what); },
  'cap.done'() { if (mode !== 'captain') return; const c = caps[slot]; for (const k in TEXT) c[k] = words(c[k], TEXT[k], A.CAPTAIN[k]).trim(); capSaved(false); if (!ready) { ready = true; save('ready', 1); } if (first) { first = false; return begin(); } const s = readRun(); if (s && s.run && s.slot === slot) save('run', { save: SAVE, ...s, cap: { ...s.cap, name: c.name, say: c.say, move: c.move, look: copy(c.look) } }); title(); }, // the tournament under way keeps its skills, but wears the new clothes
  'draft.buy'(d) { if (mode !== 'draft' || !d || !int(d.i, 0, run.shop.length - 1)) return; const id = run.shop[d.i], was = id && topForm(id), empty = run.team.map(u => !u); mark(); const ok = id && A.buy(run, d.i); if (!ok) { undo.pop(); sound('deny'); note(!id ? 'Already signed.' : run.gold < A.byId[id].cost ? 'Not enough budget.' : 'No room. Sell or merge a fighter first.', 'bad'); return; }
    if (int(d.slot, 0, 5)) { const j = run.team.findIndex((u, i) => u && u.id === id && empty[i]); if (j >= 0 && j !== d.slot) A.place(run, 'team', j, 'team', d.slot); } if (int(d.bench, 0, run.bench.length - 1)) { const j = run.team.findIndex((u, i) => u && u.id === id && empty[i]); if (j >= 0 && !run.bench[d.bench]) A.place(run, 'team', j, 'bench', d.bench); } seen(id); change(true, topForm(id) > was && was ? 'merge' : 'buy'); },
  'draft.roll'() { if (mode !== 'draft') return; if (!A.roll(run)) return change(false); undo = []; change(true, 'roll'); }, 'draft.lock'(d) { if (mode !== 'draft') return; run.lock = d && 'on' in d ? !!d.on : !run.lock; change(true, 'tab'); }, 'draft.sell'(d) { if (mode !== 'draft' || !d || !atOk(d.at)) return; sel = null; mark(); change(A.sell(run, d.at.where, d.at.i), 'sell', true); },
  'draft.move'(d) { if (mode !== 'draft' || !d || !atOk(d.from) || !atOk(d.to)) return; mark(); const full = d.from.where === 'bench' && d.to.where === 'team' && !run.team[d.to.i]; if (!change(A.place(run, d.from.where, d.from.i, d.to.where, d.to.i), 'swap', true) && full) note(`Your team can hold ${A.teamSize(run.round)} fighters now.`, 'bad'); },
  'draft.equip'(d) { if (mode !== 'draft' || !d || !int(d.gear, 0, run.bag.length - 1) || !atOk(d.to)) return; mark(); change(A.equip(run, d.gear, d.to.where, d.to.i), 'equip', true); }, 'draft.unequip'(d) { if (mode !== 'draft' || !d || !atOk(d.at)) return; mark(); change(A.unequip(run, d.at.where, d.at.i), 'equip', true); },
  'draft.undo'() { if (mode !== 'draft' || !undo.length) return; run = JSON.parse(undo.pop()); sel = null; change(true, 'back'); }, 'draft.hard'(d) { if (mode !== 'draft' || !A.canHard(run.round)) return; run.hard = d && 'on' in d ? !!d.on : !run.hard; undo = []; change(true, 'tab'); }, 'draft.scout'(d) { scout = !!(d && d.on); if (mode === 'draft') draft(); }, 'draft.sel'(d) { sel = d && obj(d.at) ? d.at : null; },
  'draft.arrange'() { if (mode !== 'draft') return; mark(); change(A.arrange(run), 'swap', true); }, 'draft.fight'() { if (mode === 'draft') versus(); },
  'path.take'(d) { if (mode !== 'path' || !d) return; const p = d.at || A.needPath(run)[0]; if (p && A.setPath(run, p.where, p.i, d.path ?? d.i)) { sound('levelup'); step(); } },
  'camp.take'(d) { if (mode !== 'camp' || !d || !run.camp) return; const id = d.id || run.camp[d.i], at = d.at || {}; if (!has(A.campById, id) || A.campById[id].pick && !atOk(at)) return change(false); const n = [...run.team, ...run.bench].filter(Boolean).length; if (!A.camp(run, id, at.where, at.i)) return change(false); undo = []; change(true, [...run.team, ...run.bench].filter(Boolean).length < n ? 'merge' : 'pick'); },
  'pick.take'(d) { if (mode !== 'pick' || !d) return; const kind = run.offer ? 'gear' : 'levelup', ok = run.offer ? A.take(run, d.id) : run.learn ? A.learn(run, d.id) : run.seconds ? A.learnSecond(run, d.id) : false; undo = []; change(ok, kind); }, 'pick.skip'() { if (mode !== 'pick') return; if (run.offer) run.offer = null; else if (run.learn) run.learn = null; else run.seconds = null; step(); },
  'versus.go'() { if (mode === 'versus') fight(); },
  'fight.cast'(d) { if (!f || !d) return; if (In.armed && (In.armed.from !== 'drag' || In.armed.n === d.n)) In.cancel(); In.cast(d.n, d.target ?? null, !!d.second); }, 'fight.arm'(d) { if (!f || !d) return; if (d.n === null || d.n === undefined) { if (!In.armed || In.armed.from !== 'drag') In.cancel(); return; } if (In.mode === 'touch' && opts.cast === 'quick') { call('UI', 'arm', null); In.cast(d.n, null, !!d.second); } else In.arm(d.n, !!d.second, 'icon'); }, 'fight.drag'(d) { if (f && d) In.drag(d.n, d.x, d.y, d.phase, !!d.second); }, 'fight.focus'(d) { focus(d ? d.n : null); },
  'fight.speed'(d) { sound('tick'); opts.speed = d && ONE.speed.includes(d.v) ? d.v : opts.speed === 2 ? 1 : 2; save('opts', opts); fightTop(); }, 'fight.auto'(d) { sound('tick'); opts.auto = d && 'on' in d ? !!d.on : !opts.auto; save('opts', opts); if (f) f.auto = opts.auto; if (opts.auto) { In.cancel(); teach(null); } fightTop(); }, 'fight.pause'(d) { pause(d && 'on' in d ? !!d.on : !paused); },
  'fight.quit'() { if (!f) return; ask({ text: 'Give up this match? It counts as a loss.', yes: 'Give up', no: 'Keep fighting' }, () => { sub = null; mode = 'fight'; forced = false; finish(); }); },
  'result.next'() { if (mode !== 'result') return; if (trial) { trial = false; run = null; ended = null; return title(); } f = null; call('FX', 'clear'); if (ended) { return go('end', { ...ended, cap: runCap, team: ended.run.team, book }); } step(); },
  'end.title'() { if (mode === 'end') leave(title); }, 'end.again'() { if (mode === 'end') leave(begin); },
  set(d) { if (!d || !goodOpt(d.k, d.v)) return; opts[d.k] = d.v; save('opts', opts); apply(d.k); if (mode === 'settings' && typeof BASE[d.k] !== 'number') redrawSettings(); }, bind(d) { if (!d || mode !== 'settings') return; In.capture(d.k, r => { if (r) { save('keys', In.binds); sound('ok'); if (r.swapped) note(`${r.name} is now ${r.label}. ${In.NAMES[r.swapped]} is ${In.label(In.binds[r.swapped])}.`); } if (mode === 'settings') redrawSettings(); }); redrawSettings(); }, 'bind.reset'() { In.setBinds(null); save('keys', null); redrawSettings(); },
  wipe() { ask({ text: 'Erase all captains, records and the tournament?', yes: 'Erase', no: 'Keep' }, () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEEP)) localStorage.removeItem(k); } catch (e) {} mem.clear(); save('caps', [null, null, null]); run = null; runCap = null; ended = null; f = null; readAll(); apply(); title(); }); },
};
function act(name, data) { call('Sound', 'init'); if (!has(ACT, name)) return void complain('unknown act ' + name, ''); try { ACT[name](obj(data) ? data : undefined); } catch (e) { complain('act ' + name, e); } }
function ask(o, yes) { const was = mode, p = call('UI', 'ask', o); if (p && p.then) p.then(ok => { if (ok && mode === was) yes(); }); else yes(); }
function leave(next) { save('run', null); saved = null; ended = null; run = null; runCap = null; next(); }
function show(what) { view.show = what === 'win' || what === 'special' ? what : null; view.t = 0; }
/* the settings and the rules lie on top of any screen, also on a paused fight */
const settingsData = () => ({ opts, binds: In.binds, names: In.NAMES, label: In.label, capturing: In.capturing, inRun: !!run, nosave }), redrawSettings = () => screen('settings', settingsData());
function over(name) { if (mode === 'fight' && !paused) pause(true, true); if (!IN(['settings', 'how'])) sub = { mode, data: window.UI && window.UI.data }; sub.stack = mode === 'settings' && name === 'how' ? 'settings' : null; go(name, name === 'settings' ? settingsData() : {}); }
function back() {
  In.capture(null); if (mode === 'book') return title(); if (mode === 'captain') return first ? title() : ACT['cap.done'](); if (!IN(['settings', 'how'])) return; if (sub && sub.stack) { sub.stack = null; return go('settings', settingsData()); } const m = sub && sub.mode; sub = null;
  if (m === 'fight' && f) { mode = 'fight'; In.play('paused', f); return fightTop(); } if (m === 'result' && last) return go('result', last); if (m === 'end' && ended) return go('end', { ...ended, cap: runCap || saved && saved.cap, team: ended.run.team, book }); if (m === 'versus') return versus(); if (m === 'captain') { go('captain', capData()); return; } if (run && !IN(['title'])) return step(); title();
}
function escape() { if (call('UI', 'back')) return; if (mode === 'fight') return void pause(!paused); if (IN(['settings', 'how', 'book', 'captain'])) { return ACT.back(); } if (IN(['draft', 'path', 'camp', 'pick', 'result'])) return over('settings'); if (mode === 'versus') return fight(); }
function apply(k) {
  if (!k) for (const v of ['music', 'sfx', 'crowd']) call('Sound', 'volume', v, opts[v]); else if (['music', 'sfx', 'crowd'].includes(k)) call('Sound', 'volume', k, opts[k]);
  if (!k || k === 'quality') { call('Stage', 'quality', opts.quality); if (opts.quality !== 'auto' || !window.Stage) call('FX', 'level', opts.quality === 'auto' ? 2 : opts.quality); } // on auto the stage measures the speed and sets the effects itself
  if (!k || k === 'size') { call('UI', 'fit', opts.size); if (k) call('Stage', 'size'); } if (!k || k === 'flash') call('FX', 'calm', !opts.flash || calm.matches); if (window.Stage) Stage.shakeOn = opts.shake && !calm.matches; if (!k || k === 'cast') In.opts.cast = opts.cast; if (k === 'hints' && !opts.hints) teach(null);
}

/* ================= the match ================= */
const seen = (...ids) => { let n = 0; for (const id of ids) if (fighter(id) && !book.seen.fighters.includes(id)) { book.seen.fighters.push(id); n = 1; } if (n) save('book', book); };
function versus() { if (mode === 'draft' && !trial && !bot && run.round === 1 && drafted > 0 && drafted < 3) { drafted = 3; save('drafted', 3); } foe = A.foe(run); sel = null; scout = false; const r = book.seen.rivals[foe.leader]; keep(); go('versus', { mine: run.team, theirs: foe.team, foe, round: run.round, rounds: A.WINS, hard: !!run.hard, met: foe.again ? { won: foe.again === 'won' } : r && { won: r.won > 0 } }); gather(); }
const keyNames = () => [0, 1, 2, 3, 4].map(i => In.label(In.binds['c' + i]));
const fightData = () => ({ fight: f, foe, round: run.round, lives: run.lives, speed: opts.speed, auto: !!(f && f.auto), paused, keys: keyNames(), key2: In.label(In.binds.second) });
function fightTop() { if (mode !== 'fight') return; screen('fight', fightData()); call('Stage', 'keys', In.mode === 'mouse' ? keyNames() : null); if (paused) return; const a = document.activeElement; if (a && a !== document.body && a.closest('.ctl,.scr')) a.blur(); }
function fight(o) {
  undo = []; ended = null; last = null; foe = o && o.foe || A.foe(run); f = o && o.f || A.begin(run, opts.auto); f.foe = foe; f.auto = opts.auto || bot; acc = tail = 0; begun = false; forced = null; paused = false; slowT = 0; took = f.units.map(() => 0); stats0 = null; lesson = !taught && !bot && !trial ? { did: {}, now: null, rest: 1.2, winds: 0 } : null; seen(...foe.team.filter(Boolean).map(u => u.id));
  call('FX', 'clear'); call('Stage', 'enter', f, foe.arena && foe.arena.id || foe.arena); mode = 'fight'; clock = 0; In.play('play', f); fightTop(); call('UI', 'hud', f, 0); clear(); call('Stage', 'bars', true); music(true); if (f.auto) call('UI', 'arm', null);
}
/* the stage keeps the fighters clear of the score on top and the portraits below */
function clear() { const q = s => { const e = document.querySelector('#ui ' + s), r = e && e.getBoundingClientRect(); return r && r.width > 4 ? r : null; }, a = q('.bug'), b = q('.five'), w = q('.alerts'), h = innerHeight, tall = h > innerWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, top = Math.max(a ? a.bottom : 0, tall && w ? Math.max(w.bottom, w.top + 3.5 * rem) : 0); const low = !tall && h < 520; /* a phone on its side: the bars and the red marks over the heads need their own room under the score */ call('Stage', 'safe', { t: top ? clamp(top + (low ? 54 : 6), 0, h * (low ? .32 : .25)) : h * .08, b: b ? clamp(h - b.top + 4, 0, h * .36) : h * .18 }); }
function pause(on, quiet) { if (mode !== 'fight' || !f || paused === on || tail > 0 && on) return; paused = on; sound(on ? 'open' : 'close'); In.play(on ? 'paused' : 'play', f); call('Sound', 'pause', on); teachText !== null && on && teach(null); if (!quiet) fightTop(); lastT = performance.now(); }
function focus(n) { if (!f || mode !== 'fight' || paused || f.over()) return; if (n === null || n === undefined || f.units[n] && f.units[n].side && f.units[n].hp > 0) { if ((n ?? null) === f.focused) return; const ev = f.focus(n ?? null); sound('tick'); emit(ev); } }
/* Events go to the stage in lists. The stage says when each one is seen (Stage.onEvent), and then the interface and the sound hear it too. */
function emit(ev) { if (!ev || !ev.length) return; for (const e of ev) count(e); if (window.Stage && typeof Stage.play === 'function') call('Stage', 'play', ev); if (!staged) for (const e of ev) shown(e); }
let staged = false;
function shown(e) { if (!f) return; call('UI', 'event', e, f); call('Sound', 'event', e, f); if (!window.Stage || typeof Stage.play !== 'function') call('FX', 'event', e, f, window.Stage); }
function count(e) {
  const [, k, a, b, c] = e; if (k === 'hit') { if (took[b] !== undefined) took[b] += c; } if (k === 'combo') { const key = e[5]; if (has(A.COMBOS, key) && f.units[a] && !f.units[a].side && !book.seen.combos.includes(key)) { book.seen.combos.push(key); save('book', book); } if (!tot.combos.includes(key) && has(A.COMBOS, key)) tot.combos.push(key); }
  if (lesson) { if (k === 'move' && !f.units[a].side) lesson.did.special = true; if (k === 'focus' && a >= 0) lesson.did.focus = true; if (k === 'counter' && !f.units[a].side || k === 'brace') lesson.did.counter = true; if (k === 'wind') lesson.winds++; }
}
function teach(t) { if (t === teachText) return; teachText = t; call('UI', 'teach', t); }
/* Three prompts in the very first match: use a special, choose a target for everybody, stop an enemy special. Never again after that. */
function lessons(dt) {
  slowT = 0; const aims = u => In.needsTarget(u.move || u.f.move), ally = u => (u.move || u.f.move).who === 'ally'; if (!lesson) { In.rescue = null; return; } if (!opts.hints || f.auto) return teach(null); const D = lesson.did, mine = f.units.filter(u => !u.side && u.hp > 0), t = In.mode === 'touch'; lesson.rest -= dt;
  if (D.special && D.focus && D.counter) { lesson = null; taught = true; save('taught', 1); return teach(null); }
  const d = f.danger && f.danger(), who = d && !D.counter && mine.find(u => f.canCounter(u.n) || f.canBrace(u.n)), key = u => In.label(In.binds['c' + f.units.filter(q => !q.side).indexOf(u)]);
  In.rescue = null; if (who && !(lesson.slow > 6)) { slowT = 1; lesson.slow = (lesson.slow || 0) + dt; const brace = !f.canCounter(who.n); if (!brace) In.rescue = d.n; return teach(t ? `${d.f.name} is charging a special. Tap ${who.f.name} to ${brace ? 'halve' : 'stop'} it.` : brace ? `${d.f.name} is charging a special. Press ${key(who)} to halve it.` : aims(who) ? opts.cast === 'confirm' ? `${d.f.name} is charging a special. Press ${key(who)}, then click ${d.f.name}.` : `A special is coming. Point at ${d.f.name} and press ${key(who)} to stop it.` : `${d.f.name} is charging a special. Press ${key(who)} to stop it.`); }
  if (lesson.rest > 0) return; if (!D.special) { const u = mine.find(q => f.ready(q.n)); if (u) return teach(t ? `${u.f.name} is ready. Tap the glowing portrait.` : !aims(u) ? `${u.f.name} is ready. Press ${key(u)}.` : ally(u) ? `${u.f.name} is ready. Point at a teammate and press ${key(u)}.` : opts.cast === 'confirm' ? `${u.f.name} is ready. Press ${key(u)}, then click an enemy.` : `${u.f.name} is ready. Point at an enemy and press ${key(u)}.`); return teach(null); }
  if (!D.focus) { if (!lesson.gap) { lesson.gap = 1; lesson.rest = 1.5; return teach(null); } return teach(t ? 'Tap an enemy. Your whole team will attack it.' : 'Right-click an enemy. Your whole team will attack it.'); } teach(null);
}
function finish() { // the match counts from this moment, whatever happens to the page
  if (mode !== 'fight' || !f) return; const win = forced === null ? f.win() : forced, round = run.round, was = { gold: run.gold, lives: run.lives, hard: run.hard, prize: run.hard && win ? A.PRIZES[A.prize(run)][0] : null }, mine = f.units.filter(u => !u.side);
  const team = run.team.map(u => u && { ...u }); teach(null); call('Stage', 'bars', false); if (lesson) { lesson = null; taught = true; save('taught', 1); } In.play('off'); call('Sound', 'pause', false); const R = book.seen.rivals[foe.leader] ||= { won: 0, lost: 0 }; if (!trial) { if (win) R.won++; else R.lost++; } A.next(run, win); tot.time += f.time; tot.best = Math.max(tot.best, f.best || 1); tot.counters += f.counters || 0; const done = run.round > A.WINS || run.lives <= 0; book.chain = Math.max(book.chain, f.best || 0);
  last = { won: win, run, foe, round, lives: run.lives, gold: Math.max(0, run.gold - was.gold), prize: was.prize, hard: was.hard, time: f.time, best: f.best || 1, combos: [...new Set(f.combos)], counters: f.counters || 0, stats: mine.map(u => ({ id: u.id, form: u.form, dmg: Math.round(u.dmg), took: Math.round(took[u.n] || 0), saved: Math.round(u.healed || 0) })) }; log.push({ round, leader: foe.leader, arena: foe.arena.id, win, time: +f.time.toFixed(1), best: f.best, combos: f.combos.length, counters: f.counters }); paused = false; undo = []; sel = null;
  if (done && !trial) { let rankUp = null; book.runs++; book.best = Math.max(book.best, win ? A.WINS : round - 1); if (win) { book.wins++; if (run.rank === book.rank && book.rank < A.RANKS.length - 1) { rankUp = ++book.rank; rank = rankUp; save('rank', rank); } } ended = { won: win, run: { round: run.round, rank: run.rank, team, log: run.log }, rankUp, ...tot }; save('run', { save: SAVE, cap: runCap, over: ended }); } else keep();
  save('book', book); go('result', last);
}

/* ================= music follows the screens ================= */
function music(force) {
  let n = mode, d = null; if (IN(['settings', 'how']) && sub) n = sub.mode; if (n === 'pick') n = 'camp'; if (n === 'book' || n === 'boot') n = 'title'; if (n === 'end') n = ended && ended.won ? 'champion' : 'lose'; if (n === 'result') n = last && last.won ? 'win' : 'lose';
  if (n === 'fight' && f) { let a = 0, b = 0; for (const u of f.units) if (!u.side) { a += Math.max(0, u.hp); b += u.max; } d = { arena: foe.arena.id, danger: +(1 - a / b).toFixed(2), rival: foe.leader === 'kuro', boss: run.round === A.WINS, fight: f }; n = run.round === A.WINS ? 'boss' : 'fight'; } else if (n === 'versus' && foe) d = { arena: foe.arena.id, rival: foe.leader === 'kuro', boss: run.round === A.WINS };
  const key = n + (d ? d.danger : ''); if (!force && key === tune) return; tune = key; call('Sound', 'scene', n, d || {});
}

/* ================= the loop ================= */
const sceneData = { captain: {}, draft: {}, versus: {}, camp: {}, title: {}, end: {} };
function menu(dt) { // the small scene behind every screen that is not a fight
  const at = IN(['settings', 'how']) && sub ? sub.mode : mode; let k = 'title', d = sceneData.title;
  if (at === 'title' || at === 'book' || at === 'boot') { d.cap = capNow(); d.look = d.cap.look; d.el = d.cap.el; } else if (at === 'captain') { k = at; d = sceneData.captain; const c = caps[slot]; view.t += dt; if (view.show && view.t > 2.6) view.show = null; d.look = c.look; d.el = c.el; d.cap = c; d.turn = view.turn; d.form = view.form; d.view = view.part; d.show = view.show; d.t = view.t; d.key = c.key; }
  else if (run && ['draft', 'path', 'pick', 'camp'].includes(at)) { k = at === 'draft' ? 'draft' : at === 'path' ? 'captain' : 'camp'; d = sceneData[k]; if (k === 'draft') { d.team = run.team; d.slot = sel && sel.where === 'team' ? sel.i : null; d.foe = scout && foe ? foe.team : null; d.arena = foe && foe.arena && foe.arena.id; } else if (k === 'camp') { d.team = run.team; d.kind = at; } else { const p = A.needPath(run)[0], u = p && A.byId[p.u.id]; if (u) { d.look = u.look; d.el = u.el; d.id = u.id; d.form = p.u.form; } d.turn = 0; d.view = 'body'; d.show = null; } }
  else if (at === 'versus' && foe) { k = 'versus'; d = sceneData.versus; d.mine = run.team; d.theirs = foe.team; d.leader = foe.leader; d.foe = foe; d.arena = foe.arena.id; } else if (at === 'end') { k = 'end'; d = sceneData.end; d.won = !!(ended && ended.won); d.team = ended ? ended.run.team : []; }
  if (window.Stage && Stage.show) try { Stage.show(k, d, dt); } catch (e) { complain('Stage.show', e); }
}
/* The pictures the fight will ask for are painted while the versus screen is up, one every few frames, so none is painted in the middle of the action: portrait or warning card, and the large one for the cut-in. */
let prints = [], printT = 0;
function gather() { prints = []; const add = (t, size) => { for (const u of t) { const q = u && A.byId[u.id]; if (q) prints.push([q.look, q.el, size, 'fierce', u.form], [q.look, q.el, 512, 'fierce', u.form]); } }; add(run.team, 200); add(foe.team, 128); printT = .5; }
function paint(dt) { if (!prints.length || (printT -= dt) > 0) return; printT = mode === 'fight' ? .02 : .09; const a = prints.shift(); if (window.Cast && Cast.portrait) try { Cast.portrait(...a); } catch (e) { complain('Cast.portrait', e); } }
const busy = () => !(turbo > 4) && !!call('Stage', 'busy');
function play(real) {
  In.read(); const k = (turbo || opts.speed) * (opts.slowAim && In.armed && !f.auto ? .35 : 1) * (slowT ? .3 : 1); let dt = real * k; clock += 0;
  if (!begun) { paint(real); if (clock > (bot ? .2 : prints.length ? 1.8 : .9) && !busy() || clock > 6) begun = true; } else if (!f.over()) {
    orders(); if (!busy()) { acc += Math.min(dt, turbo > 4 ? 2 : .25); while (acc >= STEP - 1e-9 && !f.over()) { acc -= STEP; emit(f.step()); In.age(STEP); if (busy()) { acc = 0; break; } orders(); if (busy()) { acc = 0; break; } } } }
  lessons(real); draw(real, k); call('UI', 'hud', f, real); if ((tuneT -= real) < 0) { tuneT = .5; music(); }
  if (f.over() && !busy()) { if (!tail) { In.cancel(); teach(null); } tail += real * Math.max(1, turbo); if (tail > 1.5) finish(); }
}
function orders() { for (let i = 0; i < 8 && !f.over() && !busy(); i++) { const o = In.take(f); if (!o) return; emit(f.cast(o.n, o.target, o.second)); } }
function draw(dt, k = 1) { if (!lost && window.Stage && Stage.draw) try { Stage.draw(dt, k); } catch (e) { complain('Stage.draw', e); } }
function frame(t) {
  requestAnimationFrame(frame); let real = (t - lastT) / 1000; lastT = t; if (document.hidden || !(real > 0)) return; fps += (1 / Math.max(real, .001) - fps) * .06; real = Math.min(real, .1); clock += real; frames++;
  try { if (mode === 'fight' && f) { if (forced !== null) return finish(); if (!paused) play(real); else { draw(0); call('UI', 'hud', f, 0); } } else if (f && (mode === 'result' || IN(['settings', 'how']) && sub && (sub.mode === 'fight' || sub.mode === 'result'))) draw(mode === 'result' ? real : 0); else if (!lost) menu(real); if (mode === 'draft' && drafted === 2 && teachText !== null && clock - hintT > 9) { drafted = 3; save('drafted', 3); teach(null); } if (mode === 'versus') paint(real); if (mode === 'versus' && clock > (bot ? .3 : 6)) fight(); } catch (e) { complain('loop', e); }
  if (touring) tour(real);
}
/* ---- devices, the window, and a graphics card that went away ---- */
In.on = (what, v) => {
  if (what === 'any') { call('Sound', 'init'); if (mode === 'versus' && v && clock > .35 && !/^(Tab|Shift|Escape)/.test(v)) fight(); } else if (what === 'focus') focus(v); else if (what === 'deny') { sound('deny'); } else if (what === 'pause') { if (mode === 'fight') { pause(!paused); } } else if (what === 'speed') { ACT['fight.speed'](); } else if (what === 'auto') { ACT['fight.auto'](); }
  else if (what === 'arm') { call('UI', 'arm', v ? v.n : null, v ? v.second : false); } else if (what === 'back') escape(); else if (what === 'mode') { if (mode === 'fight') { call('UI', 'fit'); call('Stage', 'keys', v === 'mouse' ? keyNames() : null); } }
};
const hold = () => { if (mode === 'fight' && !paused && !bot && !touring) pause(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) hold(); call('Sound', 'pause', document.hidden || mode === 'fight' && paused); lastT = performance.now(); }); addEventListener('blur', hold); addEventListener('resize', () => { call('Stage', 'size'); if (mode === 'fight') clear(); }); addEventListener('orientationchange', () => setTimeout(() => { call('Stage', 'size'); if (mode === 'fight') clear(); }, 250)); addEventListener('pagehide', keepNow); calm.addEventListener?.('change', () => apply('flash'));
function keepNow() { if (run && CHOICE.includes(mode) && !(mode === 'result' && ended)) keep(); }

/* ================= for testers: window.__arc ================= */
let touring = false, tourT = 0;
function tour(real) { // plays the menus too
  tourT += real; if (tourT < .06) return; tourT = 0; const p = n => Math.floor(Math.random() * n), l = w => run[w].map((u, i) => u && { where: w, i }).filter(Boolean);
  if (mode === 'pick') act('pick.take', { id: any(run.offer || run.learn || run.seconds) }); else if (mode === 'path') { const q = A.needPath(run)[0]; act('path.take', { at: { where: q.where, i: q.i }, path: p(2) }); } else if (mode === 'camp') { const ids = run.camp.filter(id => A.canCamp(run, id) && (!A.campById[id].pick || spots(id).length)), id = any(ids); act('camp.take', { id, at: A.campById[id].pick ? any(spots(id)) : undefined }); }
  else if (mode === 'draft') { while (run.bag.length && mode === 'draft') { const t = l('team').find(q => !run.team[q.i].gear); if (!t) break; act('draft.equip', { gear: 0, to: t }); } const i = run.shop.findIndex(id => id && run.gold >= A.byId[id].cost && (A.owned(run, id) || run.team.filter(Boolean).length < A.teamSize(run.round) || run.bench.includes(null))); if (i >= 0) return act('draft.buy', { i }); const b = l('bench')[0]; if (b && run.team.filter(Boolean).length < A.teamSize(run.round)) return act('draft.move', { from: b, to: { where: 'team', i: run.team.indexOf(null) } }); act('draft.arrange'); act('draft.fight'); }
  else if (mode === 'versus') act('versus.go'); else if (mode === 'result') act('result.next'); else if (mode === 'end') touring = false;
}
function trialRun(o = {}) { trial = true; runCap = readCap(o.cap) || capNow(); runCap = copy(runCap); A.setCaptain(runCap); run = A.newRun(o.seed ?? 7, o.rank || 0); run.round = clamp(o.round || 1, 1, A.WINS); tot = TOT(); undo = []; sub = null; const c = run.team.find(Boolean); c.form = A.capForm(run.round); let ids = o.team || ['magnus', 'volta', 'selene', 'raiga']; const n = o.team ? 5 : A.teamSize(run.round) - 1, units = [c]; for (const q of ids) { const u = typeof q === 'string' ? { id: q } : q; if (u.id === 'cap') Object.assign(c, u); else if (fighter(u.id) && units.length <= n && units.length < 5) units.push({ form: 1, gear: null, path: null, ...u }); } for (const u of units) if (u.form > 1 && u.path == null && u.id !== 'cap') u.path = 0;
  run.team = Array(6).fill(null); for (const u of units) if (int(u.slot, 0, 5) && !run.team[u.slot] && o.keep) run.team[u.slot] = u; if (!o.keep) run.team = A.formation(units); else for (const u of units) if (!run.team.includes(u)) run.team[run.team.indexOf(null)] = u; run.team.forEach((u, i) => { if (u) u.slot = i; }); return run; }
const SCREENS = ['title', 'captain', 'draft', 'path', 'camp', 'pick', 'versus', 'fight', 'result', 'end', 'book', 'settings', 'how'];
const api = window.__arc = {
  start(o = {}) { trialRun(o); if (o.hard) run.hard = true; foe = A.foe(run); if (o.auto !== undefined) bot = !!o.auto; if (o.arena && has(A.arenaById, o.arena)) foe.arena = A.arenaById[o.arena]; fight({ foe, f: new A.Fight(run.team, foe.team, foe.power, foe.arena.id, { auto: bot, tech: o.tech || run.tech, mods: run.mods, perk: run.perk, rule: foe.rule, rank: run.rank, foeEnergy: foe.energy }) }); return f; },
  goto(name, o = {}) { // any screen, with made-up data where there is none
    if (!SCREENS.includes(name)) return false; if (name === 'title') { trial = false; ended = null; run = null; title(); return true; } if (name === 'captain') { title(); captain(!!o.first); return true; } if (name === 'book') { title(); act('book'); return true; } if (name === 'settings' || name === 'how') { over(name); return true; } if (name === 'fight') { api.start(o); return true; }
    trialRun({ round: 4, ...o }); run.gold = o.gold ?? 12; run.bag = o.bag || ['belt', 'el-fire']; if (name === 'draft') { draft(); return true; } if (name === 'versus') { versus(); return true; } if (name === 'path') { const i = run.team.findIndex(u => u && u.id !== 'cap'); run.team[i].form = 2; run.team[i].path = null; go('path', { at: { where: 'team', i }, u: run.team[i], run }); return true; }
    if (name === 'pick' || name === 'camp') { const r = run.round; run.round = 4; A.next(run, true); run.round = Math.max(r, 2); if (name === 'camp') run.offer = run.learn = run.seconds = null; else if (o.kind === 'tech') { run.offer = null; } else if (o.kind === 'second') run.offer = run.learn = null; if (o.camp) run.camp = o.camp; go(name, name === 'camp' ? { run } : { kind: o.kind || 'gear', run }); return true; }
    api.start({ round: 4, ...o, auto: true }); while (!f.over()) for (const e of f.step()) count(e); if (o.won !== undefined) forced = !!o.won; else forced = null; finish(); forced = null; if (name === 'end') { run.round = last.won ? 9 : run.round; ended = { won: last.won, run: { round: last.won ? 9 : run.round, rank: 0, team: run.team, log: run.log }, rankUp: last.won ? 1 : null, ...tot }; f = null; go('end', { ...ended, cap: runCap, team: run.team, book }); } bot = false; return true; },
  auto(on = true) { bot = !!on; if (f) f.auto = bot || opts.auto; if (mode === 'fight') fightTop(); return bot; }, speed(n = 1) { turbo = n === 1 ? 0 : clamp(+n || 1, .05, 60); return turbo || 1; }, win() { if (mode === 'fight') { forced = true; finish(); forced = null; } }, lose() { if (mode === 'fight') { forced = false; finish(); forced = null; } },
  tour(o = {}) { bot = true; touring = true; log = []; if (o.speed) api.speed(o.speed); if (!caps[slot]) { caps[slot] = copy(A.CAPTAIN); capSaved(false); } if (o.resume) return resume(); save('run', null); begin(o.seed); }, stop() { touring = bot = false; }, act, pause, readRun, get fight() { return f; }, get run() { return run; }, get log() { return log; }, get mode() { return mode; }, get paused() { return paused; }, get opts() { return opts; }, get book() { return book; }, get caps() { return caps; }, get slot() { return slot; }, get ended() { return ended; }, get last() { return last; }, get lesson() { return lesson; }, get teach() { return teachText; }, get touring() { return touring; }, get errors() { return errors; }, get fps() { return fps; }, get frames() { return frames; }, get begun() { return begun; }, get lost() { return lost; },
};
window.Game = { act, get mode() { return mode; }, get opts() { return opts; }, get paused() { return paused; } };

/* ================= start ================= */
function boot() {
  try { localStorage.setItem(KEEP + 'probe', '1'); localStorage.removeItem(KEEP + 'probe'); } catch (e) { nosave = true; }
  readAll(); const cv = document.getElementById('cv'), top = document.getElementById('over'); In.init(cv); const S = window.Stage; let lit = false; const x = window.FX, own = x && x.init; if (own) x.init = (...a) => { lit = true; x.init = own; return own.apply(x, a); };
  if (S) { hookStage(S); if (call('Stage', 'init', cv, top) === false) note('This game needs 3D graphics. Turn on hardware acceleration or try another browser.', 'bad'); if (!lit && S.scene) call('FX', 'init', window.THREE, S.scene, S.camera); }
  if (cv) { cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; hold(); note('The picture stopped. One moment.', 'bad'); }); cv.addEventListener('webglcontextrestored', () => { lost = false; call('Stage', 'size'); note('The picture is back.', 'good'); }); }
  const root = document.getElementById('ui'); if (root) call('UI', 'init', root, act); apply(); call('Stage', 'size'); title(); lastT = performance.now(); requestAnimationFrame(frame);
}
function hookStage(S) { if ('onEvent' in S) { S.onEvent = shown; staged = true; } if (S.bars) { const st = document.createElement('style'); st.textContent = '#ui .heads{display:none}'; document.head.appendChild(st); } } // the stage draws the bars over the heads: they never cover each other there
boot();
})();
