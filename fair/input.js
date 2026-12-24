// Closing Night: mouse, keyboard, touch and gamepad, turned into orders for the rules. Author: Karl Bien Madrid
(function () {
'use strict';
const STEER = 50, BUFFER = 300, KEPT = 20 /* steps, a little over 300 ms of game time */, now = () => performance.now(), hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const Stage = () => window.Stage, FX = () => window.FX;
/* ---- keys. Slots 0 to 2 are skills. Codes are physical keys, so every keyboard layout works the same ---- */
const DEFAULTS = { 0: 'KeyQ', 1: 'KeyW', 2: 'KeyE', ult: 'KeyR', dash: 'Space', dash2: 'KeyF', amove: 'KeyA', stop: 'KeyS', hold: 'KeyH' };
const NAMES = { 0: 'First skill', 1: 'Second skill', 2: 'Third skill', ult: 'Showstopper', dash: 'Dash', dash2: 'Dash, second key', amove: 'Attack move', stop: 'Stop', hold: 'Hold' };
const BANNED = /^(Escape|Meta|OS|ContextMenu|F\d|PrintScreen|Control|Mouse0|Mouse2)/, CODE = /^[A-Za-z0-9]{1,24}$/;
const PAL = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', skill: ['KeyI', 'KeyO', 'KeyP'], ult: 'KeyK', dash: 'KeyL' };
const P2 = new Set([PAL.up, PAL.down, PAL.left, PAL.right, ...PAL.skill, PAL.ult, PAL.dash]);
const PRETTY = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', AltLeft: 'Alt', AltRight: 'Alt', Tab: 'Tab', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Mouse1: 'Middle', Mouse3: 'Side 1', Mouse4: 'Side 2', '': 'None' };
let layout = null; try { navigator.keyboard?.getLayoutMap?.().then(m => { layout = m; }, () => {}); } catch (e) {}
const label = code => { if (!code) return 'None'; if (PRETTY[code] !== undefined) return PRETTY[code]; const l = layout && layout.get(code); return l ? l.toUpperCase() : code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/^Arrow/, ''); };
/* ---- skills that need no aim fire at once ---- */
const INSTANT = { ward: 1, spin: 1, mend: 1, rain: 1, pet: 1, bounce: 1, heal: 1, shield: 1, buff: 1 };
const needsAim = s => s ? s.aim !== undefined ? !!s.aim : !INSTANT[s.kind] : false;
const reachOf = s => s.reach || (s.kind === 'knives' ? 400 : s.r) || 300;

/* ---- one seat for each person ---- */
const SLOT = { 0: 0, 1: 1, 2: 2, ult: 3, dash: 4, click: 5 };
function seat() { return { I: { order: null, mx: 0, my: 0, ax: 600, ay: 400, pick: false, cast: [false, false, false], at: [null, null, null], ult: false, dash: false, dashAt: null, press: 0, used: 0 }, at: [[0, 0], [0, 0], [0, 0]], dashAt: [0, 0], until: [0, 0, 0, 0, 0, 0], cd: [0, 0, 0], dc: 0, dt: null, show: 0, busy: false }; }
const seats = [seat(), seat()], out = [], me = seats[0].I;
let canvas = null, playing = false, room = null, humans = 1, mode = 'mouse', cb = () => {}, joined = false, keys = false; const device = { mode: 'mouse', pad: false, two: false }; // joined: the second person has touched a control
const opts = { quick: 'press' /* or release, or normal */, leftMove: false }, binds = { ...DEFAULTS }, down = new Set();
const mouse = { x: 0, y: 0, seen: false, inside: false, left: false, right: false }, steer = { on: false, foe: false, last: 0, x: 0, y: 0, px: 0, py: 0 };
let aim = null, amove = false, order = null, capture = null, lastTouch = -1e9, cursor = '', hover = null, hoverX = 0, hoverY = 0;
const world = [600, 400];

const setMode = m => { if (m === mode) return; mode = m; document.documentElement.dataset.input = m; if (m !== 'mouse') { hover = null; try { Stage()?.hover?.(null); } catch (e) {} } cb('mode', m); };
const hero = n => room && room.heroes && room.heroes[n], kind = () => room && room.S ? room.S.kind === 'side' ? room.S.obj : 'fight' : 'fight', alive = h => h && !h.dead && !h.out && !h.boxed;
function toWorld(px, py, o) { let p = null; try { p = Stage()?.world?.(px, py); } catch (e) {} if (p && isFinite(p[0]) && isFinite(p[1])) { o[0] = p[0]; o[1] = p[1]; } return o; }
function foeUnder(px, py) { let f = null; try { f = Stage()?.foeAt?.(px, py) || null; } catch (e) {} return f && !f.gone && f.prop !== 'booth' ? f : null; }
// A click goes to the enemy that was lit up on the screen, even if the camera has moved a little since.
function foeClicked(px, py) { const f = foeUnder(px, py); return f || (hover && !hover.gone && hyp(px - hoverX, py - hoverY) < 8 ? hover : null); }
const marker = (x, y, k) => { try { FX()?.marker?.(x, y, k); } catch (e) {} };

/* ---- buffered presses: a press just before a skill is ready still counts ---- */
function press(n, slot, x, y) {
  const s = seats[n], k = SLOT[slot], h = hero(n); if (!h) return false;
  if (kind() === 'fight') {
    if (h.dead || h.out || h.boxed) return deny(n, slot, 'down'); const wait = k < 3 ? h.cd[k] : 0;
    if (wait > BUFFER / 1000 + .02) return deny(n, slot, 'wait'); if (k === 3 && !(h.show >= 100)) return deny(n, slot, 'charge'); if (k === 4 && h.dc !== undefined && h.dc < 1 && (h.dcd || 0) > BUFFER / 1000 + .02) return deny(n, slot, 'wait');
  }
  s.until[k] = KEPT; if (x !== undefined) { const p = k === 4 ? s.dashAt : k < 3 ? s.at[k] : null; if (p) { p[0] = x; p[1] = y; } if (k < 3) s.I.at[k] = p; if (k === 4) s.I.dashAt = p; } else { if (k < 3) s.I.at[k] = null; if (k === 4) s.I.dashAt = null; } return true;
}
function deny(n, slot, why) { cb('deny', { slot, why, i: n }); return false; }
const gone = (s, k) => { s.until[k] = 0; if (k < 3) s.I.at[k] = null; if (k === 4) s.I.dashAt = null; };
function settle(s, h, ran) { // drop presses that were used or are too old. Counted in steps, so slow machines and slow motion lose no press
  if (h) { for (let i = 0; i < 3; i++) { if (ran && s.until[i] && (s.I.used >> i & 1 || h.cd[i] > s.cd[i] + .05)) gone(s, i); s.cd[i] = h.cd ? h.cd[i] : 0; } if (ran && s.until[3] && (s.I.used & 8 || h.show < s.show - 30)) gone(s, 3); if (ran && s.until[4] && (s.I.used & 16 || h.dt !== s.dt && s.dt !== null || h.dc < s.dc)) gone(s, 4); s.show = h.show || 0; s.dc = h.dc || 0; s.dt = h.dt ?? null; }
  s.I.used = 0; if (ran) for (let k = 0; k < 6; k++) if (s.until[k] && --s.until[k] <= 0) gone(s, k);
  for (let i = 0; i < 3; i++) s.I.cast[i] = s.until[i] > 0; s.I.ult = s.until[3] > 0; s.I.dash = s.until[4] > 0; s.I.press = s.until[5] > 0 ? 1 : 0;
}

/* ---- aiming ---- */
function begin(slot, from, code) { // slot 0 to 2
  const h = hero(0), s = h && h.sk && h.sk[slot]; if (!s || kind() !== 'fight') return void press(0, slot); amove = false;
  if (!needsAim(s)) { aim = null; return void press(0, slot); } if (!alive(h)) return void deny(0, slot, 'down'); if (h.cd[slot] > .6) { aim = null; return void deny(0, slot, 'wait'); }
  if (from === 'key' && opts.quick === 'press') { if (mouse.seen) toWorld(mouse.x, mouse.y, world); aim = null; return void press(0, slot, world[0], world[1]); }
  aim = { slot, from, code, hold: from !== 'key' && from !== 'icon' || from === 'key' && opts.quick === 'release', x: world[0], y: world[1], cancel: false };
}
function fire() { if (!aim) return; const a = aim; aim = null; if (!a.cancel) press(0, a.slot, a.x, a.y); }
const cancel = () => { const had = !!aim || amove; aim = null; amove = false; return had; };
function nearest(h, R, bias) { let b = null, m = R; for (const f of room.foes) { if (f.gone || f.prop === 'booth' || f.born > .4) continue; const d = hyp(f.x - h.x, f.y - h.y) - (f.r || 0) + (f.prop ? bias : 0); if (d < m) { m = d; b = f; } } return b; }
const auto = [0, 0];
function smart(h, slot, mx, my) { // where a tap goes: the nearest enemy, or the way you walk for escapes
  const s = slot < 3 && h.sk ? h.sk[slot] : null, moving = hyp(mx, my) > .2, flee = slot === 4 || s && s.kind === 'rush' && !h.st?.melee;
  if (flee && moving) { auto[0] = h.x + mx * 300; auto[1] = h.y + my * 300; return auto; } const f = nearest(h, 700, 220);
  if (f && slot !== 4) { auto[0] = f.x; auto[1] = f.y; return auto; } if (f && slot === 4) { const d = hyp(f.x - h.x, f.y - h.y) || 1; auto[0] = h.x - (f.x - h.x) / d * 200; auto[1] = h.y - (f.y - h.y) / d * 200; return auto; }
  auto[0] = h.x + (moving ? mx : Math.cos(h.a)) * 200; auto[1] = h.y + (moving ? my : Math.sin(h.a)) * 200; return auto;
}

/* ---- orders ---- */
const giveMove = (x, y, mark) => { order = { k: 'move', x, y }; steer.x = x; steer.y = y; steer.last = now(); if (mark) marker(x, y, 'move'); };
function rightClick(px, py) {
  if (cancel()) return; if (!room) return; toWorld(px, py, world); const k = kind(); if (k === 'cannon') return void press(0, 'dash'); if (k === 'whack' && holeAt()) return; if (k === 'derby' || k === 'gallery') return;
  const f = k === 'fight' ? foeClicked(px, py) : null; steer.on = true; steer.px = px; steer.py = py; steer.foe = !!f; if (f) { order = { k: 'attack', id: f.id }; steer.last = now(); marker(f.x, f.y, 'attack'); } else giveMove(world[0], world[1], true);
}
function leftClick(px, py) {
  if (!room) return; toWorld(px, py, world); const k = kind(); if (k === 'cannon' || k === 'gallery') return void press(0, 'click'); if (k === 'whack') return void (holeAt() || press(0, 'click')); if (k === 'crates') return void rightClick(px, py); if (k !== 'fight') return;
  if (aim) { aim.x = world[0]; aim.y = world[1]; return fire(); } const f = foeClicked(px, py); if (f) { amove = false; order = { k: 'attack', id: f.id }; marker(f.x, f.y, 'attack'); return; }
  if (amove) { amove = false; order = { k: 'amove', x: world[0], y: world[1] }; marker(world[0], world[1], 'attack'); return; } if (opts.leftMove) rightClick(px, py);
}
function holeAt() { let b = -1, m = 80; (room.holes || []).forEach((q, i) => { const d = hyp(q.x - world[0], q.y - world[1]); if (d < m) { m = d; b = i; } }); if (b < 0) return false; const q = room.holes[b]; giveMove(q.x, q.y, true); steer.on = false; return true; } // the rules walk over and hit it

/* ---- mouse. Mouse events, because a second button held down sends no pointerdown ---- */
const isMouse = e => now() - lastTouch > 700, onUi = e => { const t = e.target; return !!(t && t.closest && t.closest('button,a,input,select,label,[data-skill]')); };
const at = e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = mouse.inside = true; };
function mouseDown(e) {
  if (!isMouse(e)) return; at(e); setMode('mouse'); cb('any'); if (capture) { if (e.button > 2 || e.button === 1) { e.preventDefault(); return endCapture('Mouse' + e.button); } dropCapture(); } mouse.right = e.button === 2 && !onUi(e); if (!playing) return;
  const b = e.target.closest && e.target.closest('[data-skill]'); if (b && e.button === 0) { e.preventDefault(); return icon(b.dataset.skill); } if (onUi(e)) return; e.preventDefault(); try { window.focus(); } catch (x) {}
  if (e.button === 2 || e.button === 0 && e.ctrlKey) return rightClick(e.clientX, e.clientY); if (e.button === 0) { mouse.left = true; return leftClick(e.clientX, e.clientY); } keyOn('Mouse' + e.button);
}
function mouseMove(e) { if (!isMouse(e)) return; if (Math.abs(e.clientX - mouse.x) + Math.abs(e.clientY - mouse.y) > 2) setMode('mouse'); at(e); if (!(e.buttons & 2)) mouse.right = false; if (!(e.buttons & 2) && !(e.buttons & 1)) { steer.on = false; mouse.left = false; } if (steer.on && steer.foe && hyp(mouse.x - steer.px, mouse.y - steer.py) > 16) steer.foe = false; }
function mouseUp(e) { if (e.button === 2) mouse.right = false; if (e.button === 2 || e.button === 0) steer.on = false; if (e.button === 0) mouse.left = false; if (e.button !== 0 && e.button !== 2) keyOff('Mouse' + e.button); }
function icon(slot) { if (slot === 'ult') return void press(0, 'ult'); if (slot === 'dash') { const h = hero(0); if (h) { const p = smart(h, 4, 0, 0); press(0, 'dash', p[0], p[1]); } return; } begin(+slot, 'icon'); }

