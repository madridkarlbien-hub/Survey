// Author: Karl Bien Madrid
(() => {
  const D = window.Door, S = window.Scene, $ = q => document.querySelector(q), $$ = q => document.querySelectorAll(q);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = (k, d) => { try { return JSON.parse(localStorage['door:' + k]) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage['door:' + k] = JSON.stringify(v); } catch {} };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const PAL = ['#eadfc4', '#dfe0c0', '#c9dcc8', '#c2d6dc', '#cbcbe2', '#dcc3d6', '#ecc9b0'];
  const idle = D.rng(9), titleV = { face: { ...D.face(idle), hair: 2, hat: 0, beard: 0, tone: .06, tall: 0, w: .39, skin: .85 }, signs: ['shadow', 'lip'], scar: 0 };
  let run, list, idx, v = titleV, mode = 'title', oil = 1, rung = false, log = [], daily = false, best = load('best', { score: 0, night: 0, wins: 0 }), book = load('case', {}), bolt = 0;
  let lamp = [.4, .2], aim = [.4, .2], keys = {}, moved = false, st = { rage: 0, flash: 0, x: 0, tx: 0, talk: 0, power: 1, hush: 1 }, born = 0, shake = 0, raf = 0, last = 0, clock = 0;

  // ---- sound, all made in code
  let ac, on = load('sound', true), wind;
  const audio = () => { if (!on) return; if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let x = 0; for (let i = 0; i < n; i++) { x = x * .985 + (Math.random() * 2 - 1) * .06; d[i] = x; } audio.b = b; wind = ac.createGain(); wind.gain.value = .22; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.4; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = .09; g.gain.value = 220; o.connect(g).connect(f.frequency); o.start(); s.connect(f).connect(wind).connect(ac.destination); s.start(); } ac.resume(); };
  const tone = (f, d, o = {}) => { if (!on || !ac) return; const t = ac.currentTime + (o.at || 0), a = ac.createOscillator(), g = ac.createGain(); a.type = o.type || 'triangle'; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .2, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); a.connect(g).connect(ac.destination); a.start(t); a.stop(t + d + .02); };
  const hiss = (d, o = {}) => { if (!on || !ac) return; const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = audio.b; s.playbackRate.value = o.rate || 4; f.type = 'lowpass'; f.frequency.value = o.f || 2400; g.gain.setValueAtTime(o.v || .8, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + d); };
  const knock = () => [0, .19, .38].forEach(at => { tone(130, .13, { at, to: 62, v: .5, type: 'sine' }); hiss(.05, { at, v: .7, f: 900 }); });
  const roar = () => { tone(190, .75, { type: 'sawtooth', to: 38, v: .28 }); tone(203, .7, { type: 'square', to: 41, v: .16 }); hiss(.6, { v: 1.4 }); };
  const chime = n => [0, 4, 7].forEach((s, i) => tone(392 * Math.pow(2, (s + Math.min(n, 12)) / 12), .5, { at: i * .06, v: .13 }));
  const wail = () => { tone(620, 1.1, { at: .7, to: 210, v: .09, type: 'sine' }); hiss(.8, { at: .9, v: .25, f: 1200 }); };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let nt; const note = (s, ms = 1500) => { $('#note').textContent = s; clearTimeout(nt); nt = setTimeout(() => $('#note').textContent = '', ms); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function hud() {
    const playing = mode === 'play' || mode === 'busy';
    $('#top').style.visibility = run && mode !== 'title' ? '' : 'hidden'; $('#act').style.visibility = playing ? '' : 'hidden';
    $('#in').disabled = $('#out').disabled = mode !== 'play';
    if (!run) return;
    const n = Math.max(D.max(run), run.candles); $('#lives').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < run.candles ? '' : 'no'}"></i>`).join(''); $('#lives').setAttribute('aria-label', `${run.candles} candles left`);
    const x = Math.min(5, 1 + Math.floor(run.streak / 3)); $('#pts').innerHTML = `${run.score}${x > 1 ? ` <em>x${x}</em>` : ''}`;
    $('#bell').hidden = !D.has(run, 'bell'); $('#bell').disabled = rung || mode !== 'play';
    const showBook = playing; $('#book').style.visibility = showBook ? '' : 'hidden';
    const pool = D.known(run);
    $('#book').innerHTML = `<h2>Night ${run.night}</h2>` + pool.map((s, i) => `<p class="${i === pool.length - 1 && run.night <= 6 ? 'new' : ''}${v.chalk && v.chalk.includes(s.id) ? ' cut' : ''}"><b>${s.name}</b>${s.text}</p>`).join('');
  }
  function card(h, full) { const c = $('#card'); c.className = full ? 'full' : ''; c.innerHTML = h; c.querySelector('button')?.focus({ preventScroll: true }); }

  function title() {
    mode = 'title'; v = titleV; st = { ...st, rage: 0, flash: 0, x: 0, tx: 0, power: 1 }; run = null; hud(); $('#say').textContent = ''; $('#book').style.visibility = 'hidden';
    const old = load('run', null);
    card(`<h1>The Monster<br>Next Door</h1><p>Neighbors are knocking. Some of them are not your neighbors. Move the lamp, find what is wrong, and decide who comes in.</p>
      <div class="row">${old ? `<button class="go" data-a="resume">Back to night ${old.night}</button><button data-a="new">New village</button>` : `<button class="go" data-a="new">Answer the door</button>`}<button data-a="daily">Today's village</button><button data-a="case">Casebook</button></div>
      ${best.score ? `<p class="dim">Best: ${best.score} points, night ${best.night}. Seventh dawns: ${best.wins}.</p>` : ''}`);
  }
  function casebook() { const all = Object.values(book).reduce((a, b) => a + b, 0); card(`<h2>Casebook</h2><p>${all ? `${all} ${all === 1 ? 'sign' : 'signs'} caught so far.` : 'Nothing caught yet.'}</p>${D.SIGNS.map(s => `<p><span class="${book[s.id] ? 'red' : 'dim'}">${s.name}${book[s.id] ? ` x${book[s.id]}` : ''}.</span> ${book[s.id] ? s.text : 'Not caught yet.'}</p>`).join('')}<button class="go" data-a="title">Back</button>`, true); }
  function start(seed, isDaily) { run = D.newRun(seed); run.daily = !!isDaily; intro(); }
  function intro() {
    save('run', run); mode = 'intro'; list = D.night(run); idx = -1; oil = D.oil(run); rung = false; log = []; st.rage = 0; st.x = st.tx = 9; hud();
    const p = D.known(run), fresh = run.night === 1 ? p : run.night < D.SIGNS.length ? p.slice(-1) : [], om = D.omen(run), m = list.filter(x => x.monster).length;
    card(`<h2>Night ${run.night}</h2><p>${list.length} people will knock. ${D.has(run, 'digger') ? `<span class="red">The gravedigger says ${m} ${m === 1 ? 'is' : 'are'} not people.</span>` : 'At least one is not a person.'}</p>${om ? `<p class="omen"><b>${D.OMENS[om][0]}.</b> ${D.OMENS[om][1]}</p>` : ''}
      ${fresh.length ? `<p class="dim">${run.night === 1 ? 'What to look for' : 'A new sign to look for'}</p>` + fresh.map(s => `<p><span class="red">${s.name}.</span> ${s.text}</p>`).join('') : '<p>You know all the signs now. Most of them will show only one.</p>'}
      ${run.night === 1 ? '<p class="dim">Monsters always show a sign. People never do. Three mistakes and it is over.</p>' : ''}<button class="go" data-a="open">Light the lamp</button>`, true);
  }
  async function next() {
    idx++; if (idx >= list.length) return dawn();
    if (oil <= 0) note('The lamp is out');
    mode = 'busy'; v = list[idx]; st.rage = st.flash = 0; st.x = -2.6; st.tx = 0; st.power = oil > 0 ? 1 : .16; born = clock; hud(); knock();
    const known = D.known(run).some(s => s.id === 'scar');
    if (v.second) note(`${v.name}, again?`, 2200);
    $('#say').innerHTML = `<span>${esc(v.second ? 'That was not me. I am the real one.' : v.line)}</span><small><span>${v.name}, ${v.job}.${v.trade ? ` <b>Offers ${D.TRADES[v.trade][1]}.</b>` : ''}${known ? ' Your list: ' + (v.list ? `scar on the ${v.list < 0 ? 'left' : 'right'} as you look at them.` : 'no scar.') : ''}</span></small>`;
    await wait(calm ? 100 : 480); mode = 'play'; hud(); if (v.growl) { note('The dog growls'); tone(75, .7, { type: 'sawtooth', to: 58, v: .16 }); }
    if (run.night === 1 && idx === 0 && !moved) note('Move the lamp', 2600);
  }
  async function decide(letIn) {
    if (mode !== 'play') return; mode = 'busy'; $('#book').classList.remove('open');
    const r = D.judge(run, v, letIn, oil / D.oil(run)); log.push({ v, r }); if (r.ok) { if (v.monster) { v.signs.forEach(k => book[k] = (book[k] || 0) + 1); save('case', book); } if (oil > 0) oil = Math.min(D.oil(run), oil + 3 * D.has(run, 'ember')); if (r.trade === 'lamplighter') oil = Math.min(D.oil(run) + 15, oil + 15); } hud(); $('#say').textContent = ''; navigator.vibrate?.(r.ok ? 15 : [60, 40, 120]);
    if (v.monster && (!letIn || r.salt)) { st.rage = 1; shake = calm ? 0 : 1; roar(); note(r.salt ? 'The salt burns it' : `+${r.points}`); if (!r.salt) chime(run.streak); await wait(620); st.tx = 3; st.fast = true; await wait(260); }
    else if (v.monster) { st.power = .5; await wait(260); st.flash = 1; tone(58, 1.3, { type: 'sine', v: .5 }); await wait(620); st.power = 0; hiss(.2, { v: 1 }); await wait(450); note(`It was a monster. It ${v.signs.map(s => D.SIGNS.find(x => x.id === s).miss).join(' and ')}.`, 2600); if (r.lost) $('#say').textContent = `It took your ${D.GIFTS.find(g => g.id === r.lost).name.toLowerCase()}.`; shake = calm ? 0 : .7; roar(); await wait(2100); }
    else if (letIn) { chime(run.streak); note(r.trade ? `You got ${r.got ? D.GIFTS.find(g => g.id === r.got).name.toLowerCase() : D.TRADES[r.trade][1]}` : `+${r.points}`, r.trade ? 2000 : 1500); st.tx = 2.6; await wait(r.trade ? 900 : 420); }
    else { st.tx = -2.6; wail(); await wait(700); note(`${v.name} was only a person`, 1900); await wait(1300); }
    st.fast = false; if (run.candles <= 0) return over(false); next();
  }
  function dawn() {
    mode = 'dawn'; const spare = Math.max(0, Math.round(oil)); run.score += spare; v = titleV; st.x = st.tx = 9; hud(); $('#say').textContent = '';
    const wrong = log.filter(x => !x.r.ok), clean = !wrong.length, purse = clean ? 60 * D.has(run, 'purse') : 0; run.score += purse; [0, 5, 9, 12].forEach((s, i) => tone(196 * Math.pow(2, s / 12), 1.2, { at: i * .14, v: .1 }));
    if (run.night === D.LAST && !run.past) return over(true);
    const g = D.offers(run), who = log.filter(x => x.r.letIn && !x.v.monster).map(x => x.v.name);
    card(`<h2>${clean ? 'Everyone lived' : 'Dawn'}</h2><ul>${log.map((x, i) => `<li style="--i:${i}" class="${x.r.ok ? '' : 'red'}">${x.v.name}: ${x.v.monster ? 'monster' : 'person'}, ${x.r.letIn ? 'let in' : 'turned away'}</li>`).join('')}<li style="--i:${log.length}">Oil left: +${spare}${purse ? `. Purse: +${purse}` : ''}</li></ul>
      <p>${who.length ? `${who.slice(0, 3).join(who.length === 2 ? ' and ' : ', ')} ${who.length > 1 ? 'want' : 'wants'} to thank you.` : 'Nobody is left to thank you, but the house has something.'} Take one.</p><div class="gifts">${g.map(x => `<button data-g="${x.id}"><b>${x.name}</b>${x.text}</button>`).join('')}</div>`, true);
  }
  function over(won) {
    mode = 'over'; if (won) run.past = true; save('run', null); const rec = run.score > best.score; best = { score: Math.max(best.score, run.score), night: Math.max(best.night, run.night), wins: best.wins + (won ? 1 : 0), far: Math.max(best.far || 0, run.night) }; save('best', best); hud();
    const w = log.filter(x => !x.r.ok).pop(), n = Math.max(0, D.LAST - run.night);
    card(`<h2>${won ? 'The seventh dawn' : 'The last candle is out'}</h2><p>${won ? 'The knocking has stopped. But the door is still there.' : w.v.monster ? `You let ${w.v.name} in. It ${w.v.signs.map(s => D.SIGNS.find(x => x.id === s).miss).join(' and ')}.` : `${w.v.name} was only a person, and you left them outside.`}</p>
      <p><span class="red">${run.score} points${rec ? ', your best' : ''}.</span> ${run.caught} monsters caught. Longest streak ${run.best}.${won ? '' : ` ${n ? `${n} more ${n === 1 ? 'night' : 'nights'} to the end.` : `You held out for ${run.night} nights.`}`}</p>
      <div class="row">${won ? '<button class="go" data-a="past">Keep the door open</button>' : ''}<button class="${won ? '' : 'go'}" data-a="${run.daily ? 'daily' : 'new'}">Knock again</button><button data-a="title">Title</button></div>`, true); run.done = !won;
  }

  // ---- frame
  function frame(ms) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; clock += dt;
    if (document.hidden) return;
    if (mode === 'play' && !document.querySelector('#book.open') && oil > 0 && !(D.has(run, 'clock') && clock - born < 4.5)) { oil -= dt; if (oil <= 0) { oil = 0; st.power = .16; note('The lamp is out'); hiss(.4, { v: .9 }); } }
    const om = run && mode === 'play' ? D.omen(run) : null; if (om === 'rush' && !$('#book.open')) { const l = 12.5 - (clock - born); if (l < 4 && l > 0) note(`Leaving in ${Math.ceil(l)}`, 400); if (l <= 0) decide(false); }
    if (om === 'storm') { if (clock > (st.bolt || 0)) { if (st.bolt) { bolt = 1; hiss(1.6, { v: 1.6, f: 500, rate: 1.4, at: .35 }); } st.bolt = clock + 4 + Math.random() * 4; } } bolt = Math.max(0, bolt - dt * (calm ? 1 : 2.4));
    if (run) { const f = Math.min(1, oil / D.oil(run)); $('#oil i').style.width = 100 * f + '%'; $('#oil').classList.toggle('low', f < .25); if (wind) wind.gain.value = .22 + (1 - f) * .2; }
    if (mode === 'title' && !moved) aim = [Math.sin(clock * .6) * .6, .15 + Math.sin(clock * .9) * .4];
    const k = dt * 1.6; if (keys.ArrowLeft) aim[0] -= k; if (keys.ArrowRight) aim[0] += k; if (keys.ArrowUp) aim[1] += k; if (keys.ArrowDown) aim[1] -= k;
    aim[0] = Math.max(-1.6, Math.min(1.6, aim[0])); aim[1] = Math.max(-1.1, Math.min(1, aim[1]));
    const gust = om === 'wind' && !calm ? [Math.sin(clock * 1.3) * .34 + Math.sin(clock * 2.9) * .16, Math.sin(clock * 1.7) * .22] : om === 'wind' ? [.2 * Math.sin(clock * .8), 0] : [0, 0]; for (const i of [0, 1]) lamp[i] += (aim[i] + gust[i] - lamp[i]) * Math.min(1, dt * 14);
    st.x += (st.tx - st.x) * Math.min(1, dt * (st.fast ? 16 : 8)); shake = Math.max(0, shake - dt * 2.2);
    $('#c').style.transform = shake ? `translate(${(Math.random() - .5) * 26 * shake}px,${(Math.random() - .5) * 26 * shake}px)` : '';
    if (mode === 'intro' || mode === 'dawn' || mode === 'over') return;
    const age = clock - born, sp = age % 4.2, talking = age > .4 && sp < 1.7 && mode !== 'title', br = (age + .8) % 3;
    const flick = calm ? 1 : .94 + .06 * Math.sin(clock * 23) * Math.sin(clock * 7.3);
    S.draw({ v, t: clock, lamp, wide: (1 + .4 * (run ? D.has(run, 'glass') : 0)) * (run && D.omen(run) === 'fog' ? .5 : 1) + bolt * 5, power: Math.max(st.power * flick, bolt * 1.1), rage: st.rage, flash: st.flash, talk: talking ? .35 + .65 * Math.abs(Math.sin(age * 9)) : 0, blink: !st.rage && !v.signs.includes('blink') && (clock - born + 2.4) % 3.4 < .15 ? 1 : 0, breath: v.signs.includes('breath') || br > 1.7 ? -1 : br / 1.7, x: st.x, yaw: Math.max(-.22, Math.min(.22, lamp[0] * .16)), ink: hex('#0c0a12'), bone: hex(run && D.omen(run) === 'moon' ? '#f0a08c' : PAL[(run ? run.night - 1 : 0) % 7]) });
  }
  const seedNow = () => Math.floor(Math.random() * 1e6) + 1, day = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.id !== 'snd') audio(); const a = b.dataset.a;
    if (a === 'new') start(seedNow()); if (a === 'daily') start(day(), true); if (a === 'resume') { run = load('run', null); intro(); } if (a === 'title') title(); if (a === 'case') casebook(); if (a === 'past') { run.night++; save('run', run); intro(); }
    if (a === 'open') { card(''); next(); }
    if (b.dataset.g) { D.take(run, b.dataset.g); run.night++; chime(4); intro(); }
    if (b.id === 'in') decide(true); if (b.id === 'out') decide(false);
    if (b.id === 'signs') $('#book').classList.toggle('open');
    if (b.id === 'bell' && mode === 'play' && !rung) { rung = true; hud(); tone(523, 1.6, { v: .2 }); tone(1318, 1.2, { v: .08 }); if (v.monster) { const w = v; st.flash = 1; setTimeout(() => { if (v === w && mode === 'play') st.flash = 0; }, 900); } else note('Nothing happens'); }
    if (b.id === 'snd') { on = !on; save('sound', on); b.textContent = on ? 'Sound on' : 'Sound off'; if (on) audio(); else { ac?.close(); ac = null; wind = null; } }
  });
  const point = e => { moved = true; aim = S.toWorld(e.clientX, e.clientY - (e.pointerType === 'touch' ? 58 : 0)); };
  $('#stage').addEventListener('pointermove', point); $('#stage').addEventListener('pointerdown', point);
  addEventListener('keydown', e => { if (e.repeat && !e.key.startsWith('Arrow')) return; keys[e.key] = true; if (e.key.startsWith('Arrow')) { moved = true; e.preventDefault(); } const k = e.key.toLowerCase(); if (k === 'a') decide(true); if (k === 'd') decide(false); if (k === 'b') $('#bell').click(); });
  addEventListener('keyup', e => delete keys[e.key]); addEventListener('blur', () => keys = {});
  if (!S.init($('#c'))) { $('#top').style.visibility = $('#act').style.visibility = 'hidden'; card('<h2>No lamp</h2><p>This game needs WebGL, and this browser has it turned off. Try another browser.</p>', true); return; }
  addEventListener('resize', S.size); new ResizeObserver(S.size).observe($('#stage'));
  $('#snd').textContent = on ? 'Sound on' : 'Sound off';
  window.__door = { get: () => ({ mode, v, run, oil, idx }), aim: (x, y) => { moved = true; aim = [x, y]; lamp = [x, y]; }, show: x => { v = x; mode = 'play'; st.x = st.tx = 0; st.power = 1; born = clock; }, st: () => st };
  title(); raf = requestAnimationFrame(frame);
})();
