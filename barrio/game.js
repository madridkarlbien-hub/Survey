// The Monster Next Door 2: the flow of a run, saves, pacing, the lamp in your hand, first lessons, settings.
// Author: Karl Bien Madrid
/* HOW IT RUNS
   The rules live in logic.js. A press becomes Town.act, the run is saved at once, and the events that come back are played one by one:
   Q is the list of events still to show, `exec` shows one and says how long it takes. A page closed in the middle loses only the show, never a choice.
   While a heavy moment plays (a knock, a phase, a reveal) the door takes no answer, so one press never decides about two people. A light line of speech can always be talked over.
   Acts from ui.js: see its header. Testers: window.__town, see the end of this file. */
(function () {
'use strict';
const Town = window.Town, In = window.Input, KEEP = 'barrio:', SAVE = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), obj = v => v !== null && typeof v === 'object' && !Array.isArray(v), has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), copy = v => JSON.parse(JSON.stringify(v)), num = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
/* ---- colleagues: a missing or broken function must never stop the game ---- */
const told = new Set(), errors = [], complain = (name, e) => { if (told.has(name)) return; told.add(name); errors.push(name + ': ' + (e && e.message || e)); console.error('The Monster Next Door 2, ' + name, e); };
function call(who, fn, ...a) { const o = window[who], g = o && o[fn]; if (typeof g !== 'function') return undefined; try { return g.apply(o, a); } catch (e) { complain(who + '.' + fn, e); return undefined; } }
const sfx = k => call('Sound', 'ui', k), note = (t, k) => call('UI', 'note', t, k), person = id => Town.find(id) || {}, nick = id => { const n = call('UI', 'nick', id); return n || person(id).name || ''; };
const calmQ = matchMedia('(prefers-reduced-motion: reduce)');

/* ================= saves. Nothing read from storage is trusted ================= */
const mem = new Map(); let nosave = false, trial = false; // nosave: a page that may not store anything keeps the saves in memory until it is closed. trial: a run started by a tester touches no saves
const sumOf = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const raw = k => { if (mem.has(k)) return mem.get(k); try { return localStorage.getItem(KEEP + k); } catch (e) { return null; } };
const load = k => { try { return JSON.parse(raw(k)); } catch (e) { return null; } };
const write = (k, t) => { try { if (t === null) localStorage.removeItem(KEEP + k); else localStorage.setItem(KEEP + k, t); mem.delete(k); nosave = mem.size > 0; } catch (e) { mem.set(k, t); nosave = true; } };
const save = (k, v) => { if (!trial || k === 'opts') write(k, v === null || v === undefined ? null : JSON.stringify(v)); };
const BASE = { music: .7, sfx: .8, voice: .8, quality: 'auto', large: false, calm: false, hints: true, captions: true };
const goodOpt = (k, v) => has(BASE, k) && (k === 'quality' ? ['auto', 0, 1, 2].includes(v) : typeof BASE[k] === 'boolean' ? typeof v === 'boolean' : num(v, 0, 1));
const readOpts = o => { const r = { ...BASE }; if (obj(o)) for (const k in BASE) if (goodOpt(k, o[k])) r[k] = o[k]; return r; };
const ids = (l, ok) => Array.isArray(l) ? [...new Set(l.filter(x => typeof x === 'string' && ok(x)))] : [], known = id => !!Town.find(id);
function readBook(b) { // the progress that Town.unlock keeps between runs, field by field
  b = obj(b) ? b : {}; const n = k => int(b[k], 0, 1e7) ? b[k] : 0, daily = {}; if (obj(b.daily)) for (const k in b.daily) if (/^\d{4}-\d\d-\d\d$/.test(k) && num(b.daily[k], 0, 1e7)) daily[k] = b.daily[k];
  return { runs: n('runs'), wins: n('wins'), night: Math.min(7, n('night')), best: n('best'), levels: ids(b.levels, k => has(Town.LEVELS, k)), secrets: ids(b.secrets, known), creatures: ids(b.creatures, known), endings: ids(b.endings, k => has(Town.ENDINGS, k)), open: ids(b.open, known), daily };
}
const PEN = ['maybe', 'no', 'yes'], readPencil = o => { const r = {}; if (obj(o)) for (const k of Object.keys(o).slice(0, 600)) if (PEN.includes(o[k]) && k.length < 60 && known(k.split('|')[0])) r[k] = o[k]; return r; };
const line = t => typeof t === 'string' ? t.replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 200) : '', readTexts = o => { const r = {}; if (obj(o)) for (const k in o) if (known(k) && line(o[k])) r[k] = line(o[k]); return r; };
const PHASES = ['dusk', 'door', 'rooms', 'night', 'morning', 'end'];
function fitBeds(r) { // beds may have changed since the save. Whoever no longer fits gets a free bed, or waits for one when rooms are being given out
  const n = {}, open = ['rooms', 'night'].includes(r.phase) ? Town.view(r).rooms : Town.ROOMS /* a room can be shut for a night */, free = () => open.find(q => (n[q.id] || 0) < q.beds), l = Object.values(r.guests), over = []; for (const g of l) { if (g.room === null || g.room === undefined) continue; const q = open.find(q => q.id === g.room); if (!q || (n[g.room] || 0) >= q.beds) over.push(g); else n[g.room] = (n[g.room] || 0) + 1; }
  for (const g of over) { const q = r.phase === 'rooms' ? null : free(); g.room = q ? q.id : null; if (q) n[q.id] = (n[q.id] || 0) + 1; }
}
function runOk(r) { // the shape first, then tried out on a copy
  try {
    if (!obj(r) || !has(Town.LEVELS, r.level) || !PHASES.includes(r.phase) || !int(r.night, 1, 7)) return false; const fresh = Town.newRun({ seed: 1, level: r.level }); if (r.v !== fresh.v) return false;
    for (const k in fresh) { const a = fresh[k], b = r[k]; if (a === null) { if (b === undefined) return false; } else if (Array.isArray(a) ? !Array.isArray(b) : typeof a !== typeof b || typeof a === 'object' && !obj(b)) { if (b !== null || typeof a !== 'object') return false; } }
    if (!Object.keys(r.guests).every(known) || !Object.values(r.guests).every(obj)) return false; fitBeds(r); const t = copy(r), v = Town.view(t); if (v.phase === 'door' && !v.visitor || v.phase === 'night' && !v.scene && !v.siege || v.phase === 'end' && !has(Town.ENDINGS, t.ending)) return false; JSON.stringify(Town.score(t)); Town.lesson(t); Town.solve(t); if (v.siege) for (const w of v.siege.options) if (!known(w)) return false; return true;
  } catch (e) { return false; }
}
function readRun(k = 'run') { // the text carries its own sum, so a half written or damaged save is seen at once. The one before it is still there
  const t = raw(k); if (typeof t !== 'string') return null; const i = t.indexOf('|'), body = t.slice(i + 1); if (i < 1 || sumOf(body) !== t.slice(0, i)) return null; let s; try { s = JSON.parse(body); } catch (e) { return null; }
  if (!obj(s) || s.save !== SAVE || !runOk(s.run)) return null; return { id: String(s.id || ''), run: s.run, pencil: readPencil(s.pencil), texts: readTexts(s.texts), room: Town.ROOMS.some(r => r.id === s.room) ? s.room : null, fresh: ids(s.fresh, known), done: s.done === true, shown: s.shown === true, shocks: int(s.shocks, 0, 3) ? s.shocks : 0 };
}
const anyRun = () => readRun('run') || readRun('run.old');
let kept = ''; function keep() { if (!run || trial) return; const body = JSON.stringify({ save: SAVE, id: runId, run, pencil, texts, room, fresh, done, shown, shocks }); if (body === kept) return; const old = raw('run'); if (old && old !== kept) write('run.old', old); kept = body; write('run', sumOf(body) + '|' + body); }
function drop() { if (!trial) { write('run', null); write('run.old', null); } kept = ''; }