/* ---- keyboard ---- */
const slotOf = code => { for (const k in binds) if (binds[k] === code) return k; return null; };
function keyOn(code) { // true when the key did something
  if (!playing || !room) return false; const slot = slotOf(code);
  if (slot !== null) {
    if (aim && aim.hold && aim.from === 'key' && slot !== 'stop' && slot !== 'hold' && slot !== String(aim.slot)) { if (mouse.seen) toWorld(mouse.x, mouse.y, world); aim.x = world[0]; aim.y = world[1]; fire(); } // rolling over the keys loses nothing
    if (slot === 'dash' || slot === 'dash2') { if (kind() === 'fight') press(0, 'dash', world[0], world[1]); else press(0, 'dash'); } else if (slot === 'ult') press(0, 'ult'); else if (slot === 'amove') { aim = null; amove = true; if (kind() !== 'fight') amove = false; } else if (slot === 'stop' || slot === 'hold') { cancel(); steer.on = false; order = { k: slot }; }
    else { const i = +slot; if (aim && aim.slot === i && !aim.hold) fire(); else begin(i, 'key', code); } return true;
  }
  if (humans > 1 && !pads[1]) { if (P2.has(code)) joined = true; const k = PAL.skill.indexOf(code), h = hero(1); if (h && (k >= 0 || code === PAL.dash || code === PAL.ult)) { const s = k >= 0 ? k : code === PAL.dash ? 4 : 3, p = smart(h, s, seats[1].I.mx, seats[1].I.my); press(1, s === 4 ? 'dash' : s === 3 ? 'ult' : s, p[0], p[1]); return true; } }
  return code.startsWith('Arrow');
}
function keyOff(code) { if (aim && aim.hold && aim.from === 'key' && aim.code === code) fire(); }
function keyDown(e) {
  const c = e.code || (e.key === ' ' ? 'Space' : ''); if (e.code && !keys) { keys = true; if (e.isTrusted) cb('devices'); } if (capture) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) endCapture(c === 'Escape' ? null : c); return; }
  if (e.ctrlKey && c !== 'ControlLeft' && c !== 'ControlRight' || e.metaKey) return; if (c === 'Escape') { if (e.repeat) return; e.preventDefault(); if (playing && cancel()) return; cb('back'); return; }
  if (e.repeat) { if (playing && (slotOf(c) !== null || c.startsWith('Arrow'))) e.preventDefault(); return; } down.add(c);
  if (playing) { if (!(humans > 1 && P2.has(c))) setMode('mouse'); if (keyOn(c)) e.preventDefault(); } else if (!e.defaultPrevented && c.startsWith('Arrow') && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { if (moveFocus(c === 'ArrowRight' ? 1 : c === 'ArrowLeft' ? -1 : 0, c === 'ArrowDown' ? 1 : c === 'ArrowUp' ? -1 : 0)) e.preventDefault(); }
  cb('any');
}
function keyUp(e) { const c = e.code || (e.key === ' ' ? 'Space' : ''); down.delete(c); keyOff(c); }
// A click elsewhere gives up. The answer waits for the click itself, so the button under it still works.
let stale = null; function dropCapture() { if (capture) { stale = capture.done; capture = null; } }
function answer() { const f = stale; stale = null; if (f) f(null); }
function endCapture(code) {
  const { slot, done } = capture; if (code !== null && (BANNED.test(code) || !CODE.test(code))) return; capture = null; let swapped = null;
  if (code !== null) { for (const k in binds) if (k !== slot && binds[k] === code) { binds[k] = binds[slot] === code ? '' : binds[slot]; swapped = k; } binds[slot] = code; }
  done && done(code === null ? null : { slot, code, label: label(code), swapped, name: NAMES[slot] });
}

