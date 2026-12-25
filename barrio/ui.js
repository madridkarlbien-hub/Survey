// The Monster Next Door 2: every screen, the notebook, speech and notices. Shows state, never changes it.
// Author: Karl Bien Madrid
/* ============================================================================================
HOW TO USE
  UI.init(root, act)        root = #ui. act(name, data) is the only way UI talks to Game.
                            Acts marked T are Town.act names with Town.act data: pass them straight through. The others are for Game.
  UI.screen(name, data)     draw a screen. Same name again = redraw in place (focus and scroll are kept): do it after every act that changed the view. null = nothing but the scene
                            data = {view, ...extras below}. view = Town.view(run), untouched.
                            Extras for every screen (Game keeps them in the save): pencil = {'person|creature': 'maybe'|'no'|'yes'} (UI also keeps lies there: 'person|lie:road'), texts = {person: 'my own line'}
  UI.hud(view, dt)          every frame at the door: oil, tool uses. Cheap, changes only what changed
  UI.event(e, view)         every logic event, as it is shown. UI draws the stamps and short notices. It does NOT speak: Game calls UI.say for 'say', 'tell', 'answer'
  UI.say(who, text, opts)   -> Promise, done when the line has been read. who = person id, 'you', or null (the narrator). Lines queue. UI.say(null, null) clears them all
                            opts: {slow, hold: ms after the last letter, stay: true (until the next line), letter: fn(char) called as letters appear}
  UI.hurry()                true if a line was up: it is now complete (first call) or gone (second). Input calls it for Space, Enter and a click on nothing
  UI.saying()               true while a line is up
  UI.inspect(part)          door: the player clicked the visitor. part = a SIGNS 'where' ('eyes', 'hands', 'shadow'...) or a list of them. Opens a slip beside the visitor:
                            the marks one may see on that part, to tick or to ask about. Nothing to list = false
  UI.pick(hit)              any screen: what Stage.pick returned, after a click on the scene without a tool in hand. Visitor = UI.inspect(part), evidence = sends find,
                            guest = a name over them (dusk) or chosen for a move (rooms), room = placed there or shown
  UI.teach(text | null)     the coaching line. Stays until null
  UI.note(text, kind)       a short notice. kind: 'bad' | undefined
  UI.ask({text, yes, no})   -> Promise<boolean>, a question on top of anything
  UI.stamp(kind)            a rubber stamp: 'in' | 'away' | 'accused' | any words. -> Promise, 900 ms. UI.event already does it for enter, refused and accused
  UI.card({head, text, small, night})  -> Promise, a line on black between phases ("The second night"). Tap or key hurries it
  UI.book(on, {view, pencil, texts, tab, who, creature})   the notebook, over any screen. tab: 'people' | 'creatures' | 'grid' | 'nights'. While it is open UI.screen refreshes it too
  UI.over(px, py)           true when that point is on the interface, so Input leaves it alone
  UI.room()                 -> {x, y, w, h} the free part of the page in px. Keep the subject inside it
  UI.safe()                 -> {t, b, l, r} the pixels the interface covers, for Stage.safe
  UI.back()                 what Escape should do. -> true if UI used it (closed a question, a slip, the notebook). Otherwise Game puts the tool down, or opens settings
  UI.fit({large, calm, captions})   large text, softer motion, captions. From opts
  Captions                  UI sets Sound.heard itself and shows what can only be heard. If the sound never starts, it reads the same clue from the view
  UI.now, UI.data, UI.open  current screen name, its data, true while the notebook is open
  UI reads by itself: Town (tables, lesson, score), People.portrait, Icons, Sound.ui(name): hover tap open close page pen stamp deny pick go
KEYS         UI handles Tab, Enter, Space and arrows inside its own controls. Labels shown: Q E = questions (Input 'ask1' 'ask2'; UI.key(id) runs any of
             'in' 'out' 'ask1' 'ask2' 'ask3' 'ask4' 'book' and UI.digit(n) the n-th tool, choice or room, so Game may just forward them) · 1-9 tools · F let in · X turn away · N notebook
ANY SCREEN   menu (settings on top) · book {on} (Game answers with UI.book) · pencil {who, creature, v: null|'maybe'|'no'|'yes'} · text {who, text} · note {who, sign, v} T
SCREENS, their extras, and the acts each one sends. Missing data is fine: that part is left out.
  title     {canGo, night, best}                       go (continue) · new (open level) · unlocks · settings · how
  level     {have: [UNLOCKS ids], last: level id, daily: {date: 'YYYY-MM-DD', done, twist: TWISTS id}}
              start {level, daily: bool, twist, heirloom} (twist and heirloom only when unlocked and chosen, else null) · back
  dusk      {view}      prep {id, who?} T · accuse {who, bundle?} T (after the seal is held down) · door T · peek {who} (a guest was chosen: light them, or null)
  door      {view, held: tool id | null}
              hold {id | null} take in hand or put down · tool {id} T (the button of the held tool pressed again. A click on the visitor with a tool in hand is Game's)
              ask {q, sign?} T · mark {sign, on} T · admit T · bundle T · refuse T
  rooms     {view}      place {who, room} T · auto T · sleep T · over {room | null} (a guest is dragged over that room: light it)
  night     {view}      reads view.scene. choose {id} T
  morning   {view, room: id shown now}      look {room} (show that room) · find {id} T · rest T. Evidence in the room is found by clicking the scene
  last      {view}      the seventh night, reads view.siege. ward {id} T
  end       {view, pencil, run, lesson?, score?, fresh: [UNLOCKS ids]}     lesson and score default to Town.lesson(run), Town.score(run)
              show {person, creature, sign} (Stage shows that missed mark again, then send UI.screen('end') again) · new · title
  unlocks   {have: [ids]}     back
  settings  {opts, inRun}     k: music sfx voice (0-1), quality ('auto' 0 1 2), large calm hints captions (bool, captions defaults to on)      set {k, v} · how · wipe · title (only inRun: leave, the run stays saved) · back
  how       {}                back
============================================================================================ */
(function () {
'use strict';
const T = window.Town || {}, I = window.Icons, $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ico = (id, t) => I ? I.get(id, t) : '';
const by = k => { const m = Object.create(null); for (const x of T[k] || []) m[x.id] = x; return m; }, P = by('PEOPLE'), C = by('CREATURES'), SG = by('SIGNS'), TL = by('TOOLS'), RM = by('ROOMS'), PR = by('PREPS'), WD = by('WARDS'), QN = by('QUESTIONS'), RD = by('ROADS');
const calmQ = matchMedia('(prefers-reduced-motion: reduce)'), sfx = k => { try { window.Sound && Sound.ui && Sound.ui(k); } catch (e) {} };
const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'], NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four'], word = n => NUM[n] || n, cap = s => s.charAt(0).toUpperCase() + s.slice(1), many = (n, a, b = a + 's') => `${word(n)} ${n === 1 ? a : b}`;
const nick = id => { const n = (P[id] || {}).name || id || '', q = /"([^"]+)"/.exec(n); return q ? q[1] : /^Padre /.test(n) ? n.split(' ').slice(0, 2).join(' ') : n.split(' ')[0]; }, full = id => ((P[id] || {}).name || id || '').replace(/"([^"]+)"/, '“$1”');
const put = o => `'${JSON.stringify(o).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;')}'`, A = (a, v) => ` data-a="${a}"${v === undefined ? '' : ' data-v=' + put(v)}`;
const PART = { eyes: 'the eyes', mouth: 'the mouth', shadow: 'the shadow', sound: 'what you hear', waist: 'the waist', skin: 'the skin', bundle: 'the bundle', legs: 'the legs', neck: 'the neck', clothes: 'the clothes', hands: 'the hands', dark: 'the dark behind', smoke: 'the breath', breath: 'the breath', lamp: 'your lamp', feet: 'the feet', head: 'the head', pocket: 'the pocket', fingers: 'the fingers', sleeves: 'the sleeves', belt: 'the belt', mirror: 'the mirror', tool: 'the tool', face: 'the face' };
const NEAR = { face: ['eyes', 'mouth', 'skin'], breath: ['breath', 'smoke', 'mouth'], smoke: ['smoke', 'breath'], belt: ['belt', 'waist', 'pocket'], waist: ['waist', 'belt', 'pocket'], pocket: ['pocket', 'belt'], hands: ['hands', 'fingers', 'sleeves', 'skin'], fingers: ['fingers', 'hands'], sleeves: ['sleeves', 'clothes'], legs: ['legs', 'feet', 'clothes'], feet: ['feet', 'legs'], neck: ['neck', 'skin'], head: ['head', 'neck'] };
let root, on = () => {}, scr, layer = {}, now = null, D = {}, B = null, lastKey = false, opts = {}, sel = null;
const act = (a, v) => { try { on(a, v === undefined ? {} : v); } catch (e) { console.error('The Monster Next Door 2, ' + a, e); } }, V = () => D.view || {};
const el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; }, isCalm = () => opts.calm || calmQ.matches;

/* ---- portraits: painted one a frame, kept, and drawn at once the next time ---- */
const kept = new Map(), queue = []; let busy = 0;
const por = (id, cls = '', mood = 'calm', px = 160) => `<span class="por ${cls}" data-por="${esc(id)}|${mood}|${px}" aria-hidden="true">${ico('person')}</span>`;
function paint(r) { for (const e of $$('[data-por]', r)) { const k = e.dataset.por, c = kept.get(k); if (c) place(e, c); else if (window.People && People.portrait) queue.push([e, k]); } if (queue.length && !busy) busy = requestAnimationFrame(next); }
function place(e, src) { if (!src || src === 'none') return; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); e.replaceChildren(c); e.removeAttribute('data-por'); }
function next() { busy = 0; let j; while ((j = queue.shift()) && !j[0].isConnected); if (!j) return; const [e, k] = j; if (!kept.has(k)) { const [id, mood, px] = k.split('|'); let c = 'none'; try { c = People.portrait(P[id] || { id }, +px, mood) || 'none'; } catch (x) {} if (c !== 'none') kept.set(k, c); } place(e, kept.get(k)); if (queue.length) busy = requestAnimationFrame(next); }