/* ================= state ================= */
let opts = { ...BASE }, book = readBook(null), taught = 0; // kept between visits
let shocks = 0 /* which hard ones were spent */, run = null, runId = '', pencil = {}, texts = {}, room = null /* the room looked at in the morning */, fresh = [], done = false /* the end was counted */, shown = false /* the first knock of this night was heard */;
let mode = 'boot', V = null /* the view on show: it waits until the event that changes it is shown */, vis = null /* who is seen at the door */, hold = null /* tool in hand */, lastHold = null, lowerAt = 0, sub = null /* what the settings lie over */, over = null, exhibit = null, peeked = null;
let lost = false, away = false, noGl = false, clock = 0, oilT = 0, saveT = 0, slowT = 0, lastT = 0, frames = 0, fps = 60, turbo = 1, bot = false, log = [];
const readAll = () => { opts = readOpts(load('opts')); book = readBook(load('book')); taught = load('taught'); if (!int(taught, 0, 31)) taught = 0; };
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const refresh = () => { if (run) V = Town.view(run); return V; };
const extras = () => ({ view: V, pencil, texts });
const DATA = { // what every screen is given
  title() { const s = anyRun(); return { canGo: !!s && !(s.run.phase === 'end'), night: s ? s.run.night : 0, best: book.best, nosave }; }, level() { const d = today(); let twist = null; try { twist = Town.newRun({ daily: d }).twist; } catch (e) { complain('daily', e); } return { have: book.open, last: has(Town.LEVELS, load('level')) ? load('level') : book.runs ? 'normal' : 'gentle', daily: { date: d, done: has(book.daily, d) ? book.daily[d] : false, twist } }; },
  door: () => ({ ...extras(), view: vis ? V : { ...V, visitor: null }, held: hold }), morning: () => ({ ...extras(), room }), end: () => ({ ...extras(), run, lesson: Town.lesson(run), score: Town.score(run), fresh }), unlocks: () => ({ have: book.open }), settings: () => ({ opts, inRun: !!run && mode !== 'title' && sub && !['title', 'level', 'unlocks'].includes(sub) }), how: () => ({}),
};
function draw() { call('UI', 'screen', mode, (DATA[mode] || extras)()); fitT = 0; if (window.UI && UI.open) call('UI', 'book', true, extras()); }
function go(m) { if (m !== 'door') stepBack(); if (m !== mode) { clock = 0; if (m !== 'door') teach(null); } mode = m; tune(); if (run) weather(); draw(); In.play(m === 'door' ? 'lamp' : ['dusk', 'rooms', 'morning', 'title', 'night', 'last', 'level', 'end'].includes(m) ? 'point' : 'off'); }
function tune() { const m = sub || mode; if (m === 'boot') return; call('Sound', 'scene', m === 'level' || m === 'unlocks' || m === 'how' ? 'title' : m, { view: V || undefined, night: V ? V.night : undefined, room: room || undefined, ending: run && run.ending || undefined, k: V && V.siege ? V.siege.i / Math.max(1, V.siege.n) : undefined }); }

