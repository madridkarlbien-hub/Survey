// The Monster Next Door 2: mouse, keyboard and touch, turned into a lamp that has weight and into plain orders.
// Author: Karl Bien Madrid
/* Input.init(canvas)     Input.on = (what, value) => ...
     'any'                 first and every press, for starting the sound
     'act' {x, y, by}      a click, a tap or Enter on the scene, at a point of the screen. by: 'mouse' | 'touch' | 'key'
     'hold' step           the wheel: the next (1) or the last (-1) tool
     'lower' {x, y}        the right button: put the tool away, or take the last one again
     'key' id              a shortcut, see KEYS          'digit' n   1 to 9, and 0 as 10
     'close' how            a pinch: closer (true) or back (false). A double tap or click: {x, y}, the other of the two
     'back'                Escape                        'mode' 'mouse' | 'touch'
   Input.play(state)       'lamp' the lamp follows the hand | 'point' menus over the scene, the lamp still follows | 'off' nothing reaches the scene
   Input.step(dt)          once a frame: moves the lamp, returns {x, y, tx, ty, speed, held}
   Input.at(x, y)          put the lamp somewhere at once       Input.nudge(dx, dy)  a shiver of the hand
   Input.lift(y)           how far above the finger the light falls    Input.reset()    Input.over(x, y)  the interface is there
   Input.twice = () => bool  is there something to look closer at? Only then a tap waits a moment, to see whether a second one follows
   Input.rest = () => [x, y] | null   where the lamp waits while the mouse is over the interface. null: where it is
   Input.lamp Input.mode Input.state Input.KEYS */
(function () {
'use strict';
const now = () => performance.now(), hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* Physical keys, so every keyboard layout works the same. */
const KEYS = { KeyF: 'in', KeyX: 'out', KeyQ: 'ask1', KeyE: 'ask2', KeyR: 'ask3', KeyT: 'ask4', KeyN: 'book', KeyC: 'close' };
const LIFT = 88 /* pixels between the finger and the light */, SLIP = 14, LONG = 420 /* ms: a longer press is a look, not a tap */;
let canvas = null, state = 'off', mode = 'mouse', cb = () => {}, lastTouch = -1e9, wheel = 0, wheelT = 0, W = 1, H = 1;
const lamp = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, speed: 0, held: false }, held = new Set() /* arrows */, fingers = new Map();
const on = () => state !== 'off', aim = (x, y) => { lamp.tx = clamp(x, 0, W); lamp.ty = clamp(y, 0, H); };
const setMode = m => { if (m === mode) return; mode = m; document.documentElement.dataset.input = m; cb('mode', m); };
/* ---- the interface lies over the scene. Only what misses it is ours ---- */
const HARD = 'button,a,input,select,label,textarea,summary,[role=button],[role=dialog],[role=alertdialog],[role=slider],[data-act],[data-ui]';
const onUi = e => { const t = e.target; if (t === canvas || !t || !t.closest) return false; if (t.closest(HARD)) return true; return over(e.clientX, e.clientY); };
const over = (x, y) => { try { return !!window.UI?.over?.(x, y); } catch (e) { return false; } };
const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(range|checkbox|radio|button)$/.test(a.type); };

/* ---- one tap or two. The first waits a moment, so a double tap never also marks something or uses a tool ---- */
const TWICE = 280 /* ms */, NEAR = 36; let first = null, timer = 0, twice = () => false;
const forget = () => { clearTimeout(timer); const p = first; first = null; return p; }, fire = late => { const p = forget(); if (p) cb('act', late ? { ...p.v, late } : p.v); }; // late: another press came first
const second = (x, y, t) => !!first && t - first.t < TWICE + 60 && hyp(x - first.x, y - first.y) < NEAR;
function tap(v, x, y, t) { fire(true); if (!twice()) return cb('act', v); first = { v, x, y, t }; timer = setTimeout(fire, TWICE); }

