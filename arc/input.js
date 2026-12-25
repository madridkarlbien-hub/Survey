// Tournament Arc 2: mouse, keyboard and touch, turned into orders for the fight. Orders wait in a queue, so no press is lost.
// Author: Karl Bien Madrid
/* Input.init(canvas)          Input.on = (what, value) => ...   what: any mode deny focus pause speed auto back arm
   Input.play(state, fight)    'off' (menus) | 'play' | 'paused'
   Input.read()                once a frame in a fight: hover, aim, cursor
   Input.take(fight)           the next order that can run now {n, target, second}|null       Input.age(dt) after each step of the rules
   Input.cast(n, target, second, quiet)   Input.arm(n, second, from)   Input.cancel()   Input.drag(n, x, y, phase, second)
   Input.binds NAMES label(code) setBinds(b) capture(id, done)|capture(null)   Input.opts.cast 'quick' | 'confirm'   Input.mode 'mouse' | 'touch' */
(function () {
'use strict';
const BUFFER = .3 /* seconds of fight time a press waits for its special */, now = () => performance.now(), hyp = Math.hypot;
/* ---- keys are physical keys, so every keyboard layout works the same ---- */
const DEFAULTS = { c0: 'KeyQ', c1: 'KeyW', c2: 'KeyE', c3: 'KeyR', c4: 'KeyT', second: 'KeyF', stop: 'KeyS', speed: 'KeyX', auto: 'KeyZ', pause: 'Space' };
const NAMES = { c0: 'First fighter', c1: 'Second fighter', c2: 'Third fighter', c3: 'Fourth fighter', c4: 'Fifth fighter', second: 'Captain, second special', stop: 'Stop focusing', speed: 'Speed', auto: 'Auto', pause: 'Pause' };
const BANNED = /^(Escape|Meta|OS|ContextMenu|F\d|PrintScreen|Control|Alt|Tab|Enter|Arrow|Mouse0|Mouse2)/, CODE = /^[A-Za-z0-9]{1,24}$/;
const PRETTY = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Mouse1: 'Middle', Mouse3: 'Side 1', Mouse4: 'Side 2', '': 'None' };
let layout = null; try { navigator.keyboard?.getLayoutMap?.().then(m => { layout = m; }, () => {}); } catch (e) {}
const label = code => { if (!code) return 'None'; if (PRETTY[code] !== undefined) return PRETTY[code]; const l = layout && layout.get(code); return l ? l.toUpperCase() : code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); };

let canvas = null, state = 'off', f = null, mode = 'mouse', cb = () => {}, capturing = null, lastTouch = -1e9, cursor = '', hover = null, hx = 0, hy = 0, aimShown = false;
const opts = { cast: 'quick' }, binds = { ...DEFAULTS }, mouse = { x: 0, y: 0, seen: false };
let armed = null /* {n, second, from, x, y} */, grab = null /* the mouse button that went down on one of your own fighters */, queue = [];
const stage = (k, a, b) => { const s = window.Stage; if (!s || typeof s[k] !== 'function') return undefined; try { return s[k](a, b); } catch (e) { return undefined; } };
const setMode = m => { if (m === mode) return; mode = m; document.documentElement.dataset.input = m; if (m === 'touch') setHover(null); cb('mode', m); };
const unit = n => f && f.units[n], alive = n => { const u = unit(n); return !!u && u.hp > 0; }, mine = () => f ? f.units.filter(u => !u.side) : [], live = () => state === 'play' && !!f;
const moveOf = (u, second) => second ? u.move2 : u.move || u.f.move, needsTarget = m => !!m && (m.who === 'ally' || !!m.shape && m.shape !== 'none' && m.shape !== 'all');
const near = u => u.stun > 0 ? u.en >= 90 : u.en >= 65;