/* ================= the show: events one by one ================= */
let Q = [], waitT = 0, waitSay = 0 /* the most seconds a line may take */, waitCard = false, waitBusy = 0, heavy = false, rush = false, stale = false, saidTonight = new Set(), pend = null;
const HEAVY = new Set(['phase', 'knock', 'reveal', 'enter', 'refused', 'accused', 'bundleout', 'leaves', 'wave', 'held', 'broke', 'sound', 'hurt', 'lost', 'astray', 'end', 'chose', 'there', 'night', 'blocked', 'leftbundle']);
const busy = () => heavy || Q.some(e => HEAVY.has(e[0])), token = () => run ? run.night + run.phase + run.qi + (run.siege ? run.siege.i : '') : '';
const wait = s => { if (!rush) waitT = Math.max(waitT, s); }, settle = (most = 5) => { if (!rush) waitBusy = most; };
const hush = s => call('Sound', 'hush', s);
function speak(who, text, kind, o = {}) {
  if (!text) return; if (rush) return; const face = vis && vis.person === who && mode === 'door' ? vis.face : kind === 'hurt' ? 'sick' : kind === 'plead' ? 'afraid' : kind === 'away' ? 'sad' : undefined;
  if (who) call('Sound', 'voice', who, text, { mood: face, wall: o.wall }); call('UI', 'say', who || null, text, { slow: o.slow, hold: o.hold }); waitSay = 3 + String(text).length * .1; if (parting && who === parting) waitSay = 1.3; // the words of someone on their way in or out stay up while they walk
}
function card(o) { if (rush || turbo > 4) return; waitCard = true; const c = waitCard = {}; const p = call('UI', 'card', o), end = () => { if (waitCard === c) waitCard = false; }; if (p && p.then) p.then(end, end); else waitCard = false; wait(.2); }
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'last'], Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* UI and the sound hear of everything. The stage draws what it knows. Returns the seconds the sound needs. */
function share(e) { if (rush && !['oil', 'dark', 'knock', 'enter', 'refused'].includes(e[0])) return 0; call('UI', 'event', e, V); const s = e[0] === 'say' ? 0 : call('Sound', 'event', e, V); call('Stage', 'event', e, run); return num(s, 0, 20) ? s : 0; }
const SHOW = {
  phase(e) { // the picture changes only here
    const [, p, n] = e; heavy = true; if (!rush) call('UI', 'say', null, null); hold = null; exhibit = null; over = null; refresh();
    if (p === 'door') { warm(Town.visitor(run)); vis = null; shown = false; saidTonight.clear(); share(e); go('door'); card({ head: `The ${ORD[n]} night`, text: n >= 7 ? 'They all know the way now.' : '', night: n }); wait(n === 1 ? 2.2 : 1.6); }
    else if (p === 'rooms') { vis = null; share(e); go('rooms'); wait(.6); } else if (p === 'night') { saidTonight.clear(); share(e); mode = 'night'; tune(); call('UI', 'screen', null); In.play('point'); wait(1.6); }
    else if (p === 'morning') { room = firstRoom(); share(e); mode = 'morning'; const c = V.cases.find(c => c.night === n && c.victims.length); call('UI', 'screen', null); card({ head: 'Morning', text: c ? 'Someone in this house did not sleep well.' : V.matter && !V.matter.done ? '' : 'Everyone is at the table.' }); go('morning'); wait(.8); }
    else if (p === 'dusk') { room = null; peeked = null; share(e); go('dusk'); wait(.7); } else if (p === 'end') { count(); wait(1); }
  },
  knock(e) { // the rain thins, nothing happens for a breath, and then
    parting = null; if (!rush) call('UI', 'say', null, null); refresh(); vis = Town.visitor(run); hold = null; shown = true; if (V.visitor) V.visitor = vis; const s = share(e); call('Stage', 'show', 'door', { visitor: vis, tool: null }); draw(); wait(Math.max(1.7, Math.min(s, 3.4))); settle(3); keep(); Q.push(['_warm']);
  },
  say(e) { const [, who, text, kind] = e; if (kind === 'morning' && saidTonight.has(text)) return; saidTonight.add(text); share(e); if (kind === 'word') { call('Sound', 'voice', who, text); return; } speak(who, text, kind, { wall: mode === 'night' }); },
  tell(e) { if (mode === 'dusk' && V.board && e[1] === V.board.text) return; share(e); speak(null, e[1], 'tell'); }, answer(e) { share(e); },
  react(e) { share(e); if (e[4]) { wait(.55); speak(null, e[4], 'react'); } const id = e[1]; lowerAt = id === 'mirror' ? 0 : 1.9; wait(1); },
  enter(e) { const s = share(e); vis2(null); wait(Math.max(1.2, Math.min(s, 1.4))); }, refused(e) { const s = share(e); vis2(null); wait(1.7); }, leftbundle(e) { share(e); wait(.8); },
  help(e) { share(e); refreshLight(); speak(null, `${nick(e[1])}: ${e[3]}`, 'help'); }, tie(e) { share(e); saidTonight.add(e[3]); speak(e[1], e[3], 'tie'); },
  accused(e) { const s = share(e); wait(Math.max(1.6, Math.min(s, 3))); settle(); if (!e[2]) Q.unshift(['_card', { head: 'You were wrong', text: `${nick(e[1])} walks out into the rain.` }]); }, bundleout(e) { share(e); wait(1); speak(null, e[2] ? `What ${nick(e[1])} carried was never a child.` : 'It was only what it looked like.', 'tell'); },
  leaves(e) { share(e); speak(null, e[2] === 'grief' ? `${nick(e[1])} will not stay in the house that did this.` : `${nick(e[1])} no longer trusts your lamp, and goes.`, 'tell'); },
  reveal(e) { // softer when asked: Stage and Sound know the setting
    call('UI', 'say', null, null); if (!rush) { call('UI', 'screen', null); exhibit = { kind: 'reveal', data: { person: e[1], creature: e[2] }, t: 4.7 / (turbo > 1 ? turbo : 1) }; stage(); } const s = share(e); wait(Math.max(4.7, Math.min(s, 6))); settle(14); Q.unshift(['_after', e[1], e[2]]);
  },
  _after(e) { exhibit = null; const c = Town.find(e[2]) || {}; speak(null, `It was the ${c.name || 'thing'}.`, 'tell', { slow: true }); if (mode === 'dusk') refresh(); if (['door', 'dusk', 'last'].includes(mode)) draw(); }, _card(e) { card(e[1]); }, _wait(e) { wait(e[1]); if (e[2]) hush(e[1]); }, _quiet(e) { const s = Math.max(e[2], e[1] - (performance.now() - pressed) / 1000 * turbo); wait(s * e[3]); if (e[3] < 1) hush(s); }, _screen(e) { go(e[1]); }, _run(e) { e[1](); }, _warm() { warmNext(); }, _build() { if (rush || mode !== 'door') return; const v = Town.visitor(run); if (v) { shown = true; call('Stage', 'show', 'door', { visitor: v, tool: null }); } },
  matter(e) { share(e); refresh(); draw(); sayUnlessShown(e[2]); }, settled(e) { share(e); sayUnlessShown(e[2]); }, tested(e) { share(e); refreshNow(); speak(null, `${nick(e[1])}. ${e[5]}`, 'react'); }, there(e) { const s = share(e); wait(Math.max(1.6, Math.min(s, 3))); sayUnlessShown(e[4]); },
  prep(e) { const s = share(e); draw(); speak(null, e[2], 'prep'); wait(Math.min(s, 1)); }, omen(e) { const s = share(e); draw(); wait(Math.min(s, 1.5)); },
  night(e) { const s = share(e); go('night'); wait(Math.min(s, 1.5)); heavy = false; }, chose(e) { const s = share(e); call('UI', 'screen', null); wait(Math.max(1.2, Math.min(s, 3))); }, sound(e) { const s = share(e); wait(mode === 'night' ? Math.max(1.8, Math.min(s, 3.6)) : .6); },
  blocked(e) { const s = share(e); wait(Math.max(1.2, Math.min(s, 2.6))); }, hurt(e) { const s = share(e); wait(Math.max(1.6, Math.min(s, 3))); }, you(e) { const s = share(e); refreshLight(); wait(Math.min(s, 1.4)); }, healed(e) { share(e); refreshLight(); }, trust(e) { share(e); refreshLight(); }, evidence() {},
  wave(e) { const s = share(e); refresh(); go('last'); wait(Math.max(1.2, Math.min(s, 2))); settle(3); }, held(e) { const s = share(e); call('UI', 'screen', null); wait(Math.max(1.8, Math.min(s, 3))); }, broke(e) { const s = share(e); call('UI', 'screen', null); wait(Math.max(2, Math.min(s, 3.4))); },
  end(e) { share(e); refresh(); call('UI', 'screen', null); mode = 'end'; call('Stage', 'show', 'end', endData()); tune(); In.play('point'); wait(5); Q.push(['_screen', 'end']); },
  found(e) { share(e); refresh(); draw(); wait(.3); }, // the note with what it says is on the page: nobody reads it out
};
SHOW.lost = SHOW.astray = SHOW.hurt;
/* ---- a closer look at whoever is at the door. Any new visitor, decision or reveal steps back ---- */
const canClose = () => mode === 'door' && !sub && !!vis && !exhibit && !waitCard && !busy() && typeof window.Stage?.close === 'function', isClose = () => !!call('Stage', 'isClose'), PARTS = ['face', 'hands', 'feet'], nearAt = () => { const k = call('Stage', 'isClose'); return PARTS.includes(k) ? k : k ? 'face' : null; },  stepBack = () => { wish = 0; if (isClose()) call('Stage', 'close', false); };
let wish = 0; const wishing = dt => { if (wish <= 0) return; const left = wish - dt; if (!canClose()) { wish = left; return; } act('close', { on: true, again: true }); if (!isClose()) wish = left; };
const sayUnlessShown = t => { const u = document.getElementById('ui'); if (t && !(u && u.textContent.replace(/\s+/g, ' ').includes(String(t).slice(0, 24)))) speak(null, t, 'tell'); };
/* close by, a lamp held low goes down to the hands and then the feet, held high back up. It must come back to the middle before the next step */
let lowT = 0, armed = false; function lower(dt) {
  if (!canClose() || !PARTS.includes(call('Stage', 'isClose')) || covered() || In.resting) { lowT = 0; return; } const s = call('UI', 'safe') || {}, top = num(s.t, 0, 1e4) ? s.t : 0, k = (In.lamp.ty - top) / Math.max(80, innerHeight - top - (num(s.b, 0, 1e4) ? s.b : 0)), d = k > .84 ? 1 : k < .1 ? -1 : 0; if (!d) { lowT = 0; if (k > .2 && k < .75) armed = true; return; }
  if (!armed || (lowT += dt) < .35) return; lowT = 0; const p = PARTS[PARTS.indexOf(nearAt()) + d]; if (p) act('close', { on: true, part: p });
}
In.rest = () => { if (!canClose() || covered() || !['face', null].includes(nearAt()) || document.querySelector('#ui .slip')) return null; const s = call('Stage', 'spots'), m = s && s.mouth; return m && num(m[0], 0, innerWidth) && num(m[1], 0, innerHeight) ? [m[0], m[1] - innerHeight * .02] : null; };
const vis2 = v => { vis = v; lowerAt = 0; hold = null; if (mode === 'door' && !rush) draw(); }, refreshLight = () => { if (!V || !run || sub || !(mode === 'dusk' || mode === 'door' && !busy())) return; refresh(); if (vis && V.visitor) vis = V.visitor; draw(); };
const endData = () => ({ ending: run.ending, good: Town.score(run).won, people: V.guests.map(g => g.id) });
const firstRoom = () => { const e = V.evidence.find(e => e.night === V.night && !e.found && e.room) || V.evidence.find(e => !e.found && e.room), c = V.cases[V.cases.length - 1], h = c && c.night === V.night && c.victims[0], m = V.matter, at = id => id && V.guests.find(g => g.id === id)?.room; return e ? e.room : at(h && h.id) || at(m && m.who) || (V.guests.find(g => g.room) || V.evidence.find(e => e.night === V.night && e.room) || {}).room || 'sala'; }; // never a room with nothing in it, if another has something
/* Two hard shocks in a run at most: the first disguise that falls, and one blow later on (a ward that breaks, or the last of your nerve). The rest swell softly. */
let softNow = null; const soften = b => { if (b === softNow) return; softNow = b; call('Stage', 'soft', b); call('Sound', 'soft', b); }, calmly = () => opts.calm || calmQ.matches;
function dose(e) { const k = e[0] === 'reveal' ? 1 : e[0] === 'broke' || e[0] === 'you' && e[1] <= 0 ? 2 : 0; if (!['reveal', 'broke', 'you', 'hurt', 'lost', 'astray'].includes(e[0])) { if (e[0][0] !== '_') soften(calmly()); return; } const hard = k && !(shocks & k) && !calmly() && !rush; if (hard) { shocks |= k; keep(); } soften(!hard); }
function exec(e) { dose(e); if (HEAVY.has(e[0])) stepBack(); log.push(e); if (log.length > 400) log.shift(); heavy = HEAVY.has(e[0]); const f = has(SHOW, e[0]) ? SHOW[e[0]] : null; try { if (f) f(e); else share(e); } catch (x) { complain('event ' + e[0], x); } }
const waiting = () => waitT > 0 || !!waitCard || waitSay > 0 || waitBusy > 0;
function advance(dt) { // once a frame
  const k = dt * turbo; if (waitT > 0) waitT -= k; if (waitSay > 0) { waitSay -= k; if (turbo > 4 || !call('UI', 'saying')) waitSay = 0; } if (waitBusy > 0) { waitBusy -= k; if (!call('Stage', 'busy')) waitBusy = 0; } if (turbo > 4) waitBusy = 0;
  let n = 0; while (!waiting() && Q.length && n++ < 40) exec(Q.shift()); if (!Q.length && !waiting()) { heavy = false; if (stale) { stale = false; if (!sub && !exhibit && run && (mode === run.phase || mode === 'last')) { refresh(); if (vis) vis = V.visitor; draw(); } } }
  if (!busy() && pend) { const p = pend; pend = null; if (p.token === token()) act(p.name, p.data); }
}
function flush() { // the player goes on: what is left of a light show happens at once
  if (Q.length || waiting()) { rush = true; let n = 0; while (Q.length && n++ < 200) exec(Q.shift()); rush = false; waitT = waitSay = waitBusy = 0; waitCard = false; heavy = false; } if (call('UI', 'saying')) call('UI', 'say', null, null); call('Sound', 'voice', null);
}
function clearShow() { stepBack(); parting = null; Q = []; waitT = waitSay = waitBusy = 0; waitCard = heavy = stale = false; pend = null; exhibit = null; lowerAt = 0; call('UI', 'say', null, null); call('Sound', 'voice', null); }