/* ---- touch: a stick that appears under the thumb, buttons you drag to aim ---- */
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, far: 0 }, RAD = 56, thumbs = new Map(), loose = new Map(); // loose: fingers on the picture, also before the fight starts
function stickShow() { const e = document.getElementById('stick'); if (!e) return; const on = stick.id !== null; e.classList.toggle('on', on); if (on) { e.style.setProperty('--x', stick.x + 'px'); e.style.setProperty('--y', stick.y + 'px'); } e.style.setProperty('--dx', stick.dx * RAD + 'px'); e.style.setProperty('--dy', stick.dy * RAD + 'px'); }
function touchDown(e) {
  if (e.pointerType === 'mouse') return; lastTouch = now(); setMode('touch'); dropCapture(); if (!onUi(e)) loose.set(e.pointerId, { x: e.clientX, y: e.clientY, tx: e.clientX, ty: e.clientY }); const live = playing; cb('any'); if (!playing || !live && stick.id === e.pointerId) return; const b = e.target.closest && e.target.closest('[data-skill]');
  if (b) { e.preventDefault(); const raw = b.dataset.skill, slot = raw === 'ult' || raw === 'dash' ? raw : +raw, r = b.getBoundingClientRect(); thumbs.set(e.pointerId, { b, slot, x: e.clientX, y: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height / 2, max: 0, cancel: false }); b.classList.add('held'); if (kind() !== 'fight') press(0, 'dash'); return; }
  if (onUi(e)) return; e.preventDefault(); const k = kind(); if (k === 'cannon') return void press(0, 'dash'); if (k === 'whack' && (toWorld(e.clientX, e.clientY, world), holeAt())) return;
  if (stick.id === null && e.clientX < innerWidth * .6) { stick.id = e.pointerId; stick.x = e.clientX; stick.y = e.clientY; stick.dx = stick.dy = 0; stick.t = now(); stick.far = 0; stickShow(); } else { const f = foeUnder(e.clientX, e.clientY); if (f) { order = { k: 'attack', id: f.id }; marker(f.x, f.y, 'attack'); } }
}
function touchMove(e) {
  if (e.pointerType === 'mouse') return; lastTouch = now();
  const l = loose.get(e.pointerId); if (l) { l.tx = e.clientX; l.ty = e.clientY; }
  if (e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y, q = hyp(dx, dy); stick.far = Math.max(stick.far, q); if (q > RAD * 1.35) { stick.x = e.clientX - dx / q * RAD * 1.35; stick.y = e.clientY - dy / q * RAD * 1.35; } const m = q < 9 ? 0 : Math.min(1, (q - 9) / (RAD * .6)); stick.dx = q ? dx / q * m : 0; stick.dy = q ? dy / q * m : 0; stickShow(); return; }
  const t = thumbs.get(e.pointerId); if (!t || t.slot === 'ult') return; const dx = e.clientX - t.x, dy = e.clientY - t.y, q = hyp(dx, dy); t.max = Math.max(t.max, q); const h = hero(0); if (!h || t.max < 18) return;
  const over = document.elementFromPoint(e.clientX, e.clientY); t.cancel = q < 16 || !!(over && over.closest && over.closest('[data-cancel]')); t.b.classList.toggle('cancel', t.cancel); t.b.style.setProperty('--dx', clamp(dx, -60, 60) + 'px'); t.b.style.setProperty('--dy', clamp(dy, -60, 60) + 'px');
  const s = t.slot === 'dash' ? null : h.sk && h.sk[t.slot]; if (s && !needsAim(s)) return; const far = (s ? reachOf(s) : 200) * Math.min(1, q / 92); t.rx = dx / (q || 1) * far; t.ry = dy / (q || 1) * far; if (s && kind() === 'fight') { aim ||= { slot: t.slot, from: 'touch', hold: true }; if (aim.from === 'touch') { aim.slot = t.slot; aim.cancel = t.cancel; aim.rx = t.rx; aim.ry = t.ry; aim.x = h.x + t.rx; aim.y = h.y + t.ry; } }
}
function touchUp(e) {
  if (e.pointerType === 'mouse') return; lastTouch = now(); loose.delete(e.pointerId);
  if (e.pointerId === stick.id) { if (e.type === 'pointerup' && now() - stick.t < 240 && stick.far < 12) { const f = foeUnder(stick.x, stick.y); if (f) { order = { k: 'attack', id: f.id }; marker(f.x, f.y, 'attack'); } } stick.id = null; stick.dx = stick.dy = 0; stickShow(); return; }
  const t = thumbs.get(e.pointerId); if (!t) return; thumbs.delete(e.pointerId); t.b.classList.remove('held', 'cancel'); t.b.style.removeProperty('--dx'); t.b.style.removeProperty('--dy'); const mine = aim && aim.from === 'touch' && aim.slot === t.slot; if (mine) aim = null; if (e.type === 'pointercancel' || !playing || kind() !== 'fight') return;
  const h = hero(0); if (!h) return; if (t.slot === 'ult') return void press(0, 'ult'); const n = t.slot === 'dash' ? 4 : t.slot, s = n < 3 && h.sk && h.sk[n]; if (t.max >= 18 && (n === 4 || needsAim(s))) { if (!t.cancel) press(0, t.slot, h.x + t.rx, h.y + t.ry); return; } if (s && !needsAim(s)) return void press(0, t.slot); const p = smart(h, n, stick.dx, stick.dy); press(0, t.slot, p[0], p[1]);
}