/* ---- what is under a point ---- */
function nearest(x, y, slack, side) { // the closest fighter on the screen, so a click a little beside still counts
  let b = null, m = slack; for (const u of f.units) { if (u.hp <= 0 || side !== undefined && u.side !== side) continue; let wx, wz; const a = stage('actor', u.n), p0 = a && (a.position || a.group && a.group.position); if (p0) { wx = p0.x; wz = p0.z; } else { const s = window.Arc.spot(u.side, u.slot); wx = s[0]; wz = s[1]; } const p = stage3(wx, 1, wz); if (!p) continue; const d = hyp((p.x ?? p[0]) - x, (p.y ?? p[1]) - y); if (d < m) { m = d; b = u.n; } } return b;
}
const stage3 = (x, y, z) => { try { return window.Stage.project(x, y, z); } catch (e) { return null; } };
const overUi = (x, y) => { try { return !!window.UI?.over?.(x, y); } catch (e) { return false; } };
function pick(x, y, slack = 30, side) {
  if (!f) return null; if (overUi(x, y)) { const e = document.elementFromPoint(x, y), b = e && e.closest('.alert[data-n],.cardx[data-n]'), n = b ? +b.dataset.n : -1; return alive(n) ? n : null; } // a portrait or a warning card stands for its fighter
  const n = stage('unitAt', x, y); if (n !== null && n !== undefined && n !== false && alive(+n)) return +n; return nearest(x, y, slack, side);
}
// A click goes to the fighter that was lit up, even if the camera moved a little since.
const clicked = (x, y, slack) => { const n = pick(x, y, slack); return n !== null ? n : hover !== null && alive(hover) && hyp(x - hx, y - hy) < 8 ? hover : null; };
function setHover(n) { if (n === hover) return; hover = n; stage('hover', n); }

/* ---- the queue ---- */
function cast(n, target = null, second = false, quiet) {
  const u = unit(n); if (!u || u.side || second && !u.move2) return false; if (u.hp <= 0) return deny(n, 'down'); second = !!second;
  const o = queue.find(q => q.n === n && q.second === second); if (o) { if (target !== null) o.target = target; o.left = BUFFER; } else if (queue.length < 10) queue.push({ n, target, second, left: BUFFER, near: near(u) });
  if (!quiet && !f.ready(n) && !(f.canBrace && f.canBrace(n)) && !near(u)) deny(n, 'wait'); return true;
}
let rescue = null; // while the counter lesson is on, a special that can stop the charging enemy goes to it wherever the cursor is
function deny(n, why) { cb('deny', { n, why }); return false; }
function take(g) { // in the order they were pressed. One that is not ready yet lets the others pass
  for (let i = 0; i < queue.length; i++) { const o = queue[i], u = g.units[o.n]; if (!u || u.hp <= 0) { queue.splice(i--, 1); continue; } const brace = !g.ready(o.n) && g.canBrace && g.canBrace(o.n); if (!g.ready(o.n) && !brace) continue; queue.splice(i, 1);
    if (o.target !== null && !(g.units[o.target] && g.units[o.target].hp > 0)) o.target = null; if (rescue !== null && g.units[rescue] && g.units[rescue].hp > 0 && g.units[rescue].wind > 0 && g.canCounter(o.n) && moveOf(u, o.second)?.who !== 'ally') o.target = rescue; if (o.target === null && g.danger && g.canCounter && g.canCounter(o.n)) { const d = g.danger(), m = moveOf(u, o.second); if (d && m && m.who !== 'ally') o.target = d.n; } return o; } // no target given: stop the special that lands first
  return null;
}
function age(dt) { for (let i = 0; i < queue.length; i++) { const o = queue[i]; if ((o.left -= dt) <= 1e-6) { queue.splice(i--, 1); if (o.near) deny(o.n, 'wait'); } } }

/* ---- aiming ---- */
function arm(n, second = false, from = 'icon') { const u = unit(n); if (n === null || n === undefined || !u || u.hp <= 0) return cancel(); armed = { n, second: !!second, from, x: mouse.x, y: mouse.y }; cb('arm', armed); return true; }
function cancel() { const had = !!armed; armed = null; grab = null; if (aimShown) { aimShown = false; stage('aim', null, null); } if (had) cb('arm', null); return had; }
function fire(x, y, slack = 90) { // let the armed fighter go at this point
  const a = armed; if (!a) return false; const u = unit(a.n), ally = moveOf(u, a.second)?.who === 'ally', t = pick(x, y, slack, ally ? 0 : 1); if (t === null) return false; cancel(); cast(a.n, t, a.second); return true;
}
// A key was pressed for a fighter.
function key(i, second) {
  const u = second ? mine().find(q => q.move2) : mine()[i]; if (!u) return; const m = moveOf(u, second), ready = f.ready(u.n);
  if (opts.cast === 'confirm' && needsTarget(m) && u.hp > 0 && (ready || near(u)) && !(!ready && f.canBrace && f.canBrace(u.n))) { if (armed && armed.n === u.n && armed.second === !!second) { const t = mouse.seen ? pick(mouse.x, mouse.y) : null; cancel(); return cast(u.n, t, second); } return arm(u.n, second, 'key'); }
  const t = mode === 'mouse' && mouse.seen ? pick(mouse.x, mouse.y) : null; if (armed) cancel(); cast(u.n, t, second);
}
function drag(n, x, y, phase, second) { // a portrait, or a fighter in the arena, pulled over a target
  if (phase === 'cancel') return void cancel(); if (!live()) return; if (phase === 'move') { if (!armed || armed.n !== n || armed.from !== 'drag') arm(n, second, 'drag'); if (armed) { armed.x = x; armed.y = y; } return; }
  if (!armed || armed.n !== n) arm(n, second, 'drag'); if (!fire(x, y, 110)) cancel();
}