/* Building a person takes a moment. It happens in the silence, behind the shut door, so the knock itself never stumbles. */
const warm = v => { if (v && turbo <= 4) call('People', 'warm', v.person, { signs: v.signs || [], prop: v.prop, bundle: v.bundle }); };
const warmNext = () => { if (!run || run.phase !== 'door') return; try { const c = copy(run); c.qi++; warm(Town.visitor(c)); } catch (e) { complain('warm', e); } }; // carved a few milliseconds at a time while the one before is at the door
let parting = null /* who is on their way in or out */, pressed = 0; /* the silence before a knock ends so many seconds after the press, however long the rest took */
const quietly = (s, least) => [['_quiet', s, least, .6], ['_build'], ['_quiet', s, least * .4, 1]];
const silence = s => [['_wait', s * .6, true], ['_build'], ['_wait', s * .4]];
/* ================= a choice ================= */
const LATE = new Set(['admit', 'refuse', 'bundle', 'door', 'sleep', 'choose', 'ward', 'rest', 'accuse']); // the screen waits for the show
function order(name, data) { // a Town.act. Returns true when it was accepted
  if (!run) return false; if (busy()) { if (['ask', 'tool', 'mark'].includes(name) && vis && vis.index === run.qi) pend = { name, data, token: token() }; else if (mode !== 'door') call('UI', 'hurry'); return false; } if (!Town.can(run, name, data)) { const e = Town.act(copy(run), name, data)[0] || []; if (e[0] === 'no') { share(e); } return false; }
  flush(); if (run.phase === 'door' && oilT > 0) spill(); const who = vis && vis.person; pressed = performance.now(); parting = null; let ev; try { ev = Town.act(run, name, data); } catch (x) { complain('Town.act ' + name, x); return false; } keep(); if (bot) log.push(['>', name, data]);
  if (name === 'admit' || name === 'refuse' || name === 'bundle') { hold = null; stepBack(); const i = ev.findIndex(e => e[0] === 'knock'); if (i >= 0) ev.splice(i, 0, ...quietly(2.5 + Math.abs((run.seed ^ run.night * 31 ^ run.qi * 17) % 7) * .1, .8)); parting = who; answered(); }
  if (name === 'door') { const i = ev.findIndex(e => e[0] === 'knock'); if (i >= 0) ev.splice(i, 0, ...quietly(run.night === 1 ? 3.5 : 2.6, .8)); }
  if (!LATE.has(name)) { refresh(); if (vis && V.visitor) vis = V.visitor; } if (name !== 'mark') Q.push(...ev); else sfx('pen'); if (!LATE.has(name) && name !== 'find') draw(); if (LATE.has(name)) heavy = stale = true; if (name === 'accuse') { const e = ev.find(e => e[0] === 'reveal'); if (e) warm({ person: e[1] }); } advance(0); return true;
}
/* ---- the lamp burns only while there is someone to look at, and nothing covers them ---- */
const burning = () => mode === 'door' && !!vis && !busy() && !away && !lost && !covered() && run && run.phase === 'door' && run.oil > 0 && !call('UI', 'saying');
const covered = () => !!(window.UI && UI.open) || !!asking || !!sub;
function spill() { const s = oilT; oilT = 0; if (!run || run.phase !== 'door' || s <= 0) return; const dark0 = run.oil <= 0; for (const e of Town.act(run, 'burn', { s: Math.round(s * 100) / 100 })) { if (e[0] === 'dark' && dark0) continue; share(e); if (e[0] === 'dark') { refresh(); vis = V.visitor; draw(); keep(); } } V.oil = run.oil; }
function burn(dt) { if (burning()) { oilT += dt; if (oilT >= .5) spill(); saveT += dt; if (saveT > 4) { saveT = 0; keep(); } V.oil = Math.max(0, run.oil - oilT); } }