/* ---- gamepad ---- */
const pads = [null, null], was = [new Uint8Array(20), new Uint8Array(20)], held = [null, null]; let anyPad = false, nav = 0, navT = 0;
const PADS = { 7: 0, 2: 0, 5: 1, 3: 1, 4: 2, 1: 2, 6: 'ult', 0: 'dash' }, dead = v => Math.abs(v) < .22 ? 0 : (v - Math.sign(v) * .22) / .78;
function findPads() { pads[0] = pads[1] = null; if (!anyPad) return; let l; try { l = navigator.getGamepads(); } catch (e) { anyPad = false; return; } let a = null, b = null; for (const p of l) if (p && p.connected && p.buttons.length > 9) { if (!a) a = p; else if (!b) b = p; } if (humans > 1) { pads[1] = b || a; pads[0] = b ? a : null; } else pads[0] = a || b; }
const padAim = [0, 0];
function aimPad(h, p, slot) { // the right stick points, the nearest enemy in that direction pulls the aim
  const rx = dead(p.axes[2] || 0), ry = dead(p.axes[3] || 0), q = hyp(rx, ry), lx = dead(p.axes[0] || 0), ly = dead(p.axes[1] || 0), s = slot < 3 && h.sk ? h.sk[slot] : null; if (q < .25) return smart(h, slot, lx, ly);
  const a = Math.atan2(ry, rx); let b = null, m = .34; for (const f of room.foes) { if (f.gone || f.prop === 'booth' || f.born > .4) continue; const d = hyp(f.x - h.x, f.y - h.y); if (d > 680) continue; let w = Math.abs(Math.atan2(f.y - h.y, f.x - h.x) - a); if (w > Math.PI) w = Math.PI * 2 - w; w += d / 5000 + (f.prop ? .1 : 0); if (w < m) { m = w; b = f; } }
  if (b && slot !== 4) { padAim[0] = b.x; padAim[1] = b.y; } else { const far = (s ? reachOf(s) : 200) * Math.min(1, q); padAim[0] = h.x + Math.cos(a) * far; padAim[1] = h.y + Math.sin(a) * far; } return padAim;
}
function readPad(n) {
  const p = pads[n], w = was[n]; if (!p) { if (held[n]) held[n] = null; return; } const main = n === 0 || humans < 2, lx = dead(p.axes[0] || 0), ly = dead(p.axes[1] || 0); let act = lx || ly || dead(p.axes[2] || 0) || dead(p.axes[3] || 0);
  for (let i = 0; i < Math.min(20, p.buttons.length); i++) { const on = p.buttons[i].pressed || p.buttons[i].value > .5 ? 1 : 0, edge = on && !w[i], up = !on && w[i]; w[i] = on; if (on) act = 1; if (edge) cb('any'); if (edge && i === 9) { cb('back', 'start'); continue; }
    if (!playing) { if (edge && i === 0) { const f = document.activeElement; if (f && f !== document.body && f.click) f.click(); else moveFocus(0, 1); } if (edge && i === 1) cb('back'); continue; }
    const slot = PADS[i], h = hero(n); if (slot === undefined || !h) continue; const k = SLOT[slot]; if (kind() !== 'fight') { if (edge) press(n, 'dash'); continue; }
    if (k < 3 && h.sk && needsAim(h.sk[k])) { if (edge) held[n] = { i, k }; if (up && held[n] && held[n].i === i) { const q = aimPad(h, p, k); held[n] = null; if (n === 0 && aim && aim.from === 'pad') aim = null; press(n, slot, q[0], q[1]); } } else if (edge) { if (k === 4) { const rx = dead(p.axes[2] || 0), ry = dead(p.axes[3] || 0), m = hyp(lx, ly) > .2; press(n, 'dash', h.x + (m ? lx : rx || Math.cos(h.a)) * 200, h.y + (m ? ly : ry || Math.sin(h.a)) * 200); } else press(n, slot); }
  }
  if (act && n === 1 && playing) joined = true; if (act && main) setMode('pad'); if (!playing) { const dx = p.buttons[15]?.pressed ? 1 : p.buttons[14]?.pressed ? -1 : Math.abs(lx) > .5 ? Math.sign(lx) : 0, dy = p.buttons[13]?.pressed ? 1 : p.buttons[12]?.pressed ? -1 : Math.abs(ly) > .5 ? Math.sign(ly) : 0, d = dx * 3 + dy, t = now(); if (!d) nav = 0; else if (d !== nav || t > navT) { navT = t + (d !== nav ? 380 : 130); nav = d; moveFocus(dy ? 0 : dx, dy); } return; }
  const s = seats[n].I, h = hero(n); s.mx = lx; s.my = ly; if (!h) return; const q = aimPad(h, p, held[n] ? held[n].k : 0); s.ax = q[0]; s.ay = q[1]; if (n === 0 && held[0]) { aim ||= { slot: 0, from: 'pad', hold: true, cancel: false }; aim.from = 'pad'; aim.slot = held[0].k; aim.x = q[0]; aim.y = q[1]; }
}
/* ---- moving the focus around a menu, for arrows and gamepads ---- */
function moveFocus(dx, dy) {
  if (!dx && !dy) return false; const l = []; for (const e of document.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')) { if (e.dataset.skill !== undefined || e.closest('[hidden],[inert]')) continue; const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden') l.push([e, r]); }
  if (!l.length) return false; const cur = document.activeElement, c = l.find(q => q[0] === cur); if (!c) { const g = l.find(q => q[0].matches('[data-focus],.go,.primary')) || l[0]; g[0].focus({ preventScroll: false }); return true; }
  if (cur.type === 'range' && dx) { const st = +cur.step || 1; cur.value = +cur.value + dx * st * Math.max(1, Math.round((cur.max - cur.min) / st / 20)); cur.dispatchEvent(new Event('input', { bubbles: true })); return true; }
  const [, r] = c, x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, m = 1e9; for (const [e, q] of l) { if (e === cur) continue; const ex = q.left + q.width / 2 - x, ey = q.top + q.height / 2 - y, gx = Math.max(0, q.left - r.right, r.left - q.right), gy = Math.max(0, q.top - r.bottom, r.top - q.bottom), along = dx ? ex * dx : ey * dy, side = dx ? gy : gx; if (along < 6 || (dx ? gx : gy) === 0 && side === 0) continue; const s = along + side * 3 + (dx ? Math.abs(ey) : Math.abs(ex)) * .2; if (s < m) { m = s; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); cb('focus'); } return true;
}