/* ---- mouse. Mouse events, because a second button held down sends no pointerdown ---- */
const isMouse = () => now() - lastTouch > 700, onUi = e => { const t = e.target; return !!(t && t.closest && t.closest('button,a,input,select,label,[role=alertdialog]')) || overUi(e.clientX, e.clientY); };
function mouseDown(e) {
  if (!isMouse()) return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; setMode('mouse'); cb('any'); if (capturing) { if (e.button === 1 || e.button > 2) { e.preventDefault(); return endCapture('Mouse' + e.button); } drop(); }
  if (!live()) return; if (e.button === 1 || e.button > 2) { if (keyOn('Mouse' + e.button)) e.preventDefault(); return; }
  if (e.button === 2 || e.button === 0 && e.ctrlKey) { e.preventDefault(); if (cancel()) return; const n = clicked(e.clientX, e.clientY, 44); if (n !== null && unit(n).side) cb('focus', n); return; }
  if (e.button !== 0 || onUi(e)) return; e.preventDefault(); try { window.focus(); } catch (x) {} if (armed) { if (!fire(e.clientX, e.clientY)) deny(armed.n, 'target'); return; }
  const n = clicked(e.clientX, e.clientY); if (n !== null && !unit(n).side) { grab = { n, x: e.clientX, y: e.clientY, id: 'mouse', far: false }; const m = moveOf(unit(n)); if (needsTarget(m) && (f.ready(n) || near(unit(n)))) arm(n, false, 'unit'); else cast(n); }
}
function mouseMove(e) { if (!isMouse()) return; if (Math.abs(e.clientX - mouse.x) + Math.abs(e.clientY - mouse.y) > 2) setMode('mouse'); mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; if (grab && grab.id === 'mouse') { if (!(e.buttons & 1)) grab = null; else if (hyp(mouse.x - grab.x, mouse.y - grab.y) > 18) grab.far = true; } }
function mouseUp(e) { if (e.button === 0 && grab && grab.id === 'mouse') { const g = grab; grab = null; if (g.far && armed && armed.n === g.n && !fire(e.clientX, e.clientY)) cancel(); } }

/* ---- keyboard ---- */
const idOf = code => { for (const k in binds) if (binds[k] === code) return k; const m = /^(?:Digit|Numpad)([1-5])$/.exec(code); return m ? 'c' + (m[1] - 1) : null; }; // the numbers 1 to 5 always work, unless they are bound to something else
function keyOn(code) {
  const id = idOf(code); if (!id) return false; if (id === 'pause') { cb('pause'); return true; } if (state !== 'play') return false;
  if (id === 'second') key(0, true); else if (id === 'stop') { cancel(); cb('focus', null); } else if (id === 'speed') cb('speed'); else if (id === 'auto') cb('auto'); else key(+id[1], false); return true;
}
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'range';
function keyDown(e) {
  const c = e.code || (e.key === ' ' ? 'Space' : /^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : /^[0-9]$/.test(e.key) ? 'Digit' + e.key : e.key === 'Escape' ? 'Escape' : '');
  if (capturing) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) endCapture(c === 'Escape' ? null : c); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || typing()) return; if (c === 'Escape') { if (e.repeat) return; e.preventDefault(); if (state === 'play' && cancel()) return; cb('back'); return; }
  if (state !== 'off') { if (idOf(c) !== null) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) keyOn(c); } } cb('any', e.repeat ? null : c);
}
// A click elsewhere gives up. The answer waits for the click itself, so the button under it still works.
let stale = null; function drop() { if (capturing) { stale = capturing.done; capturing = null; } }
function answer() { const g = stale; stale = null; if (g) g(null); }
function endCapture(code) {
  if (code !== null && (BANNED.test(code) || !CODE.test(code))) return; const { id, done } = capturing; capturing = null; let swapped = null;
  if (code !== null) { for (const k in binds) if (k !== id && binds[k] === code) { binds[k] = binds[id]; swapped = k; } binds[id] = code; } if (done) done(code === null ? null : { id, code, label: label(code), swapped, name: NAMES[id] });
}
function setBinds(b) { Object.assign(binds, DEFAULTS); if (b && typeof b === 'object') for (const k in DEFAULTS) { const c = b[k]; if (typeof c === 'string' && (c === '' || CODE.test(c) && !BANNED.test(c))) binds[k] = c; } const used = new Set(); for (const k in binds) { if (binds[k] && used.has(binds[k])) binds[k] = used.has(DEFAULTS[k]) ? '' : DEFAULTS[k]; if (binds[k]) used.add(binds[k]); } }