/* ================= the start and the end of a run ================= */
const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
function title() { clearShow(); run = null; V = null; vis = null; hold = null; sub = null; room = null; trial = false; call('UI', 'book', false); call('UI', 'back'); const s = anyRun(); if (s && s.run.phase === 'end') return adopt(s); go('title'); }
function begin(o) { clearShow(); run = Town.newRun(o); runId = uid(); pencil = {}; texts = {}; room = null; fresh = []; done = shown = false; shocks = 0; kept = ''; if (!trial) { save('level', o.daily ? load('level') : o.level); write('run.old', null); } refresh(); keep(); enter(); }
function adopt(s) { run = s.run; runId = s.id; pencil = s.pencil; texts = s.texts; room = s.room; fresh = s.fresh; done = s.done; shown = s.shown; shocks = s.shocks; kept = ''; refresh(); enter(); }
function resume() { const s = anyRun(); if (!s) { note('That night could not be read.', 'bad'); drop(); return go('title'); } clearShow(); adopt(s); }
function enter() { // into the phase the run is in, from anywhere
  sub = null; hold = null; vis = null; refresh(); const p = run.phase; saidTonight.clear();
  if (p === 'dusk') { go('dusk'); if (run.night === 1 && !run.prep) Q.push(['_wait', .8], ['tell', 'The bridge is down. Yours is the last lit lamp in San Telmo. They will come here.']); }
  else if (p === 'door') { go('door'); const v = Town.visitor(run); Q.push(...silence(1), ['knock', v.index, v.count]); if (!v.asked.length && !Object.keys(v.tests).length) Q.push(['say', v.person, Town.speak(run, v.person, v.again ? 'again' : 'knock'), 'knock']); if (v.twin) Q.push(['tell', `${person(v.person).name} is already in your house. If you let this one in, the other goes out.`]); }
  else if (p === 'rooms') go('rooms'); else if (p === 'night') go(V.siege ? 'last' : 'night'); else if (p === 'morning') { if (!room) room = firstRoom(); go('morning'); } else { count(); mode = 'end'; go('end'); }
}
function count() { // once for every run, even when the page closes in the middle
  if (done || !run || run.phase !== 'end') return; if (!trial && load('counted') !== runId) { try { const u = Town.unlock(book, run); book = readBook(u.progress); fresh = ids(u.fresh, known); } catch (e) { complain('Town.unlock', e); } save('book', book); save('counted', runId); } done = true; refresh(); keep();
}
/* ================= every button ================= */
let asking = null; function ask(o, yes) { if (asking) return; const a = asking = {}; const p = call('UI', 'ask', o); if (!p || !p.then) { asking = null; return yes(); } p.then(r => { if (asking === a) asking = null; if (r) yes(); }, () => { asking = null; }); }
const IN = (...l) => l.includes(mode) && !sub, TOOL = id => Town.TOOLS.some(t => t.id === id && id !== 'lamp'), uses = id => (V && V.tools.find(t => t.id === id) || {}).uses || 0;
const setHold = id => { if (id === hold) return; hold = id; if (id) lastHold = id; lowerAt = 0; sfx(id ? 'pick' : 'close'); if (mode === 'door') { call('Stage', 'tool', id, In.lamp.x, In.lamp.y); draw(); } };
const ACT = {
  go() { if (IN('title')) resume(); }, new() { if (IN('title')) return go('level'); if (IN('end')) { leave(); go('level'); } }, unlocks() { if (IN('title', 'end')) { if (mode === 'end') return; go('unlocks'); } },
  start(d) { if (!IN('level') || !obj(d)) return; const have = book.open, level = has(Town.LEVELS, d.level) && (d.level !== 'cruel' || have.includes('level:cruel')) ? d.level : 'normal', o = { seed: Math.floor(Math.random() * 4294967296), level }; if (d.daily) { o.daily = today(); o.level = 'normal'; } else { if (has(Town.TWISTS, d.twist) && have.includes('twists')) o.twist = d.twist; if (has(Town.HEIRLOOMS, d.heirloom) && have.includes('heir:' + d.heirloom)) o.heirloom = d.heirloom; }
    const s = anyRun(); if (s && s.run.phase !== 'end') ask({ text: `This ends your storm on night ${s.run.night}. Begin again?`, yes: 'Begin again', no: 'Keep it' }, () => { drop(); begin(o); }); else begin(o); },
  settings() { cover('settings'); }, menu() { cover('settings'); }, how() { cover('how'); }, title() { if (mode === 'boot') return; if (run && (sub || mode) === 'end') { leave(); return title(); } if (run) { if (oilT > 0) spill(); keep(); } title(); }, back() { back(); },
  set(d) { if (!d || !goodOpt(d.k, d.v)) return; opts[d.k] = d.v; save('opts', opts); apply(d.k); if (mode === 'settings' && typeof d.v !== 'number' || d.k === 'quality') draw(); },
  wipe() { ask({ text: 'Erase everything, also the storm you are in?', yes: 'Erase', no: 'Keep' }, () => { for (const k of ['run', 'run.old', 'book', 'taught', 'level', 'counted', 'opts']) write(k, null); kept = ''; readAll(); apply(); title(); }); },
  book(d) { if (!run || sub || ['title', 'level'].includes(mode)) return; const on = d && 'on' in d ? !!d.on : !(window.UI && UI.open); if (on && exhibit) return; call('UI', 'book', on, { ...extras(), ...(d && d.who ? { who: d.who } : {}) }); if (on) lesson('book'); }, pencil(d) { if (!run || !obj(d) || !known(d.who)) return; const k = d.who + '|' + d.creature; if (PEN.includes(d.v)) pencil[k] = d.v; else delete pencil[k]; pencil = readPencil(pencil); keep(); }, text(d) { if (!run || !obj(d) || !known(d.who)) return; const t = line(d.text); if (t) texts[d.who] = t; else delete texts[d.who]; keep(); },
  note(d) { if (!run || !obj(d) || !Town.can(run, 'note', d)) return; Town.act(run, 'note', d); refreshNow(); keep(); },
  prep(d) { if (run && run.phase === 'dusk' && !sub) order('prep', d); }, accuse(d) { if (run && run.phase === 'dusk' && !sub) order('accuse', d); }, door() { if (IN('dusk')) order('door', {}); }, peek(d) { peeked = d && d.who || null; const s = peeked && call('Stage', 'spots'), p = s && s.people && s.people[peeked]; if (p && In.mode === 'touch') In.at(p[0], p[1] + 10); },
  hold(d) { if (!IN('door')) return; const id = d && d.id; if (!id || id === hold) return setHold(null); if (!TOOL(id)) return; if (!uses(id)) { sfx('deny'); return note('None left.', 'bad'); } setHold(id); }, tool(d) { if (!IN('door')) return; const id = d && d.id || hold; if (TOOL(id)) use(id, null, null); },
  ask(d) { if (!IN('door') || !obj(d)) return; if (order('ask', { q: d.q, sign: d.sign })) lesson('ask'); }, mark(d) { if (!IN('door') || !obj(d)) return; if (order('mark', { sign: d.sign, on: d.on !== false })) lesson('look'); },
  close(d) { if (!canClose()) return; const b = typeof d.on === 'boolean' ? d.on : !isClose(), part = PARTS.includes(d.part) ? d.part : null; if (b === isClose() && !(b && part && part !== nearAt())) return; call('Stage', 'close', b && part || b); lowT = 0; armed = false; wish = 0; if (isClose() !== b) { wish = b && !d.again ? 1.5 : 0; return; } /* the door still opens, or a reaction plays: it follows as soon as it can */ sfx(b ? 'open' : 'close'); if (b) lesson('close'); draw(); },
  admit() { if (IN('door') && vis) order('admit', {}); }, refuse() { if (IN('door') && vis) order('refuse', {}); }, bundle() { if (IN('door') && vis) order('bundle', {}); },
  place(d) { if (IN('rooms') && obj(d)) { over = null; if (order('place', { who: d.who, room: d.room })) sfx('go'); else draw(); } }, auto() { if (IN('rooms')) order('auto', {}); }, sleep() { if (IN('rooms')) order('sleep', {}); }, over(d) { over = d && d.room || null; },
  choose(d) { if (IN('night') && obj(d)) order('choose', { id: d.id }); }, ward(d) { if (IN('last') && obj(d)) order('ward', { id: d.id }); },
  look(d) { if (IN('morning') && d && Town.ROOMS.some(r => r.id === d.room) && d.room !== room) { room = d.room; keep(); draw(); tune(); } }, find(d) { if (run && ['morning', 'dusk'].includes(run.phase) && !sub && obj(d)) { const e = V.evidence.find(x => x.id === d.id); if (e && !e.found) order('find', { id: d.id });  } }, rest() { if (IN('morning')) order('rest', {}); }, settle(d) { if (IN('morning') && obj(d) && order('settle', { id: d.id })) sfx('stamp'); },
  show(d) { if (!IN('end') || !obj(d) || !known(d.person) || !known(d.sign)) return; const s = Town.find(d.sign), t = s.needs; clearShow(); call('UI', 'screen', null); exhibit = { kind: 'door', still: true, data: { visitor: { person: d.person, signs: [d.sign], strength: { [d.sign]: 1 }, index: 'l' + d.sign, face: 'calm', bundle: s.where === 'bundle' ? 'foundling' : null, creature: d.creature }, tool: t && t !== 'lamp' ? t : null, still: true }, t: 0 }; Q.push(['_wait', .8], ['_run', () => { if (s.where === 'sound') call('Sound', 'sign', s.id); }], ['tell', s.how], ['_wait', 1.6], ['_run', () => { exhibit = null; go('end'); }]); In.play('lamp'); },
};
function leave() { drop(); clearShow(); run = null; V = null; trial = false; }
const refreshNow = () => { if (!run) return; const old = V; refresh(); if (busy() && old) { V.visitor = old.visitor; } draw(); };
function act(name, data) { if (!has(ACT, name)) return false; away = false; try { ACT[name](data === undefined || data === null ? {} : data); } catch (e) { complain('act ' + name, e); } return true; }
function cover(m) { if (mode === 'boot') return; if (sub === null) sub = mode; if (oilT > 0) spill(); if (mode !== m) under.push(mode); mode = m; draw(); In.play('off'); }
let under = []; function back() { sfx('back'); if (sub !== null) { let m = under.pop(); if (m === undefined || m === sub) { m = sub; sub = null; under = []; if (Q.length || waiting()) { mode = m; if (heavyBlank()) return call('UI', 'screen', null); } return go(m); } mode = m; return draw(); } if (mode === 'level' || mode === 'unlocks') return title(); }
const heavyBlank = () => heavy && ['night', 'last', 'end'].includes(mode) || !!exhibit;
function escape() { if (call('UI', 'back')) return; if (sub !== null || mode === 'level' || mode === 'unlocks') return back(); if (hold) return setHold(null); if (exhibit && exhibit.still) { clearShow(); return go('end'); } if (mode !== 'boot') cover('settings'); }