/* ---- mouse ---- */
let resting = false, rest = () => null; const isMouse = () => now() - lastTouch > 700; // a tap also sends mouse events a moment later
function mouseMove(e) { if (!isMouse()) return; if (Math.abs(e.clientX - lamp.tx) + Math.abs(e.clientY - lamp.ty) > 2) setMode('mouse'); resting = state === 'lamp' && onUi(e); if (!resting) aim(e.clientX, e.clientY); }
function mouseDown(e) {
  if (!isMouse()) return; setMode('mouse'); cb('any'); const two = e.button === 0 && !e.ctrlKey && second(e.clientX, e.clientY, e.timeStamp); if (!two) fire(true); if (!on() || onUi(e)) return; aim(e.clientX, e.clientY);
  if (e.button === 2 || e.button === 0 && e.ctrlKey) { e.preventDefault(); return cb('lower', { x: e.clientX, y: e.clientY }); }
  if (e.button === 0) { e.preventDefault(); try { window.focus(); document.activeElement?.blur?.(); } catch (x) {} if (two) { forget(); cb('close', { x: e.clientX, y: e.clientY }); } else tap({ x: e.clientX, y: e.clientY, by: 'mouse' }, e.clientX, e.clientY, e.timeStamp); }
}
function onWheel(e) { // one notch is one tool. A touchpad sends many small ones
  if (state !== 'lamp' || onUi(e) || e.ctrlKey && !twice()) return; e.preventDefault(); fire(true); const t = now(), d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1);
  if (t - wheelT > 220 || d * wheel < 0) wheel = 0; wheelT = t; if (e.ctrlKey) { wheel += clamp(d, -20, 20); if (Math.abs(wheel) >= 20) { cb('close', wheel < 0); wheel = 0; } return; } /* a pinch on a touchpad */ wheel += d; if (Math.abs(wheel) >= 45) { cb('hold', wheel > 0 ? 1 : -1); wheel = Math.abs(d) >= 45 ? 0 : -Math.sign(wheel) * 60; }
}
/* ---- touch. One finger carries the lamp, a second one tapped acts where the light falls ---- */
const lift = y => { const h = Math.min(LIFT, H * .14), room = h * 2; return h * clamp((H - y) / room, 0, 1); }; // near the lower edge the light comes back to the finger, so it reaches every corner
let ghost = false; // a slip of paper that opens under the finger must not also get the click of that same tap
function touchDown(e) {
  ghost = false; if (e.pointerType === 'mouse') return; lastTouch = now(); setMode('touch'); cb('any'); const two = second(e.clientX, e.clientY, e.timeStamp); if (two) clearTimeout(timer); else fire(true); if (!on() || onUi(e)) return fire(true); if (e.cancelable) e.preventDefault(); ghost = true;
  const lead = ![...fingers.values()].some(f => f.lead); fingers.set(e.pointerId, { two, x: e.clientX, y: e.clientY, t: now(), at: e.timeStamp, far: false, lead }); try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
}
function touchMove(e) {
  if (e.pointerType === 'mouse') return; lastTouch = now(); const f = fingers.get(e.pointerId); if (!f || !on()) return; if (!f.far && hyp(e.clientX - f.x, e.clientY - f.y) > SLIP) { f.far = true; if (f.two) fire(true); } f.nx = e.clientX; f.ny = e.clientY; pinch(); if (f.lead && f.far && !f.pinched) { lamp.held = true; aim(e.clientX, e.clientY - lift(e.clientY)); }
}
function pinch() { // two fingers apart: closer. Together: back. The lamp stays where it is until one of them is lifted
  if (fingers.size !== 2) return; const [a, b] = fingers.values(), d = hyp((a.nx ?? a.x) - (b.nx ?? b.x), (a.ny ?? a.y) - (b.ny ?? b.y)); if (a.gap === undefined || a.with !== b) { a.gap = d; a.with = b; return; } if (!(a.lead ? b : a).far || !twice() && !a.pinched) return;
  const k = d / Math.max(40, a.gap); if (Math.abs(d - a.gap) > 28 && (k > 1.2 || k < .83)) { a.gap = d; a.pinched = b.pinched = a.far = b.far = true; lamp.held = false; forget(); cb('close', k > 1); }
}
function touchUp(e) {
  if (e.pointerType === 'mouse') return; lastTouch = now(); const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); for (const g of fingers.values()) { g.pinched = false; g.gap = undefined; } if (f.lead) { lamp.held = false; for (const g of fingers.values()) { g.lead = true; break; } }
  if (e.type === 'pointercancel' || !on() || f.far || f.looked && e.timeStamp - f.at > LONG) return f.two && !f.far ? fire(true) : undefined; if (f.two && first) { forget(); return cb('close', { x: f.x, y: f.y }); }
  if (!f.lead) return tap({ x: lamp.tx, y: lamp.ty, by: 'touch' }, f.x, f.y, e.timeStamp); aim(f.x, f.y); tap({ x: f.x, y: f.y, by: 'touch' }, f.x, f.y, e.timeStamp);
}
function press() { const t = now(); for (const f of fingers.values()) if (f.lead && !f.far && !f.looked && t - f.t > LONG) { f.looked = true; lamp.held = true; aim(f.x, f.y - lift(f.y)); } } // a finger that rests lights the place above it
/* ---- keyboard ---- */
const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
const codeOf = e => e.code || (e.key === ' ' ? 'Space' : /^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : /^[0-9]$/.test(e.key) ? 'Digit' + e.key : e.key);
function keyDown(e) {
  const c = codeOf(e); if (e.ctrlKey || e.metaKey || e.altKey) return; if (c === 'Escape') { if (!e.repeat) { e.preventDefault(); cb('back'); } return; } if (typing()) return; if (!e.repeat) { cb('any'); if (!ARROW[c]) fire(true); } if (!on()) return;
  const a = document.activeElement, focus = !!a && a !== document.body && a !== canvas; // a button that has the focus keeps Enter, Space and Tab
  if (ARROW[c] && !(focus && /^Arrow/.test(c) && a.closest('[role=dialog],[role=slider],[role=listbox],[role=grid],input'))) { held.add(c); if (/^Arrow/.test(c)) e.preventDefault(); return; }
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(c); if (m) { e.preventDefault(); if (!e.repeat) cb('digit', +m[1] || 10); return; }
  if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') { if (focus) return; e.preventDefault(); if (!e.repeat) cb('act', { x: lamp.tx, y: lamp.ty, by: 'key' }); return; }
  if (KEYS[c]) { if (!e.repeat) cb('key', KEYS[c]); }
}
const keyUp = e => held.delete(codeOf(e));