/* ---- small parts ---- */
const btn = (t, a, v, cls = '', x = '') => `<button class="btn ${cls}" data-k="${esc(a + JSON.stringify(v ?? ''))}"${A(a, v)}${x}>${t}</button>`;
const round = (id, label, a, v, x = '') => `<button class="round" aria-label="${label}" title="${label}" data-k="r-${a}"${A(a, v)}${x}>${ico(id)}</button>`;
const corner = () => `<div class="tools2">${round('book', 'Notebook', 'book', { on: true }, ' data-key="book"')}${round('menu', 'Menu', 'menu')}</div>`;
const where = (h, sub = '', n, more = '') => `<div class="where">${n && I ? I.moon(n) : ''}<div><h2>${h}</h2>${sub ? `<p>${sub}</p>` : ''}${more ? `<p class="board">${more}</p>` : ''}${['dusk', 'door', 'morning', 'last'].includes(now) ? life(V()) : ''}</div></div>`;
const head = t => `<div class="head"><h2>${t}</h2>${round('close', 'Back', 'back')}</div>`;
const sheet = (html, w, cls = '') => `<div class="table"><section class="sheet ${cls}" data-s="sheet" style="--w:${w}px">${html}</section></div>`;
const roomOf = id => (V().rooms || []).find(r => (r.guests || []).includes(id))?.id || (V().guests || []).find(g => g.id === id)?.room || null, guestOf = id => (V().guests || []).find(g => g.id === id);
const life = v => v.hearts === undefined ? '' : `<span class="life" role="img" aria-label="${cap(many(v.hearts, 'candle'))} left">${Array.from({ length: Math.max(v.hearts, v.heartsMax || (T.LEVELS?.[v.level]?.hearts) || 3) }, (_, i) => `<i class="${i < v.hearts ? '' : 'no'}">${ico(i < v.hearts ? 'candle' : 'stub')}</i>`).join('')}</span>`;
const guestBtn = (g, a, v, sub) => `<button class="guest" data-k="g-${g.id}"${A(a, v)}>${por(g.id, g.hurt ? 'hurt' : '')}<span><b>${esc(nick(g.id))}</b><span>${sub}</span></span></button>`;