/* ================= the hand: lamp, tools, a click ================= */
const WIDE = { clothes: ['clothes', 'sleeves', 'pocket'], head: ['head', 'skin', 'breath', 'smoke', 'face'], mouth: ['mouth', 'breath', 'smoke'], eyes: ['eyes', 'lamp', 'face'], shadow: ['shadow', 'dark'], dark: ['dark', 'shadow'], waist: ['waist', 'belt', 'pocket'], hands: ['hands', 'fingers', 'sleeves', 'skin'] }; // a click never has to be exact
const ANYWHERE = new Set(['ash', 'bell', 'holy']); // these are for the doorway, not for a hand
function use(id, x, y) { // the tool goes to the visitor
  if (busy()) { if (vis && vis.index === run.qi) pend = { name: 'tool', data: { id }, token: token() }; return; } if (!vis || !uses(id)) { sfx('deny'); return note('None left.', 'bad'); } if (vis.tests[id]) { sfx('deny'); note('You tried that.', 'bad'); return; }
  if (hold !== id) setHold(id); call('Stage', 'tool', id, x ?? In.lamp.x, y ?? In.lamp.y, { use: true }); if (order('tool', { id })) lesson('tool');
}
/* the arrows at the edge of a morning room: a tap swings the lamp just far enough to bring the nearest clue on that side into the picture */
let seek = null, lastX = 0, lastY = 0; const things = () => (call('Stage', 'spots') || {}).things || {};
function arrow(x, y) {
  const e = [...document.querySelectorAll('#ui .edge')].find(e => { const r = e.getBoundingClientRect(); return !e.hidden && r.width > 0 && x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 8; }); if (!e) return false; const left = e.classList.contains('left'), t = things(), l = V.evidence.filter(e => !e.found && t[e.id] && (left ? t[e.id][0] < innerWidth * .1 : t[e.id][0] > innerWidth * .9)).sort((a, b) => (t[a.id][0] - t[b.id][0]) * (left ? -1 : 1));
  if (!l.length) return false; if (In.mode === 'touch') In.aim(lastX, lastY); seek = { id: l[0].id, t: 6, x: In.lamp.tx, ok: 0 }; sfx('page'); return true;
}
function seeking(dt) { if (!seek) { lastX = In.lamp.tx; lastY = In.lamp.ty; return; } const q = things()[seek.id], W = innerWidth; if (mode !== 'morning' || sub || !q || (seek.t -= dt) < 0 || Math.abs(In.lamp.tx - seek.x) > 1 || In.lamp.held) { seek = null; return; } const err = q[0] - W / 2; if (Math.abs(err) < W * .2) { if ((seek.ok += dt) > .6) seek = null; return; } seek.ok = 0; In.aim(In.lamp.tx + clamp(err * .4, -W * .45, W * .45) * dt, In.lamp.ty); if (seek) seek.x = In.lamp.tx; }
function press({ x, y, by, late }) { // a click on the scene. late: something else was pressed right after it, so only a tool still counts
  if (late && !hold) return;  if (sub) return; if (exhibit) { if (exhibit.still) { clearShow(); go('end'); } return; } if (waitCard) return; if (busy()) { call('UI', 'hurry'); return; } const h = call('Stage', 'pick', x, y);
  if (mode === 'door') { if (!vis) return; const body = h && h.type === 'visitor'; if (hold) { if (vis.tests[hold]) return setHold(null); if (body || ANYWHERE.has(hold)) return use(hold, x, y); if (call('UI', 'hurry')) return; sfx('deny'); return note('Hold it closer to them.'); }
    if (body || !h && noGl) { const p = h ? h.part : '*', l = WIDE[p] || [p]; if (call('UI', 'inspect', vis.bundle && ['clothes', 'waist', 'hands'].includes(p) ? ['bundle', ...l] : l, x, y)) lesson('look'); return; } if (call('UI', 'back')) return; if (call('UI', 'hurry')) return; if (h) call('UI', 'inspect', ['dark', 'shadow'], x, y); return; }
  if (['dusk', 'rooms', 'morning'].includes(mode)) { if (mode === 'morning' && !(h && h.type === 'evidence') && arrow(x, y)) return; if (h) call('UI', 'pick', h.type === 'guest' ? { person: h.id, room: h.room } : h.type === 'room' ? { room: h.id } : h.type === 'evidence' ? { evidence: h.id } : {}); if (!h || h.type === 'room') call('UI', 'hurry'); return; } call('UI', 'hurry');
}
In.twice = canClose; const partAt = (x, y) => { const h = call('Stage', 'pick', x, y), p = h && h.type === 'visitor' ? h.part : ''; return ['hands', 'waist'].includes(p) ? 'hands' : ['legs', 'feet'].includes(p) ? 'feet' : 'face'; };
const KEYNAME = { in: 'in', out: 'out', ask1: 'ask1', ask2: 'ask2', ask3: 'ask3', ask4: 'ask4', book: 'book' };
In.on = (what, v) => {
  if (what === 'any') { away = false; seek = null; call('Sound', 'init'); } else if (what === 'mode') call('UI', 'fit', opts); else if (what === 'act') press(v); else if (what === 'back') escape(); else if (what === 'close') { if (!asking && !(window.UI && UI.open)) act('close', obj(v) ? { part: partAt(v.x, v.y) } : { on: v }); }
  else if (what === 'hold') { if (!IN('door') || !vis) return; const l = [null, ...V.tools.filter(t => t.uses > 0 && !vis.tests[t.id]).map(t => t.id)], i = Math.max(0, l.indexOf(hold)); setHold(l[(i + v + l.length) % l.length]); }
  else if (what === 'lower') { if (!IN('door')) return; if (hold) setHold(null); else if (lastHold && uses(lastHold) && vis && !vis.tests[lastHold]) setHold(lastHold); else call('UI', 'back'); }
  else if (what === 'key') { if (sub || asking || window.UI && UI.open && v !== 'book') return; if (v === 'close') act('close'); else if (has(KEYNAME, v)) call('UI', 'key', KEYNAME[v]); } else if (what === 'digit') { if (!sub && !asking && !(window.UI && UI.open)) call('UI', 'digit', v); }
};