/* ---- cursors, drawn for this game ---- */
const svg = (b, x, y, f) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${b}</svg>`)}") ${x} ${y}, ${f}`;
const POINT = (a, b) => `<path d="M3 2.5 25 15.2 15.4 17.6 10.8 26.8Z" fill="${a}" stroke="#1a0f0a" stroke-width="2.2" stroke-linejoin="round"/><path d="M5.6 5.6 20 14.2 13.6 15.6Z" fill="${b}"/>`;
const CURSORS = {
  default: svg(POINT('#c9973f', '#f7e2a4') + '<circle cx="21.5" cy="23.5" r="3" fill="#a3231f" stroke="#1a0f0a" stroke-width="1.6"/>', 3, 3, 'default'), menu: svg(POINT('#e8c069', '#fff3cc'), 3, 3, 'pointer'),
  attack: svg('<path d="M3 3 8.5 4.5 21 17 17 21 4.500 8.500Z" fill="#f2ead6" stroke="#1a0f0a" stroke-width="2" stroke-linejoin="round"/><path d="M5 5 18.500 18.500" stroke="#c3372c" stroke-width="2.2"/><path d="M13.500 23 23 13.500" stroke="#1a0f0a" stroke-width="6" stroke-linecap="round"/><path d="M13.500 23 23 13.500" stroke="#d6a344" stroke-width="3" stroke-linecap="round"/><path d="M20 20 27 27" stroke="#1a0f0a" stroke-width="7" stroke-linecap="round"/><path d="M20 20 27 27" stroke="#a3231f" stroke-width="4" stroke-linecap="round"/>', 3, 3, 'crosshair'),
  aim: svg('<g fill="none" stroke-linecap="round"><g stroke="#1a0f0a" stroke-width="5"><circle cx="16" cy="16" r="9"/><path d="M16 2v6M16 24v6M2 16h6M24 16h6"/></g><g stroke="#f3cf72" stroke-width="2.200"><circle cx="16" cy="16" r="9"/><path d="M16 2v6M16 24v6M2 16h6M24 16h6"/></g></g><circle cx="16" cy="16" r="1.800" fill="#fff3cc"/>', 16, 16, 'crosshair'),
  charge: svg('<g fill="none" stroke-linecap="round"><g stroke="#1a0f0a" stroke-width="5"><path d="M16 2v8M16 22v8M2 16h8M22 16h8M7 7l3 3M25 7l-3 3M7 25l3-3M25 25l-3-3"/></g><g stroke="#e2503f" stroke-width="2.200"><path d="M16 2v8M16 22v8M2 16h8M22 16h8M7 7l3 3M25 7l-3 3M7 25l3-3M25 25l-3-3"/></g></g><circle cx="16" cy="16" r="2" fill="#ffd9c2"/>', 16, 16, 'crosshair') };