/* ---- touch: tap one of yours to use the special, pull to a target to choose, tap an enemy to focus ---- */
function touchDown(e) {
  if (e.pointerType === 'mouse') return; lastTouch = now(); setMode('touch'); cb('any'); drop(); if (!live()) return; const c = cardAt(e); if (c) { c.x = e.clientX; c.y = e.clientY; cards.set(e.pointerId, c); } if (onUi(e)) return; e.preventDefault();
  if (armed && armed.from !== 'drag') { if (!fire(e.clientX, e.clientY)) cancel(); return; } const n = pick(e.clientX, e.clientY, 46); if (n === null) return; if (unit(n).side) cb('focus', f.focused === n ? null : n); else fingers.set(e.pointerId, { n, x: e.clientX, y: e.clientY, far: false });
}
const SLIP = 24, fingers = new Map() /* on your fighters in the arena */, cards = new Map() /* on the portraits */;
function touchMove(e) { if (e.pointerType === 'mouse') return; lastTouch = now(); const g = fingers.get(e.pointerId); if (!g || !live()) return; if (!g.far && hyp(e.clientX - g.x, e.clientY - g.y) > SLIP && !(armed && armed.from === 'drag')) g.far = true; if (g.far) drag(g.n, e.clientX, e.clientY, 'move'); }
function touchUp(e) { // every finger on its own. A slow tap, or one that slips a little, is still a tap
  if (e.pointerType === 'mouse') return; lastTouch = now(); early(e); const g = fingers.get(e.pointerId); if (!g) return; fingers.delete(e.pointerId); if (e.type === 'pointercancel' || !live()) { if (g.far) cancel(); return; } if (g.far && hyp(e.clientX - g.x, e.clientY - g.y) > SLIP) drag(g.n, e.clientX, e.clientY, 'end'); else tap(g.n);
}
/* A portrait pressed a moment too early waits in the queue too. The interface answers for the portraits that are ready, on the same event, so nothing counts twice. */
const cardAt = e => { const b = e.target && e.target.closest && e.target.closest('.hero[data-n],.second[data-n]'); return b && { n: +b.dataset.n, second: !!b.dataset.second, b }; }, waits = n => alive(n) && !f.ready(n) && !(f.canBrace && f.canBrace(n));
function early(e) { const c = cards.get(e.pointerId); cards.delete(e.pointerId); if (!c || e.type === 'pointercancel' || !live() || !waits(c.n) || hyp(e.clientX - c.x, e.clientY - c.y) > 60) return; cast(c.n, null, c.second); }
function tap(n, second) { const u = unit(n); if (!u) return; if (opts.cast === 'confirm' && needsTarget(moveOf(u, second)) && f.ready(n)) arm(n, second, 'icon'); else { cancel(); cast(n, null, second); } }