/* ================= the first night teaches by doing: five short lines, each once ================= */
const LINES = [ // bit, who must be at the door, text
  ['lamp', () => In.mode === 'touch' ? 'Drag the lamp to look. Go to an edge to see more.' : 'Move the lamp. Look at every part of them.'], ['look', () => (In.mode === 'touch' ? 'Tap' : 'Click') + ' any part to write down what you see there.'], ['ask', () => 'Ask a question. Then decide: let them in, or turn them away.'],
  ['tool', () => `Take a tool, then ${In.mode === 'touch' ? 'tap' : 'click'} them to try it.`], ['close', () => (In.mode === 'touch' ? 'Tap twice' : 'Click twice') + ' to look closer. Twice again to step back.'],
];
const ORDER = [0, 1, 4, 2, 3]; let at = -1, swept = 0, lx = 0, ly = 0, teachT = 0;
const learned = i => (taught >> i & 1) === 1; function teach(i) { if (i === at) return; at = i === null ? -1 : i; teachT = 0; fitT = 0; call('UI', 'teach', at < 0 ? null : LINES[at][1]()); }
function lesson(id) { const i = LINES.findIndex(l => l[0] === id); if (i < 0 || !run || run.night > 1) return; const was = taught; taught |= 1 << i; if (at >= 0) { taught |= 1 << at; teach(null); teachT = -1; } if (taught !== was) save('taught', taught); } // whatever was done, the line on show has had its turn
const answered = () => { if (at >= 0) lesson(LINES[at][0]); }; // whoever decides needs no more help with this one
function lessons(dt) {
  if (mode !== 'door' || bot || !opts.hints || taught === 31 || !run || run.night > 1 || busy() || !vis || covered()) { if (at >= 0 && !covered()) teach(null); return; } teachT += dt; if (at < 0) { if (teachT < .5) return; const next = ORDER.find(i => !learned(i) && !(i === 3 && vis.index === 0) && !(i === 2 && !vis.left) && !(i === 4 && (!canClose() || isClose()))); if (next === undefined) return; swept = 0; lx = In.lamp.x; ly = In.lamp.y; return teach(next); }
  if (at === 0) { swept += Math.hypot(In.lamp.x - lx, In.lamp.y - ly); lx = In.lamp.x; ly = In.lamp.y; if (swept > innerHeight * .5 && teachT > 2 || teachT > 6) lesson('lamp'); } else if (teachT > 8) lesson(LINES[at][0]);
}

/* ================= settings ================= */
function apply(k) {
  if (!k || k === 'music' || k === 'sfx' || k === 'voice') for (const q of ['music', 'sfx', 'voice']) call('Sound', 'volume', q, opts[q]); if (!k || k === 'sfx') call('Sound', 'volume', 'weather', Math.min(1, opts.sfx * 1.1)); if (!k || k === 'quality') call('Stage', 'quality', opts.quality);
  if (!k || k === 'calm' || k === 'large' || k === 'captions') { softNow = null; soften(calmly()); call('UI', 'fit', opts); } if (k === 'hints' && !opts.hints) teach(null);
}

/* ================= pictures of people are painted while nothing is happening ================= */
let paints = null, paintT = 2; const painted = new Set();
function paint(dt) {
  if (bot && turbo > 4 || lost || !['title', 'level', 'dusk', 'rooms', 'morning', 'settings'].includes(mode) || Q.length || waiting() || In.lamp.speed > 40 || window.People && People.waiting > 0) { paintT = Math.max(paintT, .35); return; } if ((paintT -= dt) > 0) return; if (!window.People || typeof People.portrait !== 'function') { paintT = 5; return; }
  if (!paints || !paints.length) { const l = V ? [...V.guests.map(g => g.id), ...Town.PEOPLE.map(p => p.id)] : Town.PEOPLE.map(p => p.id); paints = [...new Set(l)].filter(id => !painted.has(id)); if (!paints.length) { paintT = 20; return; } }
  const id = paints.shift(), t = performance.now(); painted.add(id); try { People.portrait(person(id), 160, 'calm'); } catch (e) { complain('People.portrait', e); } paintT = clamp((performance.now() - t) / 1000 * 4, .25, 3);
}

/* ================= the loop ================= */
let fitT = 0, seen = null; const scene = {};
function stage() { // which picture belongs to this moment
  if (exhibit) return exhibit.kind === 'reveal' ? call('Stage', 'show', 'reveal', exhibit.data) : call('Stage', 'show', 'door', exhibit.data); const m = sub || mode, dim = sub || window.UI && UI.open ? .55 : m === 'level' || m === 'unlocks' ? .45 : 0;
  if (m === 'boot' || m === 'title' || m === 'level' || m === 'unlocks' || m === 'settings' || m === 'how') return call('Stage', 'show', 'title', { dim }); if (!run) return;
  if (m === 'door') call('Stage', 'show', 'door', { visitor: vis === null && !shown ? null : vis || undefined, tool: hold, dim }); else if (m === 'dusk' || m === 'rooms') { const g = peeked && V.guests.find(q => q.id === peeked); call('Stage', 'show', m, { view: V, over: over || g && g.room || null, dim }); } else if (m === 'night' || m === 'last') call('Stage', 'show', 'night', { lamp: m === 'last' ? .8 : .35, view: V, dim }); else if (m === 'morning') call('Stage', 'show', 'morning', { view: V, room, dim }); else if (m === 'end') call('Stage', 'show', 'end', { ...endData(), dim });
}
function frame(t) {
  requestAnimationFrame(frame); let dt = (t - lastT) / 1000; lastT = t; if (document.hidden || !(dt > 0)) return; fps += (1 / Math.max(dt, .001) - fps) * .06; const real = Math.min(dt, .5); dt = Math.min(dt, .1); clock += real; frames++;
  try {
    const l = In.step(dt); if (!lost && !sub && !asking) { if (!(window.UI && UI.open)) advance(real); if (lowerAt > 0 && (lowerAt -= dt * turbo) <= 0 && hold) setHold(null); burn(dt); lessons(real); wishing(dt); seeking(Math.min(dt, .04)) /* the pace of the light itself, or a slow machine swings past */; lower(dt); if (bot) play(dt * turbo); }
    call('Stage', 'lamp', l.x, l.y); if (mode === 'door' && hold) call('Stage', 'tool', hold, l.x, l.y); stage(); if ((fitT -= dt) <= 0) { fitT = .5; fit(); }
    if (mode === 'door' && V) { call('UI', 'hud', V, dt); if ((slowT -= dt) < 0) { slowT = .12; const s = vis && call('Stage', 'spots'), m = s && s.mouth; call('Sound', 'lamp', m ? clamp(1 - Math.hypot(l.x - m[0], l.y - m[1]) / (innerHeight * .45), 0, 1) : 0); } } if (!lost) call('Stage', 'draw', dt); paint(dt);
  } catch (e) { complain('loop', e); }
}
function fit() { const r = call('UI', 'safe'); if (!r || !num(r.t, 0, 1e5)) return; const k = [r.t, r.b, r.l, r.r, innerWidth, innerHeight].map(Math.round).join(); if (k === seen) return; seen = k; call('Stage', 'safe', { t: r.t, b: r.b, l: r.l, r: r.r }); }
function weather() { const n = V ? V.night : 3; call('Stage', 'weather', { rain: clamp(.45 + n * .07, 0, 1), wind: clamp(.3 + n * .09, 0, 1), fog: V && V.twist === 'fog' ? .7 : .25 }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (oilT > 0) spill(); keep(); In.reset(); } call('Sound', 'pause', document.hidden); lastT = performance.now(); });
addEventListener('blur', () => { away = true; }); addEventListener('focus', () => { away = false; }); addEventListener('pagehide', () => { if (oilT > 0) spill(); keep(); }); const turn = () => { call('Stage', 'size'); seen = null; fitT = 0; }; addEventListener('resize', turn); addEventListener('orientationchange', () => setTimeout(turn, 250)); calmQ.addEventListener?.('change', () => apply('calm'));