function setCursor(k) { if (k === cursor || !canvas) return; cursor = k; canvas.style.cursor = CURSORS[k]; }

/* ---- once a frame ---- */
const preview = { h: null, skill: null, slot: 0, ax: 0, ay: 0 }; let shown = false;
function read(g) {
  room = g; out.length = 0; humans = Math.max(1, Math.min(2, g?.run?.humans || humans)); if (!g || !g.heroes) return out; findPads(); const h = hero(0), k = kind(), t = now(); if (humans > 1 || !pads[0]) { me.mx = me.my = 0; } seats[1].I.mx = seats[1].I.my = 0;
  if (playing) { readPad(0); if (humans > 1) readPad(1); }
  if (mode === 'mouse') {
    if (mouse.seen) toWorld(mouse.x, mouse.y, world); me.ax = world[0]; me.ay = world[1]; if (aim && aim.from !== 'touch' && aim.from !== 'pad') { aim.x = world[0]; aim.y = world[1]; }
    if (humans < 2) { me.mx = (down.has('ArrowRight') ? 1 : 0) - (down.has('ArrowLeft') ? 1 : 0); me.my = (down.has('ArrowDown') ? 1 : 0) - (down.has('ArrowUp') ? 1 : 0); }
    if (h && !me.mx && !me.my) { const dx = world[0] - h.x, dy = world[1] - h.y, q = hyp(dx, dy); if (k === 'derby' && q > 26) { me.mx = dx / q; me.my = dy / q; } if (k === 'gallery') { me.mx = Math.abs(dx) < 5 ? 0 : clamp(dx / 34, -1, 1); if (mouse.left || steer.on) press(0, 'click'); } }
    if (steer.on && !steer.foe && playing && k !== 'derby' && k !== 'gallery' && t - steer.last >= STEER && hyp(world[0] - steer.x, world[1] - steer.y) > 5) giveMove(world[0], world[1], false);
    const f = playing && mouse.inside && k === 'fight' ? foeUnder(mouse.x, mouse.y) : null; hoverX = mouse.x; hoverY = mouse.y; if (f !== hover) { hover = f; try { Stage()?.hover?.(f); } catch (e) {} } setCursor(!playing ? 'menu' : aim ? 'aim' : amove ? 'charge' : f ? 'attack' : 'default');
  } else if (mode === 'touch' && h) { me.mx = stick.dx; me.my = stick.dy; if (k === 'derby' && !stick.dx && !stick.dy) me.mx = me.my = 0; if (aim && aim.from === 'touch') { aim.x = h.x + aim.rx; aim.y = h.y + aim.ry; me.ax = aim.x; me.ay = aim.y; } else { const p = smart(h, 0, stick.dx, stick.dy); me.ax = p[0]; me.ay = p[1]; } if (k === 'gallery') for (const q of thumbs.values()) if (q) press(0, 'dash'); }
  if (humans > 1 && !pads[1]) { const b = seats[1].I, q = hero(1); b.mx = (down.has(PAL.right) ? 1 : 0) - (down.has(PAL.left) ? 1 : 0); b.my = (down.has(PAL.down) ? 1 : 0) - (down.has(PAL.up) ? 1 : 0); if (q) { const p = smart(q, 0, b.mx, b.my); b.ax = p[0]; b.ay = p[1]; if (k !== 'fight' && (down.has(PAL.dash) || PAL.skill.some(c => down.has(c))) && k !== 'cannon') press(1, 'dash'); } }
  if (aim && !alive(h)) aim = null; me.pick = mode === 'mouse'; if (order) { me.order = order; order = null; } seats[0].busy = busy(h); seats[1].busy = busy(hero(1)); settle(seats[0], h, false); if (humans > 1) settle(seats[1], hero(1), false);
  const fx = FX(); if (fx && fx.preview) { try { if (aim && h && !aim.cancel && playing) { preview.h = h; preview.slot = aim.slot; preview.skill = h.sk[aim.slot]; preview.ax = aim.x; preview.ay = aim.y; fx.preview(preview); shown = true; } else if (shown) { shown = false; fx.preview(null); } } catch (e) {} }
  out.push(me); if (humans > 1) out.push(joined ? seats[1].I : null); device.mode = mode; device.pad = !!(pads[0] || pads[1]); device.two = joined; return out; // null: the computer plays for them
}
// The game calls this after every simulated step: an order counts once, a used press is over.
// A performer who is stunned or down cannot hear orders yet: the newest one waits.
const busy = h => !!h && (h.stun > 0 || h.dead > 0 || !!h.boxed);
function ticked(g) { for (let n = 0; n < 2; n++) { const s = seats[n]; if (!s.busy) s.I.order = null; s.busy = busy(g.heroes[n]); } settle(seats[0], g.heroes[0], true); if (humans > 1) settle(seats[1], g.heroes[1], true); }
// Menus: gamepads still need reading when no tent runs.
function idle() { if (!anyPad) return; findPads(); readPad(0); if (humans > 1 && pads[1]) readPad(1); }
function reset() {
  if (capture) { dropCapture(); answer(); }
  aim = null; amove = false; order = null; steer.on = mouse.left = false; down.clear(); stick.id = null; stick.dx = stick.dy = 0; stickShow(); for (const t of thumbs.values()) t.b.classList.remove('held', 'cancel'); thumbs.clear(); held[0] = held[1] = null; for (const s of seats) { for (let k = 0; k < 6; k++) gone(s, k); const I = s.I; I.order = null; I.mx = I.my = 0; I.cast.fill(false); I.ult = I.dash = false; I.press = 0; I.used = 0; s.dt = null; s.cd.fill(0); s.show = s.dc = 0; }
  if (hover) { hover = null; try { Stage()?.hover?.(null); } catch (e) {} } if (shown) { shown = false; try { FX()?.preview?.(null); } catch (e) {} }
}
function play(on, n, g) { if (n) humans = n; if (g) room = g; if (playing === !!on) return; playing = !!on; reset(); if (canvas) canvas.style.touchAction = 'none'; setCursor(on ? 'default' : 'menu'); if (on) takeHeld(); }
// A thumb or a right button that was already down when the fight starts steers at once.
function takeHeld() { for (const [id, l] of loose) if (l.x < innerWidth * .6 && kind() !== 'cannon') { stick.id = id; stick.x = l.x; stick.y = l.y; stick.t = -1e9; stick.far = 99; touchMove({ pointerId: id, clientX: l.tx, clientY: l.ty, pointerType: 'touch' }); break; } if (mouse.right && kind() === 'fight') { steer.on = true; steer.foe = false; } }
function setBinds(b) { Object.assign(binds, DEFAULTS); const seen = new Set(); if (b && typeof b === 'object') for (const k in DEFAULTS) { const c = b[k]; if (typeof c === 'string' && (c === '' || CODE.test(c) && !BANNED.test(c)) && !(c && seen.has(c))) { binds[k] = c; seen.add(c); } } const used = new Set(); for (const k in binds) { if (binds[k] && used.has(binds[k])) binds[k] = ''; used.add(binds[k]); } }
function init(cv) {
  canvas = cv; if (matchMedia('(hover: none) and (pointer: coarse)').matches) mode = 'touch'; document.documentElement.dataset.input = mode; cv.style.touchAction = 'none'; setCursor('menu');
  addEventListener('mousedown', mouseDown); addEventListener('mousemove', mouseMove, { passive: true }); addEventListener('mouseup', mouseUp); document.addEventListener('mouseleave', () => { mouse.inside = false; }); document.addEventListener('mouseenter', () => { mouse.inside = true; });
  addEventListener('pointerdown', touchDown); addEventListener('pointermove', touchMove, { passive: true }); addEventListener('pointerup', touchUp); addEventListener('pointercancel', touchUp); for (const k of ['touchstart', 'touchmove']) document.addEventListener(k, e => { if (playing && e.cancelable && (e.target === canvas || e.target.closest?.('[data-skill],#stick') || k === 'touchmove')) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', keyDown); addEventListener('keyup', keyUp); addEventListener('blur', () => { reset(); loose.clear(); mouse.right = false; }); addEventListener('click', answer); addEventListener('contextmenu', e => { if (e.target === canvas || playing) e.preventDefault(); }); addEventListener('dragstart', e => e.preventDefault());
  addEventListener('auxclick', e => { if (playing) e.preventDefault(); }); addEventListener('gamepadconnected', () => { anyPad = true; cb('devices'); }); addEventListener('gamepaddisconnected', () => { reset(); joined = false; cb('devices'); if (mode === 'pad') { setMode('mouse'); cb('lost'); } }); try { anyPad = [...navigator.getGamepads()].some(Boolean); } catch (e) {}
}
window.Input = { init, read, ticked, idle, reset, play, setBinds, label, needsAim, opts, binds, NAMES, DEFAULTS, CURSORS, get mode() { return mode; }, get aiming() { return aim ? aim.slot : amove ? 'amove' : null; }, get humans() { return humans; }, device, PAD: { 0: 'RT', 1: 'RB', 2: 'LB', ult: 'LT', dash: 'A', pause: 'Start' }, get canTwo() { return anyPad || keys || matchMedia('(any-pointer: fine)').matches; }, get joined() { return joined; }, alone() { joined = false; }, get capturing() { return capture ? capture.slot : null; }, set on(f) { cb = f || (() => {}); },
  capture(slot, done) { if (slot === null) { capture = null; return; } if (!(slot in DEFAULTS)) return; capture = { slot: String(slot), done }; } };
})();