/* ---- the screens ---- */
const S = {
  title: d => `<div class="tpage"><h1><span>The Monster</span><span>Next Door <b>2</b></span></h1>${I.rule('flower')}<p>Seven nights of storm. One lamp. Look closely.</p><nav class="toc">
    ${d.canGo ? `<button data-k="go"${A('go')}>Continue<span>${d.night ? ORD[d.night].toLowerCase() + ' night' : ''}</span></button>` : ''}<button data-k="new"${A('new')}>New storm</button><button data-k="un"${A('unlocks')}>The chest</button><button data-k="how"${A('how')}>How to play</button><button data-k="set"${A('settings')}>Settings</button></nav></div>`,
  level(d) {
    const have = d.have || [], q = d.daily || {}, dt = q.date ? new Date(q.date + 'T12:00:00') : new Date(), L = T.LEVELS || {}, f = o => dt.toLocaleDateString('en-US', o), heir = Object.entries(T.HEIRLOOMS || {}).filter(([k]) => have.includes('heir:' + k)), tw = have.includes('twists') ? Object.entries(T.TWISTS || {}) : []; sel = sel || {};
    const pickRow = (k, name, list) => list.length ? `<div class="pickrow"><h3 class="h4">${name}</h3><div class="row">${[[null, { name: 'Nothing' }], ...list].map(([id, x]) => `<button class="opt" aria-pressed="${(sel[k] ?? null) === id}" data-k="${k + id}" title="${esc(x.text || '')}"${A('_sel', { [k]: id })}>${esc(x.name)}</button>`).join('')}</div></div>` : '';
    return sheet(head('How hard is the storm?') + `<div class="almanac"><div><div class="lev">${Object.entries(L).map(([id, l], i) => { const open = !l.locked || have.includes('level:' + id), u = (T.UNLOCKS || []).find(u => u.id === 'level:' + id); return `<button data-k="${id}"${open ? '' : ' disabled'}${A('start', { level: id, daily: false })}>${I.moon([1, 3, 5, 7][i] || 7)}<b>${esc(l.name)}</b><span>${esc(open ? l.text : u?.need || 'Locked')}</span><svg class="ico go">${ico(open ? 'next' : 'lock').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></button>`.replace('<svg class="ico go">', '<svg class="ico go" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">'); }).join('')}</div>${pickRow('heirloom', 'Take from the chest', heir)}${pickRow('twist', 'The weather', tw)}</div>
      <button class="leaf ${dt.getDay() ? '' : 'sun'}" data-k="daily"${A('start', { level: 'normal', daily: true })}><span class="top">${f({ month: 'long' })}</span><span class="num">${dt.getDate()}</span><span class="wd">${f({ weekday: 'long' })}</span><b>${q.done ? 'Played today' : 'Storm of the day'}</b><span class="small">${esc((T.TWISTS || {})[q.twist]?.name || 'The same for everyone')}</span></button></div>`, 940);
  },
  dusk(d) {
    const v = V(), g = v.guests || [], done = v.prep, can = g.length && !v.accused;
    return where(`${ORD[v.night] || ''} dusk`, esc(v.board?.text || ''), v.night) + corner() + `<div class="roof"><div class="guests ${g.length > 7 ? 'two' : ''}">${g.map(x => guestBtn(x, '_page', x.id, esc((RM[x.room] || {}).name || 'no room') + (x.hurt ? ', hurt' : ''))).join('')}</div></div>
    <div class="foot"><div class="preps"><p>${done ? 'It is done.' : 'Before dark, time for one thing'}</p><div>${(v.preps || []).map((id, i) => { const p = PR[id] || { name: id, text: '' }; return `<button class="prep ${done === id ? 'on' : ''}" data-n="${i + 1}" data-k="p-${id}"${done ? ' disabled' : ''}${A(p.who ? '_lock' : 'prep', { id })}>${ico(PIC[id] || id)}<b>${esc(p.name)}</b><span>${esc(p.text)}</span></button>`; }).join('')}</div></div>
    <div class="do"><button class="sealbtn" data-k="acc"${can ? '' : ' disabled'}${A('_accuse')}>${I.seal()}${v.accused ? 'Accused' : 'Accuse'}</button>${btn('Open the door', 'door', undefined, 'pri', ' data-key="in"')}</div></div>`;
  },
  door(d) {
    const v = V(), x = v.visitor || {}, asks = (x.ask || []).filter(q => q !== 'about' && !(x.asked || []).includes(q)), left = asksLeft(x), tools = (v.tools || []).filter(t => t.id !== 'lamp' && (t.uses || t.id !== 'tail')), marked = x.marked || [];
    return where(`${ORD[v.night] || ''} night`, x.count ? `Knock ${(x.index ?? 0) + 1} of ${x.count}${v.tale === null || v.tale === undefined ? '' : `. ${cap(word(v.tale))} tonight ${v.tale === 1 ? 'is' : 'are'} not a neighbor`}` : '', 0, esc(v.board?.text || '')) + corner() + (marked.length ? `<ul class="marks">${marked.map(s => `<li><button data-k="m-${s}"${A('_marked', { sign: s })}>${esc((SG[s] || {}).name || s)}</button></li>`).join('')}</ul>` : '') + `<div class="foot"><div class="shelf"><span class="oil" role="img" aria-label="Lamp oil"></span>${tools.map((t, i) => { const q = TL[t.id] || { name: t.id }; return `<button class="tool ${d.held === t.id ? 'on' : ''}" data-n="${i + 1}" data-k="t-${t.id}" aria-label="${esc(q.name)}, ${t.uses} left"${t.uses ? '' : ' disabled'} aria-pressed="${d.held === t.id}"${A(d.held === t.id ? 'tool' : 'hold', { id: t.id })}>${ico(t.id)}<small>${d.held === t.id ? 'Use' : t.uses}</small><span class="tip"><b>${esc(q.name)}</b>${esc(q.text || '')}</span></button>`; }).join('')}<button class="tool pen" data-k="pen" aria-label="Write down a mark"${A('_marks')}>${ico('pen')}<small>Note</small><span class="tip"><b>Write down a mark</b>Or click the place where you see it.</span></button></div>
    <div class="side"><div class="asks ${asks.length > 2 ? 'four' : ''}">${left > 0 ? asks.map((q, i) => `<button class="ask" data-key="ask${i + 1}" data-k="q-${q}"${A('ask', { q })}><span>${esc((QN[q] || {}).text || q)}</span></button>`).join('') : ''}</div>
    <div class="do">${btn(`Turn away <kbd>X</kbd>`, 'refuse', undefined, '', ' data-key="out"')}${x.bundle ? btn('Let in, not the bundle', 'bundle', undefined, 'bund') : ''}${btn(`Let in <kbd>F</kbd>`, 'admit', undefined, 'pri', ' data-key="in"')}</div></div></div>`;
  },
  rooms(d) {
    const v = V(), g = v.guests || [], w = g.filter(x => !roomOf(x.id)), all = !w.length;
    const tok = (x, sub) => `<button class="tok ${sel === x.id ? 'sel' : ''}" data-tok="${x.id}" data-k="k-${x.id}" aria-label="${esc(nick(x.id))}${sub ? ', ' + esc(sub) : ''}" aria-pressed="${sel === x.id}">${por(x.id, x.hurt ? 'hurt' : '')}<span><b>${esc(nick(x.id))}</b><span>${esc(sub)}</span></span></button>`;
    return where('Who sleeps where?', all ? 'Drag anyone to move them.' : 'Drag each guest to a room.', v.night) + corner() + `<div class="plan"><div class="wait sheet ${all ? 'empty' : ''}"><h3>${all ? 'Everyone has a bed' : 'Waiting in the hall'}</h3><div class="guests" data-s="wait">${w.map(x => tok(x, (P[x.id] || {}).job || '')).join('')}</div></div>
    <div class="house sheet" data-s="house">${(T.ROOMS || []).map((r, i) => { const inn = g.filter(x => roomOf(x.id) === r.id); return `<div class="rm r-${r.id} ${sel && P[sel] ? 'can' : ''} ${inn.length >= r.beds ? 'full' : ''}" data-room="${r.id}"><button class="nm" data-n="${i + 1}" data-k="rm-${r.id}" data-rb="${r.id}" aria-label="${esc(r.name)}, ${inn.length} of ${r.beds} beds taken">${ico(RPIC[r.id] || r.id)}<span>${esc(r.name)}</span><small>${inn.length}/${r.beds}</small></button><div class="in">${inn.map(x => tok(x, x.hurt ? 'hurt' : '')).join('')}</div></div>`; }).join('')}</div></div>
    <div class="foot"><p class="hintline" aria-live="polite">${roomHint()}</p><div class="do">${all ? '' : btn('Place them for me', 'auto')}${btn('Good night', 'sleep', undefined, 'pri', (all ? '' : ' disabled') + ' data-key="in"')}</div></div>`;
  },
  night(d) { const q = V().scene || {}; return q.text ? `<div class="choice"><p>${esc(q.text)}</p><div class="row">${(q.options || []).map((o, i) => { const [id, t] = Array.isArray(o) ? o : [o.id, o.text]; return btn(esc(t), 'choose', { id }, '', ` data-n="${i + 1}"`); }).join('')}</div></div>` : ''; },
  morning(d) {
    const v = V(), ev = (v.evidence || []).filter(e => e.night === undefined || e.night === v.night), found = ev.filter(e => e.found), used = [...new Set([...(v.guests || []).map(g => roomOf(g.id)).filter(Boolean), ...ev.map(e => e.room)])], rooms = (T.ROOMS || []).filter(r => used.includes(r.id));
    return where(`${ORD[v.night] || ''} morning`, esc(d.room ? (RM[d.room] || {}).name : ''), v.night) + corner() + (found.length ? `<aside class="found sheet" data-s="found"><h3>What the night left</h3><ul>${[...found].reverse().map(e => `<li class="${seen.has(e.id) ? '' : 'new'}">${ico(e.icon || e.kind)}<span>${esc(e.text)}</span></li>`).join('')}</ul></aside>` : '') +
      `<div class="foot"><div class="strip" data-s="strip" role="group" aria-label="Rooms">${rooms.map((r, i) => { const e = ev.filter(x => x.room === r.id), more = e.some(x => !x.found); return `<button class="rt ${d.room === r.id ? 'on' : ''}" data-n="${i + 1}" data-k="lk-${r.id}" aria-pressed="${d.room === r.id}"${A('look', { room: r.id })}>${ico(RPIC[r.id] || r.id)}<span>${esc(r.name)}</span>${more ? I.mark('maybe', i + 2) : ''}</button>`; }).join('')}</div><div class="do">${btn('On to dusk', 'rest', undefined, ev.some(e => !e.found) ? '' : 'pri', ' data-key="in"')}</div></div>`;
  },
  last(d) {
    const v = V(), s = v.siege; if (!s) return where('The seventh night', '', 7) + corner();
    return where('The seventh night', `${cap(many(Math.max(0, (s.n || 0) - (s.i ?? 0)), 'knock'))} to go`, 7) + corner() + `<div class="wards"><p>${esc(s.text || '')}${s.tells?.length ? `<br><i>${esc(s.tells.map(t => SG[t]?.name).filter(Boolean).join('. '))}.</i>` : ''}</p><div>${(s.options || []).map((id, i) => `<button class="prep" data-n="${i + 1}" data-k="w-${id}"${A('ward', { id })}>${ico(PIC[id] || id)}<b>${esc((WD[id] || TL[id] || {}).name || id)}</b></button>`).join('')}</div></div>`;
  },
  end(d) {
    const v = V(), run = d.run, safe = f => { try { return run && f ? f(run) : null; } catch (e) { return null; } }, sc = d.score || safe(T.score) || {}, ls = d.lesson || safe(T.lesson) || [], E = (T.ENDINGS || {})[v.ending || sc.ending] || { name: 'The storm is over', text: '' }, folk = Object.entries(v.folk || {}).filter(([, s]) => s !== 'unknown').sort((a, b) => (a[1] === 'house' ? 0 : 1) - (b[1] === 'house' ? 0 : 1));
    return sheet(`<div class="end2"><div><h2 class="endh">${esc(E.name)}</h2><p class="endp">${esc(E.text)}</p>${sc.came !== undefined ? `<p class="rank">${sc.rank ? `<b>${esc(sc.rank)}</b>` : ''}<span>${sc.saved ? cap(word(sc.saved)) : 'None'} of ${word(sc.came)} neighbors saw the dawn${sc.points !== undefined ? `, ${sc.points} points` : ''}.</span></p>` : ''}
      ${Object.entries(folk.reduce((o, [id, s]) => { const k = s === 'house' ? (sc.won ?? sc.saved) ? 'Saved' : 'In the house' : cap(FATE[s] || 'Gone'); (o[k] = o[k] || []).push(id); return o; }, {})).map(([k, l]) => `<div class="fate ${k === 'Saved' || k === 'In the house' ? '' : 'gone'}"><h4>${k}</h4><ul class="tally">${l.map(id => `<li><span>${esc(nick(id))}</span></li>`).join('')}</ul></div>`).join('')}${(d.fresh || []).map(id => (T.UNLOCKS || []).find(u => u.id === id)).filter(Boolean).map(u => `<p class="fresh">${ico('star')}<span>In the chest: <b>${esc(u.name)}</b></span></p>`).join('')}</div>
      <div><h3 class="missh">${ls.length ? 'What you missed' : 'You missed nothing'}</h3>${ls.map(m => { const id = m.person, s = (m.missed || [])[0]; return `<div class="miss">${por(id)}<div><b>${esc(nick(id))} was ${/^[aeiou]/i.test((C[m.creature] || {}).name || '') ? 'an' : 'a'} ${esc((C[m.creature] || {}).name || m.creature)}</b><p class="w">Night ${m.night}${s ? ', ' + (PART[SG[s]?.where] || '') : ''}</p><p>${esc((m.missed || []).map(x => SG[x]?.name).filter(Boolean).join(', ') || m.text || '')}</p></div>${s ? btn('Look again', 'show', { person: id, creature: m.creature, sign: s }) : ''}</div>`; }).join('')}</div></div><div class="row endrow">${btn('Another storm', 'new', undefined, 'pri')}${btn('Title', 'title')}</div>`, 1080, 'fin');
  },
  unlocks(d) { const h = d.have || []; return sheet(head('The chest') + `<ul class="keep">${(T.UNLOCKS || []).map(u => { const ok = h.includes(u.id), k = u.id.split(':')[1]; return `<li class="${ok ? '' : 'no'}">${ico(ok ? CHEST[k] || k || 'star' : 'lock')}<b>${esc(u.name)}</b><span>${esc(ok ? (T.HEIRLOOMS || {})[k]?.text || 'Yours.' : u.need)}</span></li>`; }).join('')}</ul>`, 900); },
  settings(d) {
    const o = d.opts || {}, bar = (k, n) => `<label for="s-${k}">${n}</label><span><input type="range" id="s-${k}" data-k="s-${k}" data-set="${k}" min="0" max="1" step=".05" value="${o[k] ?? .8}"></span>`, seg = (k, n, l, cur = o[k]) => `<span id="l-${k}">${n}</span><span><span class="seg" role="group" aria-labelledby="l-${k}">${l.map(([v, t]) => `<button aria-pressed="${String(cur) === String(v)}" data-k="${k + v}"${A('set', { k, v })}>${t}</button>`).join('')}</span></span>`, yn = (k, n, a = 'On', b = 'Off') => seg(k, n, [[true, a], [false, b]]);
    return sheet(head('Settings') + `<div class="set">${bar('music', 'Music')}${bar('sfx', 'Storm and house')}${bar('voice', 'Voices')}${yn('large', 'Text', 'Large', 'Normal')}${yn('calm', 'Shocks', 'Softer', 'Full')}${seg('captions', 'Captions', [[true, 'On'], [false, 'Off']], capsOn())}${yn('hints', 'Coaching')}${seg('quality', 'Picture', [['auto', 'Auto'], [0, 'Low'], [1, 'Middle'], [2, 'High']])}</div><div class="row setend">${btn('How to play', 'how')}${d.inRun ? btn('Leave to the title', 'title') : btn('Erase everything', '_wipe')}</div>`, 660);
  },
  how: () => sheet(head('How to play') + `<ul class="howl">${HOW.map(h => `<li>${ico(h[0])}<b>${h[1]}</b><span>${h[2]}</span></li>`).join('')}</ul><p class="keys">${[['Q E', 'ask'], ['1-9', 'tools'], ['F', 'let in'], ['X', 'turn away'], ['N', 'notebook'], ['Space', 'hurry'], ['Esc', 'back']].map(k => `<span><kbd>${k[0]}</kbd>${k[1]}</span>`).join('')}</p>`, 980)
};
const HOW = [['lamp', 'Look', 'Move the lamp. Every mark can be seen or heard. Press a mark to write it down.'], ['eyes', 'One mark is not proof', 'One odd thing is only a bad night. Two marks from one creature\'s page are proof. A few marks are enough alone.'], ['mouth', 'Ask', 'Two questions each. Check the answers in the notebook and against tonight\'s closed road. A lie counts as a mark.'], ['salt', 'Test', 'If a tool does nothing, cross out every creature it works on.'], ['bedroom', 'Place your guests', 'Those you let in stay. Nobody should sleep alone.'], ['claw', 'Read the morning', 'What the night left behind points at someone. At dusk you may accuse one guest.']];
const PIC = { inside: 'shirt', offer: 'food', candle: 'candle', lock: 'lock', ash: 'ash', pairs: 'eyes', broth: 'food', wick: 'lamp', search: 'store', tale: 'mouth', tawas: 'alum' }, RPIC = { hall: 'door', store: 'store', dining: 'dining', prayer: 'altar', east: 'bedroom', west: 'bedroom' }, CHEST = { lantern: 'lamp', almanac: 'book', cruel: 'claw', secrets: 'letter', book: 'book' }, FATE = { house: 'saved', turned: 'sent away', out: 'sent away', lost: 'lost', astray: 'led astray' };
const seen = new Set(), asksLeft = x => x.asksLeft ?? x.left ?? Math.max(0, (x.asks ?? 2) - (x.asked || []).length);
const roomHint = id => { const r = RM[id]; return r ? `<b>${esc(r.name)}.</b> ${esc(r.text)}` : ''; };

/* ---- drawing a screen: redraw in place keeps focus and scroll ---- */
function keep(r, f) { const a = document.activeElement, k = r.contains(a) ? a.dataset.k : null, sc = $$('[data-s]', r).map(e => [e.dataset.s, e.scrollLeft, e.scrollTop]); f(); for (const [s, x, y] of sc) { const e = $(`[data-s="${s}"]`, r); if (e) { e.scrollLeft = x; e.scrollTop = y; } } if (k) { const e = $$('[data-k]', r).find(e => e.dataset.k === k); if (e) e.focus({ preventScroll: true }); } }
function screen(name, data) {
  const same = name === now; D = data || {}; UI.now = now = name; UI.data = D; if (!same) { sel = null; closeSlip(); if (layer.tag) layer.tag.replaceChildren(); seenNow(); }
  if (!name || !S[name]) { scr.className = 'scr'; scr.innerHTML = ''; scr.dataset.name = ''; return; }
  keep(scr, () => { scr.className = 'scr ' + name + (same ? '' : ' in'); scr.innerHTML = S[name](D); }); if (same && name === 'morning') setTimeout(seenNow, 900); paint(scr); if (name === 'door') hud(V(), 0, true); foot();
  if (!same && lastKey) $('button:not(:disabled)', name === 'title' ? $('.toc', scr) : scr)?.focus({ preventScroll: true }); if (B) book(true, { ...B, ...D, view: D.view || B.view });
}
const seenNow = () => { for (const e of V().evidence || []) if (e.found) seen.add(e.id); };
function foot() { const f = $('.foot', scr), h = f ? innerHeight - f.getBoundingClientRect().top : $('.choice,.wards', scr) ? innerHeight - $('.choice,.wards', scr).getBoundingClientRect().top : innerHeight * .12; root.style.setProperty('--foot', Math.round(h) + 'px'); const w = $('.where', scr); if (w) root.style.setProperty('--head', Math.round(w.getBoundingClientRect().bottom) + 'px'); }
let oilWas = '';
function hud(v, dt, force) {
  if (now !== 'door') return; capDoor(v); const o = $('.oil', scr); if (!o) return; const k = v.oilMax ? Math.max(0, Math.min(1, v.oil / v.oilMax)) : 1, key = Math.round(k * 60) + ''; if (key === oilWas && !force) return; oilWas = key;
  if (!o.firstChild) o.innerHTML = '<svg viewBox="0 0 34 58" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><clipPath id="oilc"><path d="M6 27h22l4 22a5 5 0 0 1-5 6H7a5 5 0 0 1-5-6z"/></clipPath><g clip-path="url(#oilc)"><rect x="0" width="34" fill="currentColor" stroke="none"/></g><path d="M6 27h22l4 22a5 5 0 0 1-5 6H7a5 5 0 0 1-5-6zM12 27v-5h10v5M10 22h14"/><path class="fl" d="M17 3c5 6 6 9 5 12a5 5 0 0 1-10 0c-1-3 2-6 5-12z" fill="currentColor" stroke="none"/></svg>';
  const r = $('rect', o); r.setAttribute('y', 27 + 28 * (1 - k)); r.setAttribute('height', 28 * k); o.classList.toggle('low', k < .25); $('.fl', o).style.opacity = k > 0 ? 1 : 0; o.setAttribute('aria-label', `Lamp oil, ${Math.round(k * 100)} percent`);
}

/* ---- the slip: marks one may see on a part of the visitor ---- */
let slip = null;
function closeSlip() { if (slip) { slip.remove(); slip = null; return true; } return false; }
function inspect(part) {
  if (now !== 'door') return false; const x = V().visitor || {}, want = part === '*' ? null : [].concat(part).flatMap(p => NEAR[p] || [p]), list = (T.SIGNS || []).filter(s => !s.needs && s.where !== 'tool' && (s.where !== 'bundle' && s.id !== 'cry' || x.bundle) && (!want || want.includes(s.where)));
  closeSlip(); if (!list.length) return false; const marked = x.marked || [], groups = []; for (const s of list) { const g = groups.find(g => g[0] === s.where); g ? g[1].push(s) : groups.push([s.where, [s]]); }
  slip = el('slip sheet' + (want ? '' : ' all'), `<div class="sliph"><h3>${want ? cap(PART[[].concat(part)[0]] || 'Look') : 'What do you see?'}</h3>${round('close', 'Close', '_slip')}</div><div class="scroll" data-s="slip">${groups.map(([w, l]) => (want ? '' : `<h4>${cap(PART[w] || w)}</h4>`) + l.map(s => { const m = marked.includes(s.id); return `<div class="sr2"><button role="checkbox" aria-checked="${m}" data-k="sl-${s.id}"${A('_mark', { sign: s.id, on: !m })}><i class="bx">${m ? I.mark('yes', s.id.length) : ''}</i><span>${esc(s.name)}</span></button>${m && asksLeft(x) > 0 && !(x.asked || []).includes('about:' + s.id) ? `<button class="ask2" data-k="as-${s.id}"${A('_about', { sign: s.id })}>Ask</button>` : ''}</div>`; }).join('')).join('')}</div>`);
  slip.dataset.part = JSON.stringify(part); layer.top.append(slip); sfx('open'); if (lastKey) $('button[role=checkbox]', slip)?.focus(); return true;
}
function redoSlip() { if (!slip) return; const s = slip, k = document.activeElement?.dataset.k, st = $('.scroll', s).scrollTop, m = sfx; inspect(JSON.parse(s.dataset.part)); if (slip) { $('.scroll', slip).scrollTop = st; if (k) $$('[data-k]', slip).find(e => e.dataset.k === k)?.focus({ preventScroll: true }); } }

/* ---- the notebook ---- */
let fresh = null, want = null;
const rowsOf = v => { const a = []; if (v.visitor?.person && v.phase === 'door') a.push(v.visitor.person); for (const g of v.guests || []) if (!a.includes(g.id)) a.push(g.id); return a; };
const marksOf = (v, id) => { const o = {}; for (const s of guestOf2(v, id)?.marks || []) o[s] = 1; if (v.visitor?.person === id && v.phase === 'door') { for (const s of v.visitor.marked || []) o[s] = 1; } for (const [s, x] of Object.entries(v.grid?.[id] || {})) if (x) o[s] = x; else delete o[s]; return o; };
const guestOf2 = (v, id) => (v.guests || []).find(g => g.id === id), testsOf = (v, id) => ({ ...(guestOf2(v, id)?.tests || {}), ...(v.visitor?.person === id && v.phase === 'door' ? v.visitor.tests || {} : {}) }), liesOf = (v, id) => Object.entries(B?.pencil || D.pencil || {}).filter(([k, x]) => x === 'yes' && k.startsWith(id + '|lie:')).length;
const clearedBy = (v, id, c) => Object.entries(testsOf(v, id)).filter(([t, r]) => (r === 'none' || r === 'sneeze' || r === 'sting') && (TL[t]?.pages || []).includes(c)).map(([t]) => t);
const stateOf = (v, id) => { const s = v.folk?.[id], g = guestOf2(v, id); return v.visitor?.person === id && v.phase === 'door' ? 'at the door' : g ? `${g.room ? 'in the ' + (RM[g.room]?.name || '').toLowerCase() : 'in the house'}${g.hurt ? ', hurt' : ''}` : FATE[s] || ''; };
function book(o, d) {
  if (!o) { if (B) { B = null; UI.open = false; layer.book.replaceChildren(); scr.inert = false; sfx('close'); } return; }
  if (want) { d = { ...d, ...want }; want = null; } const was = B, v = d?.view || was?.view || V(), first = !was; if (!first && document.activeElement?.classList.contains('mine') && layer.book.contains(document.activeElement)) { B = { ...was, ...d }; return; }
  B = { tab: 'people', ...was, ...d, view: v }; UI.open = true; B.who = B.who || (v.phase === 'door' && v.visitor?.person) || (v.guests || [])[0]?.id || (T.PEOPLE || [{}])[0].id; B.creature = B.creature || (T.CREATURES || [{}])[0].id; if (first) { closeSlip(); B.detail = !!d?.who || !!d?.creature || v.phase === 'door' && !d?.tab; sfx('open'); }
  const tabs = [['people', 'Neighbors'], ['creatures', 'Creatures'], ['grid', 'Reason'], ['nights', 'Nights']], one = B.tab === 'grid' || B.tab === 'nights';
  keep(layer.book, () => { let w = $('.bookbg', layer.book); if (!w) { layer.book.replaceChildren(w = el('bookbg')); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Notebook'); } let nb = $('.nb', w); if (!nb) w.append(nb = el('nb')); nb.className = `nb ${one ? 'one' : ''} ${B.detail ? 'detail' : ''}`; nb.innerHTML = `<div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button class="tab" role="tab" aria-selected="${B.tab === k}" data-k="tab-${k}"${A('_tab', k)}>${t}</button>`).join('')}${round('close', 'Close the notebook', 'book', { on: false })}</div>` + BOOK[B.tab](v) + (one ? '' : '<div class="fold"></div>'); });
  scr.inert = true; paint(layer.book); if (first && lastKey) ($('.tab[aria-selected=true]', layer.book) || {}).focus?.({ preventScroll: true });
  const m = $('.mine', layer.book); if (m) m.onchange = () => { const t = m.value.trim(); (B.texts = { ...B.texts })[B.who] = t; act('text', { who: B.who, text: t }); };
}
const BOOK = {
  people(v) {
    const live = rowsOf(v), rest = (T.PEOPLE || []).map(p => p.id).filter(id => !live.includes(id)), s = B.who, p = P[s] || { name: '', tags: [] }, m = marksOf(v, s), g = guestOf2(v, s) || (v.visitor?.person === s ? v.visitor : null) || {}, ans = g.answers || [];
    const list = l => l.map(id => `<button aria-current="${id === s}" data-k="pp-${id}"${A('_who', id)}>${por(id, guestOf2(v, id)?.hurt ? 'hurt' : ['lost', 'astray'].includes(v.folk?.[id]) ? 'gone' : '')}<span><b>${esc(nick(id))}</b><span>${esc([P[id].job, stateOf(v, id)].filter(Boolean).join(', '))}</span></span></button>`).join('');
    const sg = Object.entries(m).filter(([k]) => SG[k]);
    return `<div class="page sheet plist" data-s="plist">${live.length ? `<h3 class="h4">Under your lamp</h3>${list(live)}` : ''}<h3 class="h4">The town</h3>${list(rest)}</div><div class="page sheet" data-s="who">
      <button class="btn backb"${A('_list')}>All neighbors</button><div class="dossier">${por(s, '', 'calm', 260)}<div><h3>${esc(full(s))}</h3><p>${esc(cap(p.job || ''))}, ${p.age}. ${esc((T.HOMES || {})[p.home] || '')}</p>${p.ability ? `<p><i>${esc((T.ABILITIES || {})[p.ability]?.name || '')}.</i> ${esc((T.ABILITIES || {})[p.ability]?.text || '')}</p>` : ''}</div></div>
      <dl class="facts"><dt>Habits</dt><dd>${(p.tags || []).map(t => esc((T.TAGS || {})[t] || t)).join('<br>')}</dd><dt>At home</dt><dd>${esc(p.family || '')}</dd><dt>Ties</dt><dd>${(p.ties || []).map(t => `<button class="link"${A('_who', t.who)}>${esc(nick(t.who))}</button>, ${esc(t.kind)}`).join('<br>')}</dd></dl>
      <h3 class="h4">What I saw</h3><ul class="lines">${sg.map(([k, x]) => `<li class="full ${x === 2 ? 'cut' : ''}"><button data-k="nt-${k}" aria-label="${esc(SG[k].name)}, ${x === 2 ? 'explained' : 'a mark'}"${A('_note', { who: s, sign: k, v: x === 1 ? 2 : 1 })}><span>${esc(SG[k].name)}</span></button><small>${esc((SG[k].pages || []).map(c => C[c]?.name).join(', '))}</small></li>`).join('') || '<li class="none">Nothing yet.</li>'}</ul>
      ${ans.length ? `<h3 class="h4">What they said</h3>${v.board?.text && ans.some(a => a.q === 'road') ? `<p class="small">On the board: ${esc(v.board.text)}</p>` : ''}<ul class="lines">${ans.map(a => { const k = a.q === 'about' ? a.sign : a.q, lie = (B.pencil || {})[s + '|lie:' + k] === 'yes'; return `<li class="full"><small class="q">${esc(a.q === 'about' ? SG[a.sign]?.name || '' : QN[a.q]?.text || a.q)}</small><span class="${lie ? 'lied' : ''}">${esc(a.text)}</span> <button class="liebtn" aria-pressed="${lie}" data-k="li-${k}"${A('_lie', s + '|lie:' + k)}>${lie ? 'A lie' : 'Mark as a lie'}</button></li>`; }).join('')}</ul>` : ''}
      <label class="h4 lab" for="mine">My own words</label><textarea class="mine" id="mine" data-k="mine" maxlength="140" spellcheck="false">${esc((B.texts || {})[s] || '')}</textarea></div>`;
  },
  creatures(v) {
    const s = B.creature, c = C[s] || {}, signs = (T.SIGNS || []).filter(x => !x.needs && (x.pages || []).includes(s));
    return `<div class="page sheet" data-s="clist"><div class="cgrid">${(T.CREATURES || []).map(x => `<button aria-current="${x.id === s}" data-k="cr-${x.id}"${A('_creature', x.id)}>${ico(x.id)}<span>${esc(x.name)}</span></button>`).join('')}</div><h3 class="h4">The rule of proof</h3><ul class="proof"><li>One mark that no person ever has.</li><li>Or two marks from the same page.</li><li>Or one mark and one lie.</li></ul></div>
      <div class="page sheet" data-s="cpage"><button class="btn backb"${A('_list')}>All creatures</button><div class="prayer">${I.big(s)}<h3>${esc(c.name)}</h3><p>${esc(c.what || '')}</p>${I.rule('flower')}<dl><dt>Marks</dt><dd><ul>${signs.map(x => `<li class="${x.sure ? 'sure' : ''}"><span><b>${esc(x.name)}</b>${x.sure ? ' <em>No person has this.</em>' : ''}<br>${esc(x.how)}</span></li>`).join('')}</ul></dd><dt>Fears</dt><dd class="weak">${(c.weak || []).map(t => `<span>${ico(t === 'tawas' ? 'alum' : t)}${esc(TL[t]?.name || t)}</span>`).join('')}</dd><dt>At night</dt><dd>${esc(c.hunts || '')}</dd><dt>It is said</dt><dd>${esc(c.lore || '')}</dd><dt>Elsewhere</dt><dd>${esc(c.differs || '')}</dd></dl></div></div>`;
  },
  grid(v) {
    const rows = rowsOf(v), cs = T.CREATURES || [], pen = B.pencil || {}, br = B.brush || null;
    return `<div class="page sheet gpage"><div class="gwrap"><div class="gbar" role="group" aria-label="Pencil">${[['maybe', 'Possible'], ['no', 'Ruled out'], ['yes', 'Certain']].map(([k, t], i) => `<button class="brush" aria-pressed="${br === k}" data-k="br-${k}"${A('_brush', k)}>${I.mark(k, 3)}${t}</button>`).join('')}<span class="sp"></span>${round('undo', 'Undo', '_undo', undefined, undo.length ? '' : ' disabled')}</div>
      ${rows.length ? `<div class="gscroll ${br ? 'brushon' : ''}" data-s="grid"><table class="dg" role="grid" aria-label="Who is what"><thead><tr><th><span class="sr">Person</span></th>${cs.map(c => `<th scope="col" data-col="${c.id}"><button class="c" data-k="gc-${c.id}"${A('_creature', c.id)}>${ico(c.id)}${esc(c.name)}</button></th>`).join('')}</tr></thead><tbody>${rows.map((id, y) => { const m = marksOf(v, id), lies = liesOf(v, id), sure = cs.some(c => pen[id + '|' + c.id] === 'yes'), clean = cs.every(c => pen[id + '|' + c.id] === 'no');
        return `<tr data-row="${id}" class="${sure ? 'sure' : ''} ${clean ? 'clean' : ''}"><th scope="row"><button class="r" data-k="gr-${id}"${A('_who', id)}>${por(id, guestOf2(v, id)?.hurt ? 'hurt' : '')}<span><b>${esc(nick(id))}</b><span>${clean ? 'A neighbor' : lies ? cap(many(lies, 'lie')) : esc(cap(stateOf(v, id).replace(/^in the /, '')))}</span></span></button></th>${cs.map((c, x) => { const k = id + '|' + c.id, p = pen[k] || '', n = Object.entries(m).filter(([s, q]) => q === 1 && (SG[s]?.pages || []).includes(c.id)).length, t = clearedBy(v, id, c.id); return `<td data-col="${c.id}"><button class="cell" data-cell="${k}" data-k="ce-${k}" tabindex="${(B.at || rows[0] + '|' + cs[0].id) === k ? 0 : -1}" aria-label="${esc(nick(id))}, ${esc(c.name)}: ${WORD[p] || 'empty'}${n ? ', ' + many(n, 'mark') : ''}">${p ? I.mark(p, y * 9 + x + 1).replace('class="mk', `class="${fresh && fresh.k === k && performance.now() - fresh.t < 400 ? 'ink-in ' : ''}mk`) : ''}${n ? `<span class="tl">${'<i></i>'.repeat(Math.min(n, 4))}</span>` : ''}${t.length ? `<span class="tt">${ico(t[0] === 'tawas' ? 'alum' : t[0])}</span>` : ''}</button></td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div><p class="ghint" aria-live="polite">${B.hint || 'Small strokes are the marks you wrote down. A small tool means it did nothing.'}</p>` : '<p class="ghint">Nobody is in the house yet.</p>'}</div></div>`;
  },
  nights(v) {
    const ev = (v.evidence || []).filter(e => e.found), log = v.log || [], ns = [...new Set([...log.map(l => l.night), ...ev.map(e => e.night)])].filter(n => n !== undefined).sort((a, b) => b - a);
    return `<div class="page sheet" data-s="nights">${v.board?.text ? `<h3 class="h4">On the board tonight</h3><ul class="lines"><li class="full">${esc(v.board.text)}</li></ul>` : ''}${ns.map(n => { const x = (v.cases || []).find(c => c.night === n); return `<h3 class="nh">${n ? ORD[n] + ' night' : 'Before the storm'}</h3>${x ? `<p class="case">${x.victims?.length ? x.victims.map(q => `${esc(nick(q.id))}: ${esc(HOWS[q.how] || q.how)}`).join('. ') + '.' : ''}${x.open === false ? ' <i>Settled.</i>' : ''}</p>` : ''}<ul class="lines">${ev.filter(e => e.night === n).map(e => `<li class="ev">${ico(e.icon || e.kind)}${esc(e.text)} <small>${esc(RM[e.room]?.name || '')}</small></li>`).join('')}${log.filter(l => l.night === n).map(l => `<li class="full">${esc(l.text)}</li>`).join('')}</ul>`; }).join('') || '<p class="ghint">The first page is still empty.</p>'}</div>`;
  }
};
const HOWS = { hurt: 'hurt', lost: 'gone', astray: 'led astray' }, WORD = { maybe: 'possible', no: 'ruled out', yes: 'certain' }, undo = [];
function pencil(k, v, quiet) { const o = (B.pencil || {})[k] || null; if (o === (v || null)) return; if (!quiet) undo.push([k, o]); B.pencil = { ...B.pencil }; if (v) B.pencil[k] = v; else delete B.pencil[k]; if (D.pencil || D.view) D.pencil = B.pencil; fresh = { k, t: performance.now() }; const [who, creature] = k.split('|'); sfx('pen'); book(true, { pencil: B.pencil, at: k }); act('pencil', { who, creature, v: v || null }); }
const cycle = v => ({ '': 'maybe', maybe: 'no', no: 'yes', yes: null })[v || ''];
function hint(k) { if (!k || !B) return; const [w, c] = k.split('|'), v = B.view, m = Object.entries(marksOf(v, w)).filter(([s, q]) => q === 1 && (SG[s]?.pages || []).includes(c)).map(([s]) => SG[s].name.toLowerCase()), t = clearedBy(v, w, c).map(t => TL[t].name.toLowerCase()); B.hint = `${esc(nick(w))}, ${esc(C[c]?.name || '')}: ${m.length ? esc(m.join(', ')) : 'no marks'}${liesOf(v, w) ? ', ' + many(liesOf(v, w), 'lie') : ''}${t.length ? `. ${esc(cap(t.join(', ')))} did nothing` : ''}.`; const h = $('.ghint', layer.book); if (h) h.innerHTML = B.hint; $$('.dg .lit', layer.book).forEach(e => e.classList.remove('lit')); $(`tr[data-row="${w}"]`, layer.book)?.classList.add('lit'); $$(`[data-col="${c}"]`, layer.book).forEach(e => e.classList.add('lit')); }

/* ---- speech, at reading speed ---- */
const lines = []; let cur = null, sayRaf = 0, box = null;
function say(who, text, o = {}) {
  if (text === null || text === undefined) { for (const l of lines.splice(0)) l.done(); if (cur) endSay(); return Promise.resolve(); }
  return new Promise(done => { if (cur && cur.stay && cur.n >= cur.text.length) endSay(); lines.push({ who, text: String(text), ...o, done }); if (!cur) startSay(); });
}
function startSay() {
  cur = lines.shift() || null; if (!cur) { box.replaceChildren(); return; } const w = cur.who, name = w && w !== 'you' ? nick(w) : ''; cur.n = 0; cur.t = 0; cur.last = 0;
  const e = el('say ' + (w === 'you' ? 'you' : w ? '' : 'narr'), `${name ? `<small>${esc(name)}</small>` : ''}<p aria-hidden="true"><span></span><span></span></p><span class="sr" role="status">${esc((name ? name + ': ' : '') + cur.text)}</span>`); box.replaceChildren(e); cur.a = e.querySelector('p').children[0]; cur.b = e.querySelector('p').children[1]; cur.b.textContent = cur.text; if (isCalm()) { cur.n = cur.text.length; showSay(); } if (!sayRaf) sayRaf = requestAnimationFrame(tickSay);
}
const showSay = () => { cur.a.textContent = cur.text.slice(0, cur.n); cur.b.textContent = cur.text.slice(cur.n); };
function tickSay(t) {
  sayRaf = 0; if (!cur) return; const dt = cur.last ? Math.min(100, t - cur.last) : 16; cur.last = t; cur.t += dt;
  if (cur.n < cur.text.length) { let ch = cur.text[cur.n - 1], w = /[.!?]/.test(ch || '') ? 300 : /[,;:]/.test(ch || '') ? 140 : cur.slow ? 55 : 30, moved = false; while (cur.n < cur.text.length && cur.t >= w) { cur.t -= w; cur.n++; moved = true; ch = cur.text[cur.n - 1]; try { cur.letter && cur.letter(ch); } catch (e) {} w = /[.!?]/.test(ch) ? 300 : /[,;:]/.test(ch) ? 140 : cur.slow ? 55 : 30; } if (moved) showSay(); if (cur.n >= cur.text.length) cur.t = 0; }
  else if (!cur.stay && cur.t > (cur.hold ?? 1100 + cur.text.length * 26)) return endSay(); else if (cur.stay && !cur.told) { cur.told = true; cur.done(); if (lines.length) return endSay(); }
  sayRaf = requestAnimationFrame(tickSay);
}
function endSay() { const c = cur; cur = null; cancelAnimationFrame(sayRaf); sayRaf = 0; box.replaceChildren(); if (c) c.done(); if (!cur && lines.length) startSay(); }
function hurry() { if (!cur) return false; if (cur.n < cur.text.length) { cur.n = cur.text.length; cur.t = 0; showSay(); } else endSay(); return true; }

/* ---- captions: what can only be heard, in words. Sound tells us; without sound we read the same clue from the view ---- */
const NOISE = { steps: 'Steps', flap: 'Wings', cry: 'Crying', hoof: 'Hooves', smoke: 'Slow breath, a crackle', cold: 'Thin ringing, then weeping', mutter: 'Muttering', scratch: 'Scratching', door: 'A door', quiet: 'Everything goes quiet' };
let capT = 0, capAt = {}, capWho = null, capLive = 0;
const capsOn = () => { if (typeof opts.captions === 'boolean') return opts.captions; try { return localStorage.getItem('barrio:captions') !== 'off'; } catch (e) { return capsOn.v !== false; } };
function heard(id, text) { if (id) capAt[id] = performance.now(); text = text || SG[id]?.name || NOISE[id]; if (!text || !capsOn() || !layer.cap) return; clearTimeout(capT); layer.cap.replaceChildren(el('cap', ico('sound') + `<span>${esc(text)}</span>`)); layer.cap.firstChild.setAttribute('role', 'status'); capT = setTimeout(() => layer.cap.replaceChildren(), 5000); }
function capDoor(v) { const x = v.visitor; if (!x || document.hidden) return; const key = v.night + '|' + x.index + x.person, t = performance.now(); if (key !== capWho) { capWho = key; capLive = t; capAt = {}; } if (t - capLive < 7000 || cur || B) return; const s = (x.signs || []).find(s => SG[s]?.where === 'sound' && t - (capAt[s] || 0) > 20000); if (s) heard(s); }

/* ---- notices, questions, stamps, black cards ---- */
let noteT = 0, asking = null;
function note(text, kind = '') { clearTimeout(noteT); layer.note.replaceChildren(el('note ' + kind, esc(text))); layer.note.firstChild.setAttribute('role', 'status'); noteT = setTimeout(() => layer.note.replaceChildren(), 3400); }
function teach(t) { root.classList.toggle('teaching', !!t); if (!t) return layer.teach.replaceChildren(); if (layer.teach.dataset.t === t && layer.teach.firstChild) return; layer.teach.dataset.t = t; layer.teach.replaceChildren(el('teach onpaper', ico('hand') + `<span>${esc(t)}</span>`)); layer.teach.firstChild.setAttribute('role', 'status'); }
function ask(o, html) {
  return new Promise(done => { if (asking) asking.end(false); const b = document.activeElement, e = el('over', `<div class="sheet" role="alertdialog" aria-modal="true" aria-label="${esc(o.text)}"><p>${esc(o.text)}</p>${html || ''}<div class="row">${o.no === null ? '' : `<button class="btn" data-r="0">${esc(o.no || 'No')}</button>`}${html ? '' : `<button class="btn pri" data-r="1">${esc(o.yes || 'Yes')}</button>`}</div></div>`);
    layer.ask.replaceChildren(e); scr.inert = true; layer.book.inert = true; asking = { end(v) { asking = null; layer.ask.replaceChildren(); layer.book.inert = false; scr.inert = !!B; if (b && b.isConnected) b.focus({ preventScroll: true }); done(v); } }; paint(e); e.addEventListener('click', x => { const r = x.target.closest('[data-r]'); if (r) { sfx('tap'); asking.end(r.dataset.r === '1' ? true : r.dataset.r === '0' ? false : r.dataset.r); } else if (x.target === e) asking.end(false); }); $('.btn.pri,[data-r]', e)?.focus({ preventScroll: true }); sfx('open'); });
}
function stamp(kind) { const t = { in: 'Let in', away: 'Turned away', accused: 'Accused' }[kind] || kind; const h = el('hit', I.stamp(esc(t))); layer.fx.replaceChildren(h); sfx('stamp'); return new Promise(r => setTimeout(() => { h.remove(); r(); }, 900)); }
let carding = null;
function card(o) { if (carding) carding(); const e = el('black', `${o.night && I ? I.moon(o.night) : ''}<h2>${esc(o.head || '')}</h2>${o.text ? `<p>${esc(o.text)}</p>` : ''}${o.small ? `<p class="small">${esc(o.small)}</p>` : ''}`); layer.card.replaceChildren(e); return new Promise(done => { let t; const end = () => { if (!carding) return; carding = null; clearTimeout(t); e.classList.add('out'); e.style.pointerEvents = 'none'; setTimeout(() => e.remove(), isCalm() ? 0 : 500); done(); }; carding = end; e.onclick = end; t = setTimeout(end, 1700 + ((o.text || '') + (o.small || '')).length * 34); }); }

/* ---- accusing: a face, a held seal ---- */
function accuse(who) {
  const v = V(), g = v.guests || []; if (!g.length) return; const was = who && P[who] ? who : null; closeCourt(); const e = el('court', `<div class="tools2">${round('close', 'Not tonight', '_uncourt')}</div><h2>Who is not a neighbor?</h2><div class="sus" role="group" aria-label="Guests">${g.map(x => `<button aria-pressed="${x.id === was}" data-k="su-${x.id}"${A('_suspect', x.id)}>${por(x.id, x.hurt ? 'hurt' : '', 'afraid', 220)}${esc(nick(x.id))}</button>`).join('')}</div><p class="against hand">${was ? against(v, was) : ''}</p>${was && guestOf(was)?.bundle ? `<label class="only"><input type="checkbox" id="onlyb"> Only what they carry</label>` : ''}<div class="press"><button class="hold"${was ? '' : ' disabled'} aria-label="Hold to seal the accusation" data-k="hold">${I.seal()}<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" pathLength="1"/></svg></button><p>${was ? `Hold the seal to accuse ${esc(nick(was))}.` : 'Choose one guest.'}</p></div>`);
  e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Accuse'); e.dataset.who = was || ''; layer.court.replaceChildren(e); scr.inert = true; paint(e); const h = $('.hold', e); let t = 0;
  const only = $('#onlyb', e), up = () => { clearTimeout(t); t = 0; h.classList.remove('down'); }, go = () => { const x = only?.checked; up(); closeCourt(); act('accuse', x ? { who: was, bundle: true } : { who: was }); }; h.addEventListener('pointerdown', () => { if (h.disabled) return; h.classList.add('down'); sfx('pick'); t = setTimeout(go, 800); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) h.addEventListener(k, up);
  h.addEventListener('contextmenu', x => x.preventDefault()); h.addEventListener('keydown', x => { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat && !t) { x.preventDefault(); h.classList.add('down'); t = setTimeout(go, 800); } }); h.addEventListener('keyup', up); if (lastKey) (was ? h : $('.sus button', e)).focus({ preventScroll: true });
}
const against = (v, id) => { const m = Object.entries(marksOf(v, id)).filter(([, x]) => x === 1).map(([s]) => SG[s]?.name).filter(Boolean), l = liesOf(v, id), y = (T.CREATURES || []).filter(c => (D.pencil || {})[id + '|' + c.id] === 'yes').map(c => c.name); return esc([y.length ? `${y.join(', ')}, I wrote` : '', ...m, l ? cap(many(l, 'lie')) : ''].filter(Boolean).join('. ') || 'Nothing written against them.'); };
function closeCourt() { if (!layer.court.firstChild) return false; layer.court.replaceChildren(); scr.inert = !!B; return true; }

/* ---- what a press does ---- */
const OWN = {
  _sel: v => { sel = { ...(sel || {}), ...v }; screen(now, D); }, _wipe: async () => { if (await ask({ text: 'Erase every storm, lesson and keepsake?', yes: 'Erase', no: 'Keep' })) act('wipe'); },
  _lock: async v => { const w = await pickWho('Lock whose door?'); if (w) act('prep', { id: v.id, who: w }); }, _accuse: () => accuse(), _suspect: id => accuse(id), _uncourt: closeCourt,
  _slip: closeSlip, _marks: (v, e) => { if (slip) return closeSlip(); inspect('*'); }, _marked: v => { inspect(SG[v.sign].where); },
  _mark: v => { sfx('pen'); act('mark', v); if (slip) redoSlip(); }, _about: v => { closeSlip(); act('ask', { q: 'about', sign: v.sign }); },
  _tab: v => book(true, { tab: v, detail: false }), _who: v => book(true, { tab: 'people', who: v, detail: true }), _creature: v => book(true, { tab: 'creatures', creature: v, detail: true }), _list: () => book(true, { detail: false }), _brush: v => book(true, { brush: B.brush === v ? null : v }), _undo: () => { const u = undo.pop(); if (u) pencil(u[0], u[1], true); },
  _page: id => { want = { who: id, tab: 'people', detail: true }; act('peek', { who: id }); act('book', { on: true, who: id }); },
  _lie: k => pencil(k, (B.pencil || {})[k] === 'yes' ? null : 'yes'),
  _note: v => { const w = v.who, g = B.view.grid = { ...B.view.grid }; g[w] = { ...g[w], [v.sign]: v.v }; sfx('pen'); act('note', v); if (B) book(true, {}); }
};
const pickWho = text => ask({ text, no: 'Never mind' }, `<div class="guests pickw">${(V().guests || []).map(g => `<button class="guest" data-r="${g.id}">${por(g.id, g.hurt ? 'hurt' : '')}<span><b>${esc(nick(g.id))}</b><span>${esc(RM[roomOf(g.id)]?.name || '')}</span></span></button>`).join('')}</div>`);
const QUIET = { ask: 'pick', admit: 'go', refuse: 'go', bundle: 'go', start: 'go', sleep: 'go', door: 'go', rest: 'go', back: 'close', hold: 'pick', set: 'tap' };
function click(e) {
  const b = e.target.closest('[data-a]'); if (slip && !slip.contains(e.target) && !(b && /^_mark/.test(b.dataset.a))) closeSlip(); if (!b || b.disabled) return; const a = b.dataset.a, v = b.dataset.v === undefined ? undefined : JSON.parse(b.dataset.v);
  if (OWN[a]) { if (!/^_(mark|note|slip)$/.test(a)) sfx('tap'); return OWN[a](v, b); } if (a === 'set' && v.k === 'captions') { capsOn.v = v.v; opts = { ...opts, captions: v.v }; if (D.opts) D.opts.captions = v.v; try { localStorage.setItem('barrio:captions', v.v ? 'on' : 'off'); } catch (x) {} if (!v.v) layer.cap.replaceChildren(); sfx('tap'); act(a, v); return screen(now, UI.data); } if (a === 'start') { const s = sel || {}; sfx('go'); return act('start', { ...v, twist: v.daily ? null : s.twist ?? null, heirloom: s.heirloom ?? null }); } if (a === 'book' && !v.on) { sfx('page'); act('book', v); return book(false); } sfx(QUIET[a] || 'tap'); act(a, v);
}

/* ---- dragging guests to rooms; a press without a drag chooses, a second press places ---- */
let drag = null;
const roomAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-room]')?.dataset.room || null;
function tokDown(e) { const t = e.target.closest('.tok'); if (!t || e.button > 0 || now !== 'rooms') return; drag = { id: t.dataset.tok, x: e.clientX, y: e.clientY, t, pid: e.pointerId, room: null }; }
function tokMove(e) {
  if (!drag || e.pointerId !== drag.pid) return; if (!drag.g) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.g = el('ghost onpaper', por(drag.id)); layer.top.append(drag.g); paint(drag.g); drag.t.classList.add('lift'); sfx('pick'); sel = drag.id; $$('.rm', scr).forEach(r => r.classList.add('can')); }
  drag.g.style.left = e.clientX + 'px'; drag.g.style.top = e.clientY + 'px'; const r = roomAt(e.clientX, e.clientY); if (r !== drag.room) { drag.room = r; light(r); act('over', { room: r }); }
}
function tokUp(e) {
  if (!drag || e.pointerId !== drag.pid) return; const d = drag; drag = null; if (!d.g) return; d.g.remove(); dragged = performance.now(); sel = null; light(null); act('over', { room: null }); const from = roomOf(d.id), can = e.type === 'pointerup' && d.room && d.room !== from; if (can) placeIn(d.id, d.room); else screen(now, D);
}
let dragged = 0;
function light(id) { $$('.rm', scr).forEach(r => { r.classList.toggle('over', r.dataset.room === id); r.classList.toggle('near', !!id && (RM[id]?.near || []).includes(r.dataset.room)); }); const h = $('.hintline', scr); if (h) h.innerHTML = roomHint(id); }
function placeIn(who, room) { const r = RM[room], n = (V().guests || []).filter(g => roomOf(g.id) === room && g.id !== who).length; sel = null; if (r && n >= r.beds) { sfx('deny'); note(`The ${r.name.toLowerCase()} is full.`, 'bad'); return screen(now, D); } sfx('tap'); act('place', { who, room }); if (now === 'rooms') screen(now, UI.data); }
function roomsClick(e) {
  if (now !== 'rooms' || performance.now() - dragged < 60) return; const t = e.target.closest('.tok'), r = e.target.closest('[data-room]'); if (t && !(sel && sel !== t.dataset.tok && r)) { sel = sel === t.dataset.tok ? null : t.dataset.tok; sfx('pick'); screen(now, D); return; }
  if (r) { if (sel) placeIn(sel, r.dataset.room); else { light(r.dataset.room); } } else if (sel && !e.target.closest('button')) { sel = null; screen(now, D); }
}

/* ---- the grid under a pointer or the arrow keys ---- */
let brushing = null;
function cellDown(e) { const c = e.target.closest('.cell'); if (!c || !B) return; if (e.pointerType === 'mouse') e.preventDefault(); c.focus({ preventScroll: true }); const k = c.dataset.cell, o = (B.pencil || {})[k] || null; let v = e.button === 2 ? o === 'no' ? null : 'no' : B.brush ? o === B.brush ? null : B.brush : cycle(o); brushing = { v, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', k, on: e.pointerType === 'mouse' }; if (brushing.on) pencil(k, v); hint(k); }
function cellMove(e) {
  if (!B || B.tab !== 'grid') return; if (!brushing) { const k = e.target.closest?.('.cell')?.dataset.cell; if (k && k !== cellMove.k) hint(k); cellMove.k = k; return; } if (e.pointerId !== brushing.id) return;
  if (brushing.touch && !brushing.on) { if (B.brush && Math.hypot(e.clientX - brushing.x, e.clientY - brushing.y) > 12) { brushing.on = true; pencil(brushing.k, brushing.v); } return; }
  const k = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell')?.dataset.cell; if (k && k !== brushing.k) { brushing.k = k; pencil(k, brushing.v); hint(k); }
}
function cellUp(e) { if (!brushing || e.pointerId !== brushing.id) return; const b = brushing; brushing = null; if (b.touch && !b.on && e.type === 'pointerup') { pencil(b.k, b.v); hint(b.k); } }
function keys(e) {
  lastKey = true; if (carding && /^(Enter| |Escape)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); return carding(); } const a = document.activeElement;
  if (e.key === 'Tab') { const box = asking ? layer.ask : layer.court.firstChild ? layer.court : B ? layer.book : null; if (box) { const f = $$('button:not(:disabled),textarea,input', box).filter(x => x.tabIndex >= 0 && x.offsetParent !== null), i = f.indexOf(a); if (f.length && (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1))) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } return; }
  if (a?.classList.contains('cell') && B) { const k = a.dataset.cell, v = { '1': 'maybe', '2': 'no', '3': 'yes', '0': null, Backspace: null, Delete: null, x: 'no', X: 'no' }[e.key]; if (v !== undefined) { e.preventDefault(); e.stopPropagation(); pencil(k, v); return hint(k); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pencil(k, B.brush ? (B.pencil || {})[k] === B.brush ? null : B.brush : cycle((B.pencil || {})[k])); return hint(k); }
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); e.stopPropagation(); const td = a.closest('td'), tr = td.parentNode, x = [...tr.children].indexOf(td) + m[0], r = m[1] > 0 ? tr.nextElementSibling : m[1] < 0 ? tr.previousElementSibling : tr, c = r?.children[x]?.querySelector('.cell'); if (c) { B.at = c.dataset.cell; a.tabIndex = -1; c.tabIndex = 0; c.focus(); c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); hint(B.at); } return; } }
  if (a?.getAttribute('role') === 'tab' && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); const t = $$('.tab', layer.book), n = t[(t.indexOf(a) + (e.key === 'ArrowLeft' ? t.length - 1 : 1)) % t.length]; n.focus(); const k = n.dataset.k; n.click(); $$('.tab', layer.book).find(x => x.dataset.k === k)?.focus(); return; }
  if (/^Arrow/.test(e.key) && a && a.dataset && a.dataset.k && !a.matches('input,textarea') && root.contains(a)) { const box = asking ? layer.ask : layer.court.firstChild ? layer.court : B ? layer.book : scr, r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; let best = null, bs = 1e9; for (const f of $$('button:not(:disabled),input', box)) { if (f === a || f.offsetParent === null) continue; const q = f.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, along = x * d[0] + y * d[1], off = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (along < 6) continue; const s = along + off * 2.5; if (s < bs) { bs = s; best = f; } } if (best) { e.preventDefault(); e.stopPropagation(); best.focus(); } }
}

/* ---- the public side ---- */
function init(r, fn) {
  root = r; on = fn || on; root.replaceChildren(); scr = el('scr'); root.append(scr); for (const k of ['tag', 'say', 'note', 'teach', 'top', 'court', 'book', 'fx', 'ask', 'card']) { layer[k] = el('ly ly-' + k); root.append(layer[k]); }
  const css = document.documentElement.style; for (const [k, v] of Object.entries(I.frames())) css.setProperty('--' + k, v); css.setProperty('--grain', I.paper(3)); layer.say.append(layer.cap = el('capbox'), box = el('saybox')); if (window.Sound) Sound.heard = heard;
  root.addEventListener('click', e => { click(e); roomsClick(e); }); root.addEventListener('pointerdown', e => { lastKey = false; tokDown(e); cellDown(e); }); addEventListener('pointermove', e => { tokMove(e); cellMove(e); }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { tokUp(e); cellUp(e); });
  root.addEventListener('contextmenu', e => { if (e.target.closest('.sheet,.court')) e.preventDefault(); }); root.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('button'); if (b && !b.disabled && b !== init.h) sfx('hover'); init.h = b; const m = e.target.closest('[data-room]'); if (now === 'rooms' && !drag) light(m ? m.dataset.room : null); });
  root.addEventListener('focusin', e => { const k = e.target.dataset; if (k.rb) light(k.rb); }); root.addEventListener('input', e => { const k = e.target.dataset.set; if (k) act('set', { k, v: +e.target.value }); }); root.addEventListener('keydown', keys); addEventListener('keydown', e => { lastKey = true; if (carding && !root.contains(e.target)) { if (/^(Enter| |Escape)$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); carding(); } } }, true); addEventListener('resize', () => { if (now) foot(); closeSlip(); });
}
function event(e, v) { const [n, a, b] = e; if (n === 'sound') { const t = performance.now(); setTimeout(() => { if (!(capAt[a] >= t - 50)) heard(a, NOISE[a] ? NOISE[a] + (RM[b] && a !== 'quiet' ? `, ${RM[b].name.toLowerCase()}` : '') : ''); }, 500); } if (n === 'enter') stamp('in'); else if (n === 'refused') stamp('away'); else if (n === 'accused') stamp('accused'); else if (n === 'no') { sfx('deny'); if (a) note(a, 'bad'); } else if (n === 'healed') note(`${nick(a)} is well again.`); else if (n === 'leftbundle') stamp('Left outside'); else if (n === 'dark') note('The oil is gone.', 'bad'); else if (n === 'held') note('It turns back.'); }
function back() { if (carding) { carding(); return true; } if (asking) { asking.end(false); return true; } if (closeSlip()) return true; if (closeCourt()) return true; if (B) { if (B.detail && innerWidth <= 640) book(true, { detail: false }); else { act('book', { on: false }); book(false); } return true; } if (sel && now === 'rooms') { sel = null; screen(now, D); return true; } return false; }
function over(x, y) { const e = document.elementFromPoint(x, y); return !!e && !!root && root.contains(e) && e !== root; }
function room() { let t = 0, b = innerHeight; const W = innerWidth; if (now === 'door') { t = 0; b = innerHeight - ($('.foot', scr)?.offsetHeight || 0) * (W <= 640 ? 1 : .35); return { x: 0, y: t, w: W, h: b }; } const q = $('.where', scr), f = $('.foot,.wards,.choice', scr), l = $('.roof', scr), fo = $('.found', scr), wide = W > 640, side = l && wide && l.offsetWidth < W * .3; if (q) t = q.getBoundingClientRect().bottom; if (f) b = f.getBoundingClientRect().top; if (l && !side && l.offsetHeight) t = l.getBoundingClientRect().bottom; const x = side ? l.getBoundingClientRect().right : now === 'title' && wide ? $('.tpage', scr).getBoundingClientRect().right * .8 : 0, r = fo && wide ? fo.getBoundingClientRect().left : W; if (fo && !wide) b = fo.getBoundingClientRect().top; if (now === 'title' && !wide) b = $('.tpage', scr).getBoundingClientRect().top; return { x, y: t, w: Math.max(80, r - x), h: Math.max(80, b - t) }; }
function pick(h) {
  if (!h) return tag(null); const t = h.type, who = t === 'guest' ? h.id : h.person, r = t === 'room' ? h.id : h.room, ev = t === 'evidence' ? h.id : h.evidence; if (t === 'visitor') return inspect(h.part); if (ev) return act('find', { id: ev });
  if (now === 'rooms') { if (who && sel !== who && !(sel && r)) { sel = who; sfx('pick'); return screen(now, D); } if (r && sel) return placeIn(sel, r); if (r) light(r); return; } if (who) { tag(who); return act('peek', { who }); } if (r && now === 'morning') act('look', { room: r }); else tag(null);
}
/* a name over a guest in the cut-open house; a press on it opens their page */
function tag(id) { layer.tag.replaceChildren(); let s = null; try { s = id && window.Stage && Stage.spots && Stage.spots().people[id]; } catch (e) {} if (!s) return; const g = guestOf(id), b = el('tagname', `${esc(nick(id))}${g?.hurt ? '<i>, hurt</i>' : ''}`, 'button'); b.dataset.a = '_page'; b.dataset.v = JSON.stringify(id); layer.tag.append(b); const w = b.offsetWidth / 2 + 6; b.style.left = Math.max(w, Math.min(innerWidth - w, s[0])) + 'px'; b.style.top = Math.max(8, s[1] - 48) + 'px'; }
const press = q => { const b = $$(q, asking ? layer.ask : scr).find(b => !b.disabled && b.offsetParent !== null); if (b && !scr.inert) { b.click(); return true; } return false; };
window.UI = { init, screen, hud, event, say, hurry, saying: () => !!cur, inspect, pick, teach, note, ask: o => ask(o), stamp, card, book, over, room, safe: () => { const r = room(); return { t: Math.round(r.y), b: Math.round(innerHeight - r.y - r.h), l: Math.round(r.x), r: Math.round(innerWidth - r.x - r.w) }; }, back, fit(o = {}) { opts = { ...o }; const c = document.documentElement.classList; c.toggle('large', !!o.large); c.toggle('calm', !!o.calm); if (now) foot(); }, key: id => id === 'book' && B ? (act('book', { on: false }), book(false), true) : press(`[data-key="${id}"]`), digit: n => press(`[data-n="${n}"]`), nick, now: null, data: null, open: false };
})();