/* ================= for testers: window.__town =================
   start({seed, night, phase, level, twist, daily, heirloom, save, how})  a run played quietly by itself up to that night and phase. save: true keeps it like a real run. how: see auto
   goto(phase)      play quietly on to the next such phase ('end' = to the end)      act(name, data)   any button      speed(n)   the show n times faster
   auto(on, how)    plays by itself in the open. how: 'sharp' (reasons) | 'open' (lets everyone in) | 'shut' (nobody) | 'mixed' | 'accuse'
   run view errors log mode busy vis hold opts book taught at fps frames room */
let how = 'sharp', playT = 0;
function move(v, h) { // the next act of a player who reasons, or one who does not
  if (v.phase === 'dusk') { if (h === 'sharp') { const s = Town.solve(run); if (s && s.who && !v.accused && v.guests.some(g => g.id === s.who) && Town.can(run, 'accuse', { who: s.who, bundle: s.verdict === 'bundle' })) return ['accuse', { who: s.who, bundle: s.verdict === 'bundle' }]; const a = !v.prep && Town.answerOmen && Town.answerOmen(run); if (a && a.prep) { const d = { id: a.prep, who: v.guests[0]?.id }; if (Town.can(run, 'prep', d)) return ['prep', d]; } } if (h === 'accuse' && !v.accused && v.guests.length) return ['accuse', { who: v.guests[0].id }]; if (!v.prep) for (const id of v.preps) { const d = { id, who: v.guests[0]?.id }; if (Town.can(run, 'prep', d)) return ['prep', d]; } return ['door', {}]; }
  if (v.phase === 'door') { if (h === 'open' || h === 'accuse') return ['admit', {}]; if (h === 'shut' || h === 'mixed' && (run.night + run.qi) % 3) return ['refuse', {}]; if (h === 'mixed') return ['admit', {}]; const s = Town.solve(run) || {}, p = (s.plan || []).find(a => ['ask', 'tool'].includes(a[0]) && Town.can(run, a[0], a[1])); if (p) return p; if (['admit', 'refuse', 'bundle'].includes(s.verdict) && Town.can(run, s.verdict, {})) return [s.verdict, {}]; return [/refuse|creature|out|no/.test(String(s.verdict)) ? 'refuse' : 'admit', {}]; }
  if (v.phase === 'rooms') return Town.can(run, 'sleep', {}) ? ['sleep', {}] : ['auto', {}]; if (v.siege) { const s = h === 'sharp' && Town.solve(run), p = s && (s.plan || []).find(a => a[0] === 'ward'); return p || ['ward', { id: v.siege.options[0] }]; } if (v.phase === 'night') return ['choose', { id: v.scene.options[0].id }]; if (v.phase === 'morning') { const m = v.matter; if (m && !m.done) { const o = m.options.filter(o => !o.off); return ['settle', { id: o[(run.seed + run.night) % o.length].id }]; } const e = v.evidence.find(e => !e.found && Town.can(run, 'find', { id: e.id })); return e && h === 'sharp' ? ['find', { id: e.id }] : ['rest', {}]; } return null;
}
function play(dt) { if (!run || run.phase === 'end' || busy() || (playT += dt) < .7) return; playT = 0; const m = move(Town.view(run), how); if (m) { if (m[0] === 'find') { const e = V.evidence.find(x => x.id === m[1].id); if (e && e.room) act('look', { room: e.room }); } act(...m); } }
function quiet(stop, h) { let n = 0; while (run.phase !== 'end' && !stop() && n++ < 2000) { const m = move(Town.view(run), h); if (!m) break; const e = Town.act(run, ...m); if (e[0] && e[0][0] === 'no') { complain('quiet play', m.join() + ': ' + e[0][1]); break; } } }
const api = window.__town = {
  start(o = {}) { clearShow(); trial = !o.save; bot = false; sub = null; run = Town.newRun({ seed: o.seed ?? 7, level: o.level || 'normal', twist: o.twist, daily: o.daily, heirloom: o.heirloom }); runId = uid(); pencil = {}; texts = {}; room = null; fresh = []; done = shown = false; shocks = 0; kept = ''; const n = o.night || 1, p = o.phase || 'dusk'; quiet(() => run.night >= n && run.phase === p, o.how || 'sharp'); refresh(); keep(); weather(); enter(); return run.phase === p && run.night === n; },
  goto(p, h) { if (!run) return api.start({ phase: p }); clearShow(); const n = run.night, was = run.phase; let left = was !== p; quiet(() => { if (run.phase !== was || run.night !== n) left = true; return left && run.phase === p; }, h || 'sharp'); room = null; refresh(); keep(); enter(); return run.phase === p; },
  act, auto(on = true, h) { bot = !!on; how = h || how; return bot; }, speed(n = 1) { turbo = clamp(+n || 1, .1, 60); return turbo; }, flush, title, press, readRun, get run() { return run; }, get view() { return V; }, get errors() { return errors; }, get log() { return log; }, get mode() { return mode; }, get busy() { return busy() || waiting(); }, get heavy() { return busy(); }, get vis() { return vis; }, get hold() { return hold; }, get opts() { return opts; }, get book() { return book; }, get taught() { return taught; }, get at() { return at; }, get fps() { return fps; }, get frames() { return frames; }, get room() { return room; }, get lost() { return lost; }, get queue() { return Q; }, get nosave() { return nosave; }, get w() { return [waitT, waitSay, !!waitCard, waitBusy, heavy, sub, asking, lost]; },
};
window.Game = { act, get mode() { return mode; }, get opts() { return opts; } };

/* ================= start ================= */
function boot() {
  try { localStorage.setItem(KEEP + 'probe', '1'); localStorage.removeItem(KEEP + 'probe'); } catch (e) { nosave = true; }
  readAll(); const cv = document.getElementById('cv'), top = document.getElementById('over'); In.init(cv); call('UI', 'init', document.getElementById('ui'), act);
  if (window.Stage) { noGl = call('Stage', 'init', cv, top) !== true; Stage.onFlash = k => { if (!exhibit) call('Sound', 'weather', { flash: k, far: Math.max(.4, 5.5 - 4 * k + Math.random() * 2 - (V ? V.night * .25 : 0)) }); }; /* km. A reveal has its own thunder */ Stage.onLost = b => { lost = !!b; if (b) { if (oilT > 0) spill(); keep(); } else { call('Stage', 'size'); seen = null; } note(b ? 'The picture stopped. One moment.' : 'The picture is back.', b ? 'bad' : undefined); }; } else noGl = true;
  apply(); call('Stage', 'size'); weather(); title(); if (nosave) note('This page may not store anything. Your storm lasts until you close it.', 'bad'); if (noGl) note('This game needs 3D graphics. Turn on hardware acceleration or try another browser.', 'bad'); lastT = performance.now(); requestAnimationFrame(frame);
}
boot();
})();