/* ---- cursors, drawn for this game ---- */
const svg = (b, x, y, d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${b}</svg>`)}") ${x} ${y}, ${d}`;
const ring = (a, b) => `<g fill="none" stroke-linecap="round"><g stroke="#1b1720" stroke-width="5.500"><circle cx="16" cy="16" r="9"/><path d="M16 2v6M16 24v6M2 16h6M24 16h6"/></g><g stroke="${a}" stroke-width="2.400"><circle cx="16" cy="16" r="9"/><path d="M16 2v6M16 24v6M2 16h6M24 16h6"/></g></g><circle cx="16" cy="16" r="2" fill="${b}"/>`;
const CURSORS = { default: svg('<path d="M3 2.500 25 14.500 15.500 17.200 11 26.500Z" fill="#fff6e2" stroke="#1b1720" stroke-width="2.400" stroke-linejoin="round"/>', 3, 3, 'default'), attack: svg('<path d="M3 2.500 25 14.500 15.500 17.200 11 26.500Z" fill="#e8421f" stroke="#1b1720" stroke-width="2.400" stroke-linejoin="round"/><path d="M20 20 28 28M28 20 20 28" stroke="#1b1720" stroke-width="5.500" stroke-linecap="round"/><path d="M20 20 28 28M28 20 20 28" stroke="#fff6e2" stroke-width="2.400" stroke-linecap="round"/>', 3, 3, 'crosshair'), aim: svg(ring('#fff6e2', '#e8421f'), 16, 16, 'crosshair'), lock: svg(ring('#ffc93c', '#e8421f'), 16, 16, 'crosshair') };
function setCursor(k) { if (k === cursor || !canvas) return; cursor = k; canvas.style.cursor = k ? CURSORS[k] : ''; const u = document.getElementById('ui'); if (u) u.style.cursor = k ? CURSORS[k] : ''; }

/* ---- once a frame ---- */
function read() {
  if (!live()) return; if (armed && !alive(armed.n)) cancel(); let under = null; if (mode === 'mouse' && mouse.seen) { under = pick(mouse.x, mouse.y); hx = mouse.x; hy = mouse.y; } if (!armed || armed.from !== 'drag') setHover(under);
  if (armed) { const d = armed.from === 'drag', ally = moveOf(unit(armed.n), armed.second)?.who === 'ally', t = d ? pick(armed.x, armed.y, 110, ally ? 0 : 1) : mode === 'mouse' ? pick(mouse.x, mouse.y, 90, ally ? 0 : 1) : null; if (d) setHover(t); aimShown = true; stage('aim', armed.n, t); setCursor(t !== null ? 'lock' : 'aim'); }
  else { if (aimShown) { aimShown = false; stage('aim', null, null); } setCursor(under !== null && unit(under).side ? 'attack' : 'default'); }
}
function reset() { if (capturing) { drop(); answer(); } cancel(); queue = []; fingers.clear(); cards.clear(); rescue = null; setHover(null); setCursor(''); }
function play(s, fight) { if (fight !== undefined && fight !== f) { reset(); f = fight; } if (s === state) return; state = s; if (s === 'off') { reset(); f = null; } else if (s === 'paused') { cancel(); setHover(null); setCursor(''); } if (canvas) canvas.style.touchAction = 'none'; }
function init(cv) {
  canvas = cv; if (matchMedia('(hover: none) and (pointer: coarse)').matches) mode = 'touch'; document.documentElement.dataset.input = mode; if (cv) cv.style.touchAction = 'none';
  addEventListener('mousedown', mouseDown); addEventListener('mousemove', mouseMove, { passive: true }); addEventListener('mouseup', mouseUp); document.addEventListener('mouseleave', () => { mouse.seen = false; });
  addEventListener('pointerdown', touchDown); addEventListener('pointermove', touchMove, { passive: true }); addEventListener('pointerup', touchUp, true); addEventListener('pointercancel', touchUp, true); document.addEventListener('touchmove', e => { if (state === 'play' && e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', keyDown, true); addEventListener('blur', cancel); addEventListener('click', answer); addEventListener('contextmenu', e => { if (e.target === canvas || state === 'play') e.preventDefault(); }); addEventListener('dragstart', e => e.preventDefault()); addEventListener('auxclick', e => { if (state === 'play') e.preventDefault(); });
  addEventListener('click', e => { if (!live() || !isMouse()) return; const c = cardAt(e); if (c && !c.b.dataset.dragged && waits(c.n)) cast(c.n, null, c.second); }, true); // mouse. Fingers are read in touchUp
}
window.Input = { init, play, read, take, age, cast, arm, tap, cancel, drag, reset, pick, setBinds, needsTarget, label, opts, binds, NAMES, DEFAULTS, BUFFER, get mode() { return mode; }, get armed() { return armed; }, get queue() { return queue; }, get state() { return state; }, get capturing() { return capturing ? capturing.id : null; }, set rescue(n) { rescue = n; }, set on(g) { cb = g || (() => {}); },
  capture(id, done) { if (id === null) { capturing = null; return; } if (id in DEFAULTS) capturing = { id, done }; } };
})();