/* ---- once a frame. The lamp hangs from the hand: it follows late, passes the point a little and settles ---- */
let soft = false;
function step(dt) {
  if (fingers.size) press(); if (resting && state === 'lamp' && mode === 'mouse' && !held.size) { const p = rest(); if (p) { const k = Math.min(1, dt * 4); aim(lamp.tx + (p[0] - lamp.tx) * k, lamp.ty + (p[1] - lamp.ty) * k); } } if (held.size && on()) { const k = Math.min(W, H) * .95 * dt; let x = 0, y = 0; for (const c of held) { x += ARROW[c][0]; y += ARROW[c][1]; } const l = hyp(x, y) || 1; aim(lamp.tx + x / l * k, lamp.ty + y / l * k); }
  const K = 210, D = soft ? 29 : 23; let t = Math.min(dt, .1); while (t > 1e-6) { const h = Math.min(t, 1 / 120); t -= h; lamp.vx += ((lamp.tx - lamp.x) * K - lamp.vx * D) * h; lamp.vy += ((lamp.ty - lamp.y) * K - lamp.vy * D) * h; lamp.x += lamp.vx * h; lamp.y += lamp.vy * h; }
  lamp.speed = hyp(lamp.vx, lamp.vy); return lamp;
}
function at(x, y) { aim(x, y); lamp.x = lamp.tx; lamp.y = lamp.ty; lamp.vx = lamp.vy = 0; }
function reset() { forget(); fingers.clear(); held.clear(); lamp.held = resting = false; wheel = 0; }
function fit() { const w = innerWidth || 1, h = innerHeight || 1; if (W > 1 && (w !== W || h !== H)) { const kx = w / W, ky = h / H; lamp.x *= kx; lamp.tx *= kx; lamp.y *= ky; lamp.ty *= ky; fingers.clear(); lamp.held = false; } W = w; H = h; }
function play(s) { if (s === state) return; state = s; if (s === 'off') reset(); }
function init(cv) {
  canvas = cv; fit(); at(W / 2, H * .45); if (matchMedia('(hover: none) and (pointer: coarse)').matches) mode = 'touch'; document.documentElement.dataset.input = mode; if (cv) cv.style.touchAction = 'none';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); soft = calm.matches; calm.addEventListener?.('change', () => { soft = calm.matches; });
  addEventListener('mousemove', mouseMove, { passive: true }); addEventListener('mousedown', mouseDown); addEventListener('wheel', onWheel, { passive: false });
  addEventListener('pointerdown', touchDown); addEventListener('pointermove', touchMove, { passive: true }); addEventListener('pointerup', touchUp, true); addEventListener('pointercancel', touchUp, true);
  if (cv) for (const k of ['touchstart', 'touchend']) cv.addEventListener(k, e => { if (on() && e.cancelable) e.preventDefault(); }, { passive: false }); addEventListener('click', e => { if (ghost && e.isTrusted && e.detail > 0) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  addEventListener('keydown', keyDown); addEventListener('keyup', keyUp); addEventListener('blur', reset); addEventListener('resize', fit); addEventListener('contextmenu', e => { if (e.target === canvas || on() && !typing()) e.preventDefault(); }); addEventListener('dragstart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (on() && e.cancelable && (e.target === canvas || fingers.size)) e.preventDefault(); }, { passive: false });
}
window.Input = { init, play, step, at, aim /* the lamp swings there by itself */, lift, reset, over, KEYS, lamp, nudge(dx, dy) { lamp.vx += dx; lamp.vy += dy; }, get mode() { return mode; }, get state() { return state; }, get fingers() { return fingers.size; }, set rest(g) { rest = g || (() => null); }, get resting() { return resting && mode === 'mouse'; }, set twice(g) { twice = g || (() => false); }, set on(g) { cb = g || (() => {}); } };
})();
