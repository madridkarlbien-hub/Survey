// Closing Night: the flow of a night, time, saves and the loop. Author: Karl Bien Madrid
(function () {
'use strict';
const F = window.Fair, In = window.Input, STEP = 1 / 60, SAVE = 3, DEALS_AFTER = [2, 4, 6, 9, 11], INTRO = 2.1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d, obj = v => v !== null && typeof v === 'object' && !Array.isArray(v), num = (v, d, a = -1e12, b = 1e12) => typeof v === 'number' && isFinite(v) && v >= a && v <= b ? v : d;
/* ---- colleagues: a missing or broken function must never stop the game ---- */
const told = new Set(), complain = (name, e) => { if (!told.has(name)) { told.add(name); console.error('Closing Night, ' + name, e); } };
function call(who, fn, a, b, c, d, e5) { const o = window[who], f = o && o[fn]; if (typeof f !== 'function') return undefined; try { return f.call(o, a, b, c, d, e5); } catch (e) { complain(who + '.' + fn, e); return undefined; } }
/* ---- storage. Nothing read from it is trusted ---- */
const load = k => { try { return JSON.parse(localStorage.getItem('fair:' + k)); } catch (e) { return null; } }, save = (k, v) => { try { if (v === null) localStorage.removeItem('fair:' + k); else localStorage.setItem('fair:' + k, JSON.stringify(v)); } catch (e) {} };
const canSave = (() => { try { localStorage.setItem('fair:probe', '1'); const ok = localStorage.getItem('fair:probe') === '1'; localStorage.removeItem('fair:probe'); return ok; } catch (e) { return false; } })();
const heroIds = Object.keys(F.HEROES), upsOf = u => { const o = {}; if (obj(u)) for (const k in F.SHOP) { const v = int(u[k], 1, F.SHOP[k][2], 0); if (v) o[k] = v; } return o; };
function readMe(m) { m = obj(m) ? m : {}; return { tokens: int(m.tokens, 0, 1e7, 0), up: upsOf(m.up), own: Array.isArray(m.own) ? [...new Set(m.own.filter(k => heroIds.includes(k) && F.HEROES[k].cost))] : [], best: int(m.best, 0, 15, 0), wins: int(m.wins, 0, 1e6, 0), top: int(m.top, 0, 99, 0) }; }
const BASE = { music: .6, sfx: .8, quality: 'auto', quick: 'press', leftMove: false, shake: true, numbers: true, slow: true };
const LIMIT = { quick: v => v === true ? 'press' : v === false ? 'normal' : ['press', 'release', 'normal'].includes(v) ? v : undefined, music: v => typeof v === 'number' ? clamp(v, 0, 1) : undefined, sfx: v => typeof v === 'number' ? clamp(v, 0, 1) : undefined, quality: v => ['auto', 0, 1, 2].includes(v) ? v : ['0', '1', '2'].includes(v) ? +v : undefined };
const okOpt = (k, v) => k in BASE ? LIMIT[k] ? LIMIT[k](v) : typeof v === 'boolean' ? v : undefined : undefined;
function readOpts(o) { const r = { ...BASE }; if (obj(o)) for (const k in BASE) { const v = okOpt(k, o[k]); if (v !== undefined && v === v) r[k] = v; } return r; }
const me = readMe(load('me')), opts = readOpts(load('opts')); In.setBinds(load('binds'));
const has = id => !F.HEROES[id].cost || me.own.includes(id);
let party = readParty(load('party')), diff = int(load('diff'), 0, me.top, 0), humans = 1;
function readParty(p) { const l = Array.isArray(p) ? [...new Set(p.filter(k => heroIds.includes(k) && has(k)))].slice(0, 4) : []; for (const k of heroIds) if (l.length < 4 && has(k) && !l.includes(k)) l.push(k); return l; }
/* A saved tour is checked field by field, then tried out, before it is offered. */
const routeOk = (s, n) => obj(s) && int(s.act, 0, 2, -1) >= 0 && (s.kind === 'room' ? s.obj in F.OBJ : s.kind === 'side' ? s.obj in F.SIDE : s.kind === 'boss' && s.boss in F.BOSSES) && (s.bonus === undefined || Array.isArray(s.bonus) && s.bonus.every(b => b in F.BONUS)) && (s.kind !== 'room' || Array.isArray(s.bonus)) && (!s.rule || s.rule in F.RULES) && (!s.prize || s.prize in F.PRIZE || ['mix', 'head'].includes(s.prize));
function teamOk(t) { return obj(t) && heroIds.includes(t.id) && int(t.lives, 0, 30, -1) >= 0 && Array.isArray(t.sou) && t.sou.length < 40 && t.sou.every(i => int(i, 0, F.HEROES[t.id].sou.length - 1, -1) >= 0) && Array.isArray(t.pol) && t.pol.length < 200 && t.pol.every(p => Array.isArray(p) && int(p[0], 0, 2, -1) >= 0 && p[1] in F.POLISH) && Array.isArray(t.charms) && t.charms.length < 200 && t.charms.every(c => Array.isArray(c) && c[0] in F.CHARMS && (!c[1] || c[1] in F.TWISTS)) && obj(t.mod) && Object.values(t.mod).every(v => num(v, null, -10, 100) !== null) && num(t.dealt, null, 0) !== null; }
const TODO = { first: 1, prize: 1, deal: 1, market: 1, doors: 1 };
const goodsOk = m => m === undefined || m === null || Array.isArray(m) && m.length < 12 && m.every(p => p === null || obj(p) && (p.k !== 'charm' || p.id in F.CHARMS) && (!p.tw || p.tw in F.TWISTS) && num(p.cost, null, 0) !== null);
function readRun() {
  const s = load('run'); if (!obj(s) || s.save !== SAVE || !obj(s.run)) return null; const r = s.run;
  try {
    const fresh = F.newRun(1, party, 1, 0, {}); if (r.v !== fresh.v || !Array.isArray(r.route) || r.route.length !== fresh.route.length || !r.route.every(routeOk) || !Array.isArray(r.team) || r.team.length !== 4 || !r.team.every(teamOk) || new Set(r.team.map(t => t.id)).size !== 4) return null;
    if (int(r.stop, 0, r.route.length - 1, -1) < 0 || int(r.humans, 1, 2, 0) < 1 || int(r.diff, 0, 99, -1) < 0 || num(r.seed, null) === null || !goodsOk(r.market)) return null; for (const k of ['gold', 'tokens', 'kills', 'falls', 'rolls']) if (num(r[k], null, 0) === null) return null; if (!Array.isArray(r.stars) || !r.stars.every(n => int(n, 0, 3, -1) >= 0) || typeof r.won !== 'string') return null;
    r.up = upsOf(r.up); delete r.dealt; const list = Array.isArray(s.todo) ? s.todo : null; if (!list || list.length > 30 || !list.every(q => Array.isArray(q) && Object.hasOwn(TODO, q[0]) && int(q[1], 0, r.humans - 1, -1) >= 0 && (q[0] !== 'deal' || q[2] in F.DEALS))) return null;
    new F.Room(JSON.parse(JSON.stringify(r))); return { run: r, todo: list };
  } catch (e) { return null; }
}

/* ---- the state of the night ---- */
let mode = 'title', from = 'title', run = null, g = null, todo = [], who = 0, offers = null, ended = null, saved = readRun();
let lesson = null, taught = '', between = null, last_ = null, lastBlow = null, // between: the screen under the pause card when no tent runs
   clock = 0, acc = 0, stop = 0, stopBank = .12, slow = 0, slowK = 1, slowRest = 0, last = 0, tune = '', shown = 0, speed = 1, bot = false, god = false, touring = false, tourT = 0, frames = 0, fps = 60;
const screen = (name, data) => { data = data || {}; return call('UI', 'screen', name, data); }, sound = kind => call('Sound', 'ui', kind);
const keep = () => { if (run && !bot) save('run', { save: SAVE, run, todo }); };
const BETWEEN = ['pick', 'deal', 'market', 'doors', 'poster', 'result'];
function go(m) { In.capture(null); if (taught !== '') { taught = ''; call('UI', 'teach', null); } mode = m; clock = 0; shown = 0; In.play(m === 'play', run ? run.humans : humans, g); music(); }
function music() {
  let m = 'menu', act = run && run.route ? run.route[Math.min(run.stop, run.route.length - 1)].act : 0; if (mode === 'title') m = 'title'; else if (mode === 'end') m = ended && ended.won ? 'win' : 'lose'; else if (g && !between && (mode === 'play' || mode === 'intro' || mode === 'pause' || mode === 'outro')) { act = g.S.act; m = g.hunter ? 'hunter' : g.enc ? 'encore' : g.boss ? 'boss' : 'tent'; }
  const key = m + act; if (key !== tune) { tune = key; call('Sound', 'music', m, act); }
}
/* ---- menus ---- */
function title() { call('Sound', 'pause', false); if (mode !== 'title') saved = readRun(); g = null; run = null; ended = null; between = null; call('FX', 'clear'); go('title'); screen('title', { hasRun: !!saved, stop: saved ? saved.run.stop + 1 : 0, tokens: me.tokens, best: me.best, wins: me.wins, canSave }); }
function parties() { g = null; between = null; if (!In.canTwo) humans = 1; if (lookAt && has(lookAt)) lookAt = null; party = readParty(party); diff = clamp(diff, 0, me.top); save('party', party); save('diff', diff); go('party'); screen('party', { ids: [...party], own: heroIds.filter(has), tokens: me.tokens, diff, top: me.top, humans, canTwo: In.canTwo }); }
const settings = () => { go('settings'); screen('settings', { opts, binds: In.binds, label: In.label, names: In.NAMES }); }, workshop = () => { go('workshop'); screen('workshop', { me }); };
const back = () => { if (from === 'pause' && (g || between)) return card(); title(); };
function pick(id) { if (!heroIds.includes(id) || !has(id)) return sound('deny'); const i = party.indexOf(id); if (i === 0) return; if (i > 0) party.splice(i, 1); else party.pop(); party.unshift(id); parties(); }
/* ---- a tour ---- */
function begin(o) { In.alone(); between = null; run = F.newRun(o && o.seed || Math.floor(Math.random() * 1e9), party, humans, diff, { ...me.up }, { first: isNew() }); todo = []; for (let n = 0; n < 1 + (run.up.practice || 0); n++) for (let i = 0; i < 4; i++) if (i < humans) todo.push(['first', i]); else { const p = F.firstPick(run, i)[n]; if (p) F.give(run.team[i], p); } step(); }
// Between tents there is a list of choices. The tour is saved at each one.
function step() {
  while (todo.length) {
    const q = todo[0], [k, i] = q, t = run.team[i]; who = i;
    if (k === 'first' || k === 'prize') { offers = k === 'first' ? F.firstPick(run, i).filter(p => !t.sou.includes(p.i)) : F.prizes(run, i, run.seed, !!q[2]); if (offers && offers.length) { keep(); go('pick'); return screen('pick', { run, i, offers, grand: !!q[2], first: k === 'first' }); } }
    else if (k === 'deal') { keep(); go('deal'); return screen('deal', { run, i, deal: q[2] }); }
    else if (k === 'market') { if (!run.market) F.market(run); run.who = int(run.who, 0, run.humans - 1, 0); keep(); go('market'); return screen('market', { run, who: run.who }); }
    else if (k === 'doors') { const l = F.doors ? F.doors(run) : null; if (l && l.length) { offers = l; keep(); go('doors'); return screen('doors', { run, doors: l }); } }
    todo.shift();
  }
  offers = null; keep(); go('poster'); screen('poster', { run });
}
function enter() {
  g = new F.Room(run, { bots: bot }); lastBlow = null; lesson = run.stop === 0 && isNew() ? { did: [false, false, false], n: -1, rest: 1, walk: 0, age: 0 } : null; acc = stop = slow = 0; slowK = 1; stopBank = .12; call('FX', 'clear'); call('Stage', 'enter', g); call('UI', 'hudBuild', g, run, opts, In.binds, In.device); screen('play', {}); mark(g, true);
  if (g.boss) { go('intro'); call('Stage', 'intro', true); call('UI', 'bossCard', g.boss.F.name, g.boss.F.line); } else play();
}
function play() { if (mode === 'intro') { call('Stage', 'intro', false); call('UI', 'bossCard', null); } last = performance.now(); acc = 0; go('play'); }
// The pause card, over a tent or over one of the choices between tents.
function card() { from = 'pause'; go('pause'); call('Sound', 'pause', true); screen('pause', { run, room: between ? null : g, between: !!between, canSave }); }
function pause() { if (BETWEEN.includes(mode)) { between = mode; return card(); } if (mode !== 'play' && mode !== 'intro') return; if (mode === 'intro') { call('Stage', 'intro', false); call('UI', 'bossCard', null); } between = null; card(); }
function resumeRoom() { if (between) { const m = between; between = null; from = 'title'; call('Sound', 'pause', false); if (m !== 'result') return step(); go('result'); return screen('result', last_); } if (!g) return title(); call('Sound', 'pause', false); screen('play', {}); call('UI', 'hudBuild', g, run, opts, In.binds, In.device); play(); }
function done() {
  if (g.over === 'lost') return ending(false, reason()); const at = run.stop, room = g, last3 = g.stars === 3, end = F.leave(run, g); if (end) return ending(true); todo = [];
  for (let i = 0; i < run.humans; i++) todo.push(['prize', i, last3 ? 1 : 0]); if (DEALS_AFTER.includes(at)) for (let i = 0; i < run.humans; i++) { const d = F.deal(run, i); if (d in F.DEALS) todo.push(['deal', i, d]); } todo.push(['market', 0], ['doors', 0]); keep(); last_ = { room, run }; go('result'); screen('result', last_);
}
// The rules only say "Out of lives." Add who landed the last hit.
const BY = { poison: 'the poison', wax: 'the hot wax', fire: 'the fire', bang: 'a balloon', 'a pin': 'a thrown pin', 'a bigball': 'a rolling ball', 'a spark': 'a shower of sparks', 'a note': 'a sour note', 'a shard': 'flying glass' };
function reason() { const w = g.why || 'Out of lives.'; return w === 'Out of lives.' && lastBlow ? `Out of lives. The last hit came from ${BY[lastBlow] || (Object.values(F.FOES).some(f => f.name === lastBlow) ? (/^[AEIOU]/.test(lastBlow) ? 'an ' : 'a ') : '') + lastBlow}.` : w; }
function ending(won, why) {
  if (!bot) save('run', null); saved = null; const first = won && run.diff >= me.top, n = F.tokensFor(run, won, first); if (!bot) { me.tokens += n; me.best = Math.max(me.best, won ? 15 : run.stop + 1); if (won) { me.wins++; if (first) me.top = run.diff + 1; } save('me', me); }
  ended = { won, why, run, tokens: n, opened: first ? F.diffName(run.diff + 1) : null }; g = null; from = 'title'; call('FX', 'clear'); go('end'); screen('end', ended);
}
/* ---- every button in every screen ---- */
const ACT = {
  resume() { saved = readRun(); if (!saved) return title(); run = saved.run; todo = saved.todo; humans = run.humans; In.alone(); step(); }, party: parties, workshop() { from = 'title'; workshop(); }, how() { if (mode !== 'pause') from = 'title'; go('how'); screen('how', {}); }, settings() { if (mode !== 'pause') from = 'title'; settings(); }, title, back,
  look(id) { if (heroIds.includes(id)) lookAt = id; }, hero: pick, unlock(id) { const h = F.HEROES[id]; if (!h || has(id)) return; if (me.tokens < h.cost) return sound('deny'); me.tokens -= h.cost; me.own.push(id); save('me', me); sound('buy'); pick(id); }, swap() { [party[0], party[1]] = [party[1], party[0]]; parties(); }, diff(v) { diff = clamp(diff + Math.sign(+v || 0), 0, me.top); parties(); }, two() { if (!In.canTwo) return sound('deny'); humans = humans > 1 ? 1 : 2; parties(); }, begin() { if (mode !== 'party') return; const old = readRun(); if (!old) return begin(); go('confirm'); screen('confirm', { text: `This ends your tour at stop ${old.run.stop + 1}.`, yes: 'Start over', no: 'Keep it' }); if (window.UI && UI.name !== 'confirm') begin(); },
  take(n) { const q = todo[0], p = offers && offers[+n]; if (mode !== 'pick' || !q || !p) return; F.give(run.team[q[1]], p); sound('prize'); todo.shift(); step(); }, yes() { if (mode === 'confirm') begin(); else deal(true); }, no() { if (mode === 'confirm') parties(); else deal(false); }, door(n) { if (mode !== 'doors' || !offers || !offers[+n]) return; F.enterDoor(run, +n); sound('open'); todo.shift(); step(); },
  buy(n) { if (mode !== 'market') return; sound(F.buy(run, +n, run.who || 0) ? 'buy' : 'deny'); shop(); }, for(i) { if (mode !== 'market') return; run.who = int(+i, 0, run.humans - 1, 0); shop(); }, reroll() { if (mode !== 'market') return; const c = F.rollCost(run); if (run.gold < c) return sound('deny'); run.gold -= c; run.rolls++; F.market(run); sound('buy'); shop(); }, life() { if (mode !== 'market') return; sound(F.buyLife(run, run.who || 0) ? 'buy' : 'deny'); shop(); },
  next() { if (mode === 'market') { run.dealt = null; todo.shift(); step(); } else if (mode === 'result') { g = null; call('FX', 'clear'); step(); } }, enter() { if (mode === 'poster') { sound('open'); enter(); } }, resumeRoom() { if (mode === 'pause') resumeRoom(); }, pause() { pause(); }, menu() { pause(); },
  upgrade(k) { if (!(k in F.SHOP)) return; const lv = me.up[k] || 0, c = F.upCost(k, lv); if (lv >= F.SHOP[k][2] || me.tokens < c) return sound('deny'); me.tokens -= c; me.up[k] = lv + 1; save('me', me); sound('buy'); workshop(); },
  set(p) { if (!Array.isArray(p)) return; const v = okOpt(p[0], p[1]); if (v === undefined) return; opts[p[0]] = v; save('opts', opts); apply(p[0]); if (mode === 'settings' && (typeof v !== 'number' || p[0] === 'quality')) settings(); }, bind(slot) { In.capture(String(slot), r => { if (r) { save('binds', In.binds); sound('click'); } if (mode === 'settings' && !In.capturing) settings(); }); }, resetBinds() { In.setBinds(null); save('binds', null); settings(); } };
function deal(yes) { const q = todo[0]; if (mode !== 'deal' || !q) return; run.dealt = null; if (yes) { F.accept(run, q[1], q[2]); sound('prize'); } todo.shift(); step(); }
const shop = () => { keep(); screen('market', { run, who: run.who }); };
function act(a, v) { call('Sound', 'wake'); if (!Object.hasOwn(ACT, a) || mode === 'nogl') return; if (a !== 'pause' && a !== 'menu' && (mode === 'play' || mode === 'intro' || mode === 'outro')) return; ACT[a](v); }
function apply(k) { if (!k || k === 'music' || k === 'sfx') call('Sound', 'volume', { music: opts.music, sfx: opts.sfx }); if (!k || k === 'quality') { call('Stage', 'quality', opts.quality); call('FX', 'level', opts.quality === 'auto' ? 2 : opts.quality); } In.opts.quick = opts.quick; In.opts.leftMove = opts.leftMove; const s = window.Stage; if (s && s.shake && !s.shake_) { s.shake_ = s.shake; s.shake = n => { if (opts.shake) s.shake_(n); }; } if (s) s.shakeOn = opts.shake; }
/* ---- weight: short stops on heavy hits, slow motion on big moments. Both are capped ---- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function freeze(t) { if (!opts.slow || calm.matches) return; t = Math.min(t, stopBank, .11); if (t > stop) { stopBank -= t - stop; stop = t; } }
function slowmo(k, t, rest) { if (!opts.slow || calm.matches || slowRest > 0 && rest) return; if (slow <= 0 || k <= slowK) { slowK = k; slow = Math.min(1.5, Math.max(slow, t)); } if (rest) slowRest = rest; }
function react(ev) {
  const n = run.humans; for (let j = 0; j < ev.length; j++) { const e = ev[j]; if (lesson) watch(e); switch (e[0]) {
    case 'perfect': if (e[3] < n) slowmo(n > 1 ? .6 : .35, .42, 1.6); break; case 'ouch': if (e[4] < n) freeze(e[3] > 0 && g.heroes[e[4]] && e[3] > g.heroes[e[4]].max * .16 ? .08 : .035); break; case 'ult': freeze(e[3] < n ? .1 : .04); break;
    case 'boom': if (e[4] < n && e[3] > 100) freeze(.045); break; case 'dmg': if (e[5] && e[4] < n) freeze(.025); break; case 'smash': freeze(.03); break; case 'mad': freeze(.1); slowmo(.4, .6); break; case 'bossdown': freeze(.11); slowmo(.22, 1.5); break;
    case 'fall': if (e[3] < n) { lastBlow = typeof e[4] === 'string' ? e[4] : null; const h = g.heroes[e[3]]; freeze(.1); if (h && (h.out || h.t.lives <= 1)) slowmo(.28, 1.2); } break; } }
}
/* ---- a first night teaches three things, one at a time, by doing them ---- */
const isNew = () => !bot && !me.best && !me.wins && !load('taught');
const LESSONS = [
  m => m === 'touch' ? 'Drag on the left side to move.' : m === 'pad' ? 'Move with the left stick.' : 'Right-click the ground to move.',
  m => m === 'mouse' ? 'Right-click an enemy to attack it.' : 'Walk up to an enemy. You attack on your own.',
  m => { const s = g.heroes[0].sk[0], aims = In.needsAim(s), k = In.label(In.binds[0]); return m === 'touch' ? 'Tap a round button to use a skill.' : m === 'pad' ? `Press ${In.PAD[0]} to use a skill.` : !aims || opts.quick === 'press' ? `${aims ? 'Point at an enemy and press' : 'Press'} ${k} to use a skill.` : opts.quick === 'release' ? `Hold ${k} to aim. Let go to use the skill.` : `Press ${k}, then left-click to use a skill.`; }];
function inView(f) { if (f.gone || f.prop) return false; const q = call('Stage', 'project', f.x, f.y, .8); return !q || q[0] > 40 && q[0] < innerWidth - 40 && q[1] > 60 && q[1] < innerHeight * .8; }
function teach(real, inputs) {
  const h = g.heroes[0], I = inputs[0], o = h.order, L = lesson; if (I && (I.mx || I.my) || o && o.k === 'move') L.walk += real; if (L.walk > .35) L.did[0] = true; if (o && o.k === 'attack') L.did[1] = true;
  if (g.open || L.did[0] && L.did[1] && L.did[2]) { lesson = null; save('taught', 1); taught = ''; call('UI', 'teach', null); return; }
  const n = L.did.indexOf(false); if (n !== L.n) { L.n = n; L.rest = .5; if (taught !== '') { taught = ''; call('UI', 'teach', null); } } if ((L.rest -= real) > 0 || n === 1 && !g.foes.some(inView)) return;
  const t = LESSONS[n](In.mode), again = !(window.UI && UI.teach) && (L.age += real) > 6; if (t !== taught || again) { taught = t; L.age = 0; if (window.UI && UI.teach) call('UI', 'teach', t); else call('UI', 'note', 'how', t); }
}
function watch(e) { if (e[0] === 'cast' && e[3] === 0) lesson.did[2] = true; if (e[0] === 'dmg' && e[4] === 0 && In.mode !== 'mouse') lesson.did[1] = true; }
/* ---- drawing between two steps keeps movement smooth on fast screens ---- */
const LISTS = ['heroes', 'foes', 'shots', 'pets'], swapped = [];
function mark(room, first) { for (let k = 0; k < 4; k++) { const l = room[LISTS[k]]; if (l) for (let i = 0; i < l.length; i++) { const o = l[i]; if (first || o.x_ === undefined) { o.x0 = o.x; o.y0 = o.y; } else { o.x0 = o.x_; o.y0 = o.y_; } } } }
function remember(room) { for (let k = 0; k < 4; k++) { const l = room[LISTS[k]]; if (l) for (let i = 0; i < l.length; i++) { const o = l[i]; o.x_ = o.x; o.y_ = o.y; } } }
function blend(room, a) { for (let k = 0; k < 4; k++) { const l = room[LISTS[k]]; if (l) for (let i = 0; i < l.length; i++) { const o = l[i]; o.x_ = o.x; o.y_ = o.y; if (o.x0 === undefined) continue; const dx = o.x - o.x0, dy = o.y - o.y0; if (dx * dx + dy * dy > 1600) continue; o.x = o.x0 + dx * a; o.y = o.y0 + dy * a; } } }
function restore(room) { for (let k = 0; k < 4; k++) { const l = room[LISTS[k]]; if (l) for (let i = 0; i < l.length; i++) { const o = l[i]; if (o.x_ !== undefined) { o.x = o.x_; o.y = o.y_; } } } }
const view = { aim: [600, 400], alpha: 0 }, botInputs = [];
function draw(dt, a) { const s = window.Stage; if (!s || !s.draw) return; view.alpha = a; const I = In.read && lastIn; if (I) { view.aim[0] = I.ax; view.aim[1] = I.ay; } blend(g, a); try { s.draw(g, dt, view); } catch (e) { complain('Stage.draw', e); } restore(g); }
let lastIn = null;
function hud(dt) { const u = window.UI; if (u && u.hud) try { u.hud(g, run, dt, In.device); } catch (e) { complain('UI.hud', e); } }
function simulate(real) {
  if (stopBank < .12) stopBank = Math.min(.12, stopBank + real * .14); if (slowRest > 0) slowRest -= real; let k = speed; if (stop > 0) { stop -= real; k = 0; } else if (slow > 0) { slow -= real; k *= slow > .25 ? slowK : slowK + (1 - slowK) * (1 - Math.max(0, slow) / .25); }
  const dt = real * k; acc += dt; const inputs = In.read(g); lastIn = inputs[0]; let n = 0; const most = Math.ceil(6 * Math.max(1, speed));
  while (acc >= STEP && n < most && !g.over) { acc -= STEP; n++; remember(g); if (bot) { for (let i = 0; i < g.heroes.length; i++) botInputs[i] = g.brain(g.heroes[i], STEP); botInputs.length = g.heroes.length; } g.tick(STEP, bot ? botInputs : inputs); if (god) for (const h of g.heroes) { if (h.hp > 0) h.hp = h.max; h.t.lives = Math.max(h.t.lives, 3); } if (In.ticked) In.ticked(g); mark(g, false); if (g.ev.length > 340) flush(); }
  if (acc > STEP) acc = 0; flush(); if (lesson) teach(real, inputs); draw(dt, clamp(acc / STEP, 0, 1)); hud(dt); music(); if (g.over) { go('outro'); }
}
const quiet = [];
function flush() { // Sound hears every frame, also a quiet one. Effects leave out the numbers when they are switched off
  const ev = g.ev; call('Sound', 'events', ev, g); if (!ev.length) return; let l = ev; if (!opts.numbers) { l = quiet; l.length = 0; for (let i = 0; i < ev.length; i++) if (ev[i][0] !== 'dmg') l.push(ev[i]); }
  call('FX', 'events', l, g); call('UI', 'events', ev, g); react(ev); ev.length = 0;
}
/* ---- the loop ---- */
let lookAt = null; const lookIds = [];
const pickData = { ids: party, i: 0, act: 0 }, rowData = { act: 0 }, endData = { won: false }, none = {};
function show(dt) { // which small scene stands behind each screen
  const s = window.Stage; if (!s || !s.show) return; let k = 'title', d = none; const act = run && run.route && run.route[run.stop] ? run.route[run.stop].act : 0; const at = between && from === 'pause' && (mode === 'pause' || mode === 'settings' || mode === 'how') ? between : mode; if (mode === 'party' || mode === 'confirm') { k = 'pick'; pickData.ids = party; pickData.i = 0; pickData.act = 0; pickData.run = null; if (lookAt && lookAt !== party[0]) { lookIds.length = 0; lookIds.push(lookAt); for (let i = 1; i < 4; i++) lookIds.push(party[i] === lookAt ? party[0] : party[i]); pickData.ids = lookIds; } d = pickData; } else if ((at === 'pick' || at === 'deal') && run) { k = 'pick'; if (pickData.run !== run) { pickData.run = run; pickData.team = run.team.map(t => t.id); } pickData.ids = pickData.team; pickData.i = who; pickData.act = act; d = pickData; } else if (at === 'market' || at === 'doors' || at === 'poster' || at === 'result') { k = 'market'; rowData.act = act; d = rowData; } else if (mode === 'end') { k = 'end'; endData.won = !!(ended && ended.won); d = endData; }
  try { s.show(k, d, dt); } catch (e) { complain('Stage.show', e); }
}
function frame(t) {
  requestAnimationFrame(frame); let real = (t - last) / 1000; last = t; if (document.hidden || !(real > 0)) return; fps += (1 / Math.max(real, .001) - fps) * .06; real = Math.min(real, .1); clock += real; frames++;
  try {
    if (mode === 'play') simulate(real);
    else if (mode === 'intro') { draw(real, 1); hud(real); if (clock > INTRO || bot && clock > .3) play(); }
    else if (mode === 'outro') { draw(real * .5, 1); hud(real); if (clock > (g.over === 'lost' ? 1.3 : .35)) done(); }
    else if (g && (mode === 'pause' || from === 'pause' && (mode === 'settings' || mode === 'how') || mode === 'result')) { draw(mode === 'result' ? real : 0, 1); if (In.idle) In.idle(); }
    else { show(real); if (In.idle) In.idle(); }
  } catch (e) { complain('loop', e); }
  if (touring) tour(real);
}
/* ---- devices and the window ---- */
In.on = (what, v) => {
  if (what === 'any') { call('Sound', 'wake'); if (mode === 'intro' && clock > .35) play(); return; } if (what === 'deny') return void (sound('deny'), call('UI', 'deny', v.slot, v.why, v.i)); if (what === 'focus') return void sound('hover'); if (what === 'lost') { if (mode === 'play') pause(); return; }
  if (what === 'devices') { if (mode === 'party') parties(); return; }
  if (what === 'mode') { if (g && (mode === 'play' || mode === 'intro')) call('UI', 'hudBuild', g, run, opts, In.binds, In.device); return; }
  if (what === 'back') { if (mode === 'play') pause(); else if (mode === 'intro') play(); else if (BETWEEN.includes(mode)) pause(); else if (mode === 'pause') resumeRoom(); else if (mode === 'confirm') parties(); else if (mode === 'how' || mode === 'settings') back(); else if (mode === 'party' || mode === 'workshop') title(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && !touring && (mode === 'play' || mode === 'intro')) pause(); call('Sound', 'pause', document.hidden || (g || between) && (mode === 'pause' || from === 'pause' && (mode === 'how' || mode === 'settings'))); if (!document.hidden) last = performance.now(); }); addEventListener('blur', () => { if (!bot && (mode === 'play' || mode === 'intro')) pause(); }); addEventListener('resize', () => call('Stage', 'size')); addEventListener('orientationchange', () => setTimeout(() => call('Stage', 'size'), 250));
/* ---- test hooks ---- */
let tours = null; function tour(real) { // plays the menus too
  tourT += real; if (tourT < .15 / Math.min(speed, 4)) return; tourT = 0; const p = n => Math.floor(Math.random() * n); if (mode === 'pick') act('take', p(offers.length)); else if (mode === 'deal') act(p(2) ? 'yes' : 'no'); else if (mode === 'market') { for (let i = 0; i < 6; i++) act('buy', i); if (mode === 'market') act('next'); } else if (mode === 'doors') act('door', p(offers.length)); else if (mode === 'poster') act('enter'); else if (mode === 'result') { tours && tours.push([run.stop, g.S.obj || g.S.boss, g.stars, Math.round(g.t)]); act('next'); } else if (mode === 'end') touring = false; }
window.__fair = {
  get mode() { return mode; }, get room() { return g; }, get run() { return run; }, get me() { return me; }, get opts() { return opts; }, get todo() { return todo; }, get offers() { return offers; }, get fps() { return fps; }, get frames() { return frames; }, get log() { return tours; }, get ended() { return ended; }, get slow() { return { stop, slow, slowK }; }, get s() { return { mode, g, run, todo, me }; }, act,
  start(what = 0, o = {}) { // start(5), start('claw'), start('bells'), start('derby', { team, diff, seed, rule, hard, bonus, humans, auto })
    if (o.auto !== undefined) bot = !!o.auto; humans = o.humans || 1; run = F.newRun(o.seed || 7, o.team ? readParty([...o.team.filter(k => heroIds.includes(k)).filter(has), ...party]) : party, humans, o.diff || 0, o.up || {}); if (o.team && o.team.every(k => heroIds.includes(k)) && o.team.length === 4) run.team.forEach((t, i) => { t.id = o.team[i]; });
    let n = typeof what === 'number' ? clamp(what, 0, run.route.length - 1) : -1; if (n < 0) { const B = F.BOSSES[what], a = o.act ?? (B ? B.act : 0); if (B) { n = what === 'owner' ? 14 : [3, 8, 13][a]; run.route[n] = { ...run.route[n], act: a, kind: 'boss', boss: what }; } else if (what in F.SIDE) { n = a ? 9 : 4; run.route[n] = { act: a, kind: 'side', obj: what, bonus: [] }; } else if (what in F.OBJ) { n = o.stop ?? [1, 6, 11][a]; run.route[n] = { act: a, kind: 'room', obj: what, bonus: [] }; } else return false; }
    run.stop = n; const s = run.route[n]; for (const k of ['rule', 'hard', 'bonus', 'prize']) if (o[k] !== undefined) s[k] = o[k]; todo = []; enter(); return true; },
  auto(on = true) { bot = !!on; return bot; }, god(on = true) { god = !!on; }, speed(n = 1) { speed = clamp(+n || 1, .05, 40); }, tour(o = {}) { bot = true; touring = true; tours = []; if (o.speed) this.speed(o.speed); if (o.god) god = true; humans = 1; diff = clamp(o.diff || 0, 0, 99); begin(o); }, win() { if (g && !g.over) { g.stars = g.stars || 2; g.over = 'won'; } }, lose() { if (g && !g.over) { g.over = 'lost'; g.why = 'Test.'; } }, readRun, pause: () => pause() };
window.Game = { act, pause: () => pause(), get mode() { return mode; }, opts };
/* ---- start ---- */
function boot() {
  const cv = document.getElementById('cv') || document.querySelector('canvas'), over = document.getElementById('over') || document.getElementById('overlay') || document.querySelectorAll('canvas')[1] || null; In.init(cv); let lit = false; const x = window.FX, own = x && x.init; if (own) x.init = (...a) => { lit = true; x.init = own; return own.apply(x, a); }; const u = window.UI; if (u) { call('UI', 'init', { canvas: 'cv', overlay: over && over.id }); u.on = act; }
  const st = window.Stage, good = call('Stage', 'init', cv, over); if (st && (good === false || !st.scene)) { mode = 'nogl'; return screen('nogl', { text: 'This game needs 3D graphics. Turn on hardware acceleration or try another browser.' }); }
  if (st) st.onLost = () => { if (mode === 'play' || mode === 'intro') pause(); }; if (!lit && window.Stage && Stage.scene) call('FX', 'init', Stage.scene, { level: opts.quality === 'auto' ? 2 : opts.quality });
  apply(); call('Stage', 'size'); title(); last = performance.now(); requestAnimationFrame(frame);
}
boot();
})();
