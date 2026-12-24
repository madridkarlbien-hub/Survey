// Tournament Arc 2: the score and every sound, all synthesized. Author: Karl Bien Madrid
/* For the team
   Sound.init()              call inside the first click, tap or key. Free to call again.
   Sound.scene(name, data)   title, captain, camp, draft, path, versus, fight, boss, win, lose, champion, off. Safe to call every frame.
                             fight data: {arena, danger 0..1, rival, boss, fight}. All optional: without danger it is read from the fight itself.
   Sound.event(e, fight)     one event, or a whole list, straight from Fight.step(). Wind-ups follow unit.wind by themselves, at any game speed.
   Sound.ui(name)            hover click tab back pick place swap sell buy deny coin open close card gear merge levelup rank save tick go equip type
   Sound.volume(kind, v)     master, music, sfx, crowd. 0 to 1.
   Sound.pause(on)           fight sounds stop, music steps into the next room.
   Sound.cue(name, opts)     any sound by name, for special moments: gong, drumcall, ko, roar, gasp, form, cutin, impact, swell ...
   Sound.lite(on)            fewer background parts. On by itself on phones.
   How it works: 1. kit() paints instruments and effects into arrays, in a worker.  2. SCORE is the written music.
   3. engine() mixes and plays, on a live or an offline context, so tests hear what the player hears.  4. Sound reads the game and decides. */
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================= 1. the paint box ================= */
function kit(sr) {
  const TAU = Math.PI * 2, { sin, cos, exp, pow, min, max, abs, floor, round, tanh, PI } = Math;
  const sd = new Int32Array(1), R = () => { let x = sd[0]; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; sd[0] = x; return (x >>> 0) / 4294967296; }; // a typed seed: a plain variable here is boxed and 20 times slower
  const rr = (a, b) => a + R() * (b - a), B = d => new Float32Array(Math.ceil(d * sr)), hz = m => 440 * pow(2, (m - 69) / 12);
  // sine sweep f0 to f1 with an exponential fall. o: k steepness, atk, fm ratio, ix index, vib rate, vd depth, sh curve (added odd harmonics)
  function S(b, t, d, f0, f1, a, o = {}) {
    const n = floor(d * sr), s = floor(t * sr), k = (o.k ?? 1) * 4.6 / n, at = max(1, (o.atk ?? .002) * sr), g = pow(max(1, f1) / max(1, f0), 1 / n), rel = min(n * .2, .02 * sr); let f = f0, p = o.ph || 0, q = 0, e = 1; const ek = exp(-k), sk = o.sh ? 1 / tanh(o.sh) : 1;
    if (!o.fm && !o.sh && !o.vib) { let x = cos(TAU * p), y = sin(TAU * p), cw = 1, sw = 0; const end = min(n, b.length - s), g32 = pow(g, 32); for (let i = 0; i < end; i++) { if ((i & 31) === 0) { const w = TAU * f / sr; cw = cos(w); sw = sin(w); f *= g32; const m = 1.5 - .5 * (x * x + y * y); x *= m; y *= m; } const nx = x * cw - y * sw; y = x * sw + y * cw; x = nx; e *= ek; b[s + i] += a * y * (i < at ? i / at : 1) * e * (i > n - rel ? (n - i) / rel : 1); } return; }
    for (let i = 0; i < n && s + i < b.length; i++) { f *= g; e *= ek; p += f / sr * (o.vib ? 1 + (o.vd || .02) * sin(TAU * o.vib * i / sr) : 1); let v; if (o.fm) { q += f * o.fm / sr; v = sin(TAU * p + o.ix * exp(-k * i * (o.ik ?? 1)) * sin(TAU * q)); } else v = sin(TAU * p); if (o.sh) v = tanh(v * o.sh) * sk; b[s + i] += a * v * (i < at ? i / at : 1) * e * (i > n - rel ? (n - i) / rel : 1); }
  }
  // noise through a sweeping filter. ty: lp, bp, hp
  function Z(b, t, d, ty, f0, f1, q, a, o = {}) {
    const n = floor(d * sr), s = floor(t * sr), k = (o.k ?? 1) * 4.6 / n, at = max(1, (o.atk ?? .002) * sr), rel = min(n * .2, .03 * sr), g = pow(f1 / f0, 1 / n), dmp = 1 / q; let f = f0, lo = 0, bp = 0, c = 0, e = 1; const ek = exp(-k);
    for (let i = 0; i < n && s + i < b.length; i++) { f *= g; e *= ek; if (!(i & 15)) c = min(1.2, 2 * sin(PI * min(f, sr * .2) / sr)); const x = (R() * 2 - 1) * (o.gr ? (R() < o.gr ? 3 : .15) : 1); lo += c * bp; const hi = x - lo - dmp * bp; bp += c * hi; b[s + i] += a * (ty === 'lp' ? lo : ty === 'hp' ? hi : bp) * (i < at ? i / at : 1) * e * (i > n - rel ? (n - i) / rel : 1) * (o.am ? .55 + .45 * sin(TAU * o.am * i / sr) : 1); }
  }
  // struck object: a set of partials, each with its own decay in seconds
  function M(b, t, f, parts, a, len = 1) { for (const [q, g, d] of parts) { const w = TAU * f * q / sr; if (f * q > sr * .45) continue; const s = floor(t * sr), k = exp(-6.9 / (d * len * sr)), n = min(b.length - s, floor(d * len * sr)), c = 2 * cos(w), ph = R() * .6; let y1 = sin(ph - w), y2 = sin(ph - 2 * w), e = a * g; for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; b[s + i] += y * e * (i < 24 ? i / 24 : 1); e *= k; } } }
  // a throat: pulses and breath through three moving formants
  const VOW = { a: [760, 1220, 2600], o: [470, 860, 2500], u: [330, 720, 2300], e: [510, 1800, 2520], i: [300, 2200, 2950], ae: [860, 1700, 2600] };
  function V(b, t, d, f0, f1, v0, v1, a, o = {}) {
    const n = floor(d * sr), s = floor(t * sr), A = VOW[v0], C = VOW[v1], at = max(1, (o.atk ?? .03) * sr), rl = max(1, (o.rel ?? d * .5) * sr), br = (o.br ?? .15) * 1.6, tone = 1 - (o.br ?? .15), size = o.size || 1, vd = o.vd ?? .015, vr = TAU * (o.vib ?? 5.5) / sr, rough = (o.rough || 0) / sr * f0, arc = !!o.arc, gate = (o.gate || 0) * TAU / sr;
    let p = R(), dp = 0, c0 = .1, c1 = .1, c2 = .1, l0 = 0, l1 = 0, l2 = 0, b0 = 0, b1 = 0, b2 = 0; const cf = (j, u) => 2 * sin(PI * min((A[j] + (C[j] - A[j]) * u) * size, 8000) / sr), end = min(n, b.length - s);
    for (let i = 0; i < end; i++) {
      if ((i & 31) === 0) { const u = i / n, bend = arc ? sin(PI * u) : u; dp = (f0 + (f1 - f0) * bend) * (1 + vd * sin(vr * i)) / sr; c0 = cf(0, u); c1 = cf(1, u); c2 = cf(2, u); }
      p += dp + rough * (R() - .5); if (p > 1) p -= 1; let x = (1 - 2 * p) * tone + (R() * 2 - 1) * br; if (gate > 0 && sin(gate * i) < -.1) x *= .1;
      l0 += c0 * b0; b0 += c0 * (x - l0 - .16 * b0); l1 += c1 * b1; b1 += c1 * (x - l1 - .16 * b1); l2 += c2 * b2; b2 += c2 * (x - l2 - .16 * b2);
      b[s + i] += a * .35 * (b0 + .55 * b1 + .22 * b2) * (i < at ? i / at : 1) * min(1, (n - i) / rl);
    }
  }
  const drive = (b, k) => { for (let i = 0; i < b.length; i++) b[i] = tanh(b[i] * k) * (.55 + .75 * exp(-i / (.035 * sr))); return b; }; // warmth, then the punch it took away
  const verb = (b, ds, g, lp = .4) => { let z = 0; const c = b.slice(); for (const d of ds) { const s = floor(d * sr); z = 0; for (let i = s; i < b.length; i++) { z += lp * (c[i - s] - z); b[i] += z * g; } g *= .7; } return b; };
  // even out: same loudest 50 ms for every sound, never above the peak limit, no click at either end
  function even(chs, want = .3, pk = .92, tail = true) {
    if (tail) { let top = 0, end = 0; for (const b of chs) for (let i = 0; i < b.length; i++) { const q = abs(b[i]); if (q > top) top = q; } for (const b of chs) for (let i = b.length - 1; i > end; i--) if (abs(b[i]) > top * .002) { end = i; break; } end = min(chs[0].length, end + 900); chs = chs.map(b => b.slice(0, end)); }
    let r = 0, p = 0; const w = floor(.05 * sr); for (const b of chs) { let dc = 0; for (let i = 0; i < b.length; i++) dc += b[i]; dc /= b.length; if (tail) for (let i = 0; i < b.length; i++) b[i] -= dc; let e = 0; for (let i = 0; i < b.length; i++) { e += b[i] * b[i]; if (i >= w) e -= b[i - w] * b[i - w]; if (e > r) r = e; const q = abs(b[i]); if (q > p) p = q; } }
    const g = min(want / Math.sqrt(r / w + 1e-12), pk / (p + 1e-9)); for (const b of chs) { for (let i = 0; i < b.length; i++) b[i] *= g; const n = b.length, a = 32, z = min(n >> 2, floor(.025 * sr)); for (let i = 0; i < a; i++) b[i] *= i / a; if (tail) for (let i = 0; i < z; i++) b[n - 1 - i] *= i / z; } return chs;
  }

  /* ---- instruments that hold: everything fits a whole number of cycles in the loop, so the loop has no seam ---- */
  function hold(m, o) {
    const f = hz(m), secs = o.L || 1.2, C = max(8, round(f * secs)), L = 2 * round(C / f * sr / 2), A = 2 * floor((o.A || .2) * sr / 2), n = A + L + 64, T = 2048, nh = min(o.nh || 48, floor(sr * .42 / f)), chs = Array.from({ length: o.st ? 2 : 1 }, () => new Float32Array(n));
    const table = h => { const t = new Float32Array(T + 1); for (let k = 1; k <= nh; k++) { const a = h(k, k * f); if (a < 1e-4) continue; const ph = o.saw ? 0 : R() * TAU; for (let i = 0; i <= T; i++) t[i] += a * sin(TAU * k * i / T + ph); } return t; };
    const hi = table(o.h), lo = o.h0 ? table(o.h0) : hi;
    o.v.forEach((v, vi) => { const cyc = C * (v.oct || 1) + (v.c ? Math.sign(v.c) * max(1, round(abs(v.c) / 1200 * .693 * C)) : 0), inc = cyc / L, vr = max(1, round((v.r || 5.3) * L / sr)), dep = (v.d || 0) / 1200 * .693 * inc, out = o.st ? [chs[vi % 2], chs[(vi + 1) % 2]] : [chs[0], null]; let p = R(); const ph = R() * TAU, amp = v.a ?? 1;
      for (let i = 0; i < n; i++) { p += inc + dep * sin(TAU * vr * i / L + ph) * min(1, i / (A * 1.5) + (i >= A ? 1 : 0)); while (p >= 1) p -= 1; const q = p * T, j = q | 0, w = q - j, e = i < A ? i / A : 1, y = e < 1 && o.h0 ? (lo[j] + (lo[j + 1] - lo[j]) * w) * (1 - e) + (hi[j] + (hi[j + 1] - hi[j]) * w) * e : hi[j] + (hi[j + 1] - hi[j]) * w; out[0][i] += y * amp; if (out[1]) out[1][i] += y * amp * .25; } });
    if (o.air) for (const b of chs) { const nz = new Float32Array(L); for (let i = 0; i < L; i++) nz[i] = R() * 2 - 1; let l = 0, bp = 0; const c = 2 * sin(PI * min(o.airF ? o.airF : f * 2, 7000) / sr); for (let i = 0; i < L * 2; i++) { l += c * bp; bp += c * (nz[i % L] - l - .5 * bp); if (i >= L) nz[i - L] = nz[i - L] * 0 + bp; } for (let i = 0; i < n; i++) b[i] += nz[i % L] * o.air * (i < A ? 1 + (o.chiff || 0) * exp(-i / (.02 * sr)) : 1); }
    const at = (o.atk || .02) * sr; for (const b of chs) for (let i = 0; i < min(n, A); i++) { const u = min(1, i / at); b[i] *= u * u * (3 - 2 * u) * (o.punch ? 1 + o.punch * exp(-i / (.06 * sr)) * (1 - i / A) : 1); }
    // measure only the loop, so long and short notes match
    let r = 0; for (const b of chs) for (let i = A; i < A + L; i++) r += b[i] * b[i]; const g = .2 / Math.sqrt(r / (L * chs.length)); for (const b of chs) for (let i = 0; i < n; i++) b[i] *= g; for (const b of chs) for (let i = 0; i < 24; i++) b[i] *= i / 24;
    return { ch: chs, loop: [A / sr, (A + L) / sr] };
  }
  const bump = (f, c, w) => exp(-pow((f - c) / w, 2)), hit = (d, fn, want = .3) => { const b = B(d); fn(b); return { ch: even([b], want) }; };
  /* ---- the guitar: strings, then an amplifier (two tanh stages) and a speaker, painted at twice the rate so the distortion stays clean ---- */
  function amp(x, o = {}) {
    const r2 = sr * 2, g = o.g ?? 9, n = x.length >> 1, out = new Float32Array(n), hp = 1 - exp(-TAU * (o.cut ?? 130) / r2), hp2 = 1 - exp(-TAU * 75 / r2), f1 = 2 * sin(PI * (o.lp ?? 3600) / r2), f2 = 2 * sin(PI * (o.lp ?? 3600) * 1.15 / r2), pk = 2 * sin(PI * (o.mid ?? 1500) / r2); let a = 0, z = 0, l1 = 0, b1 = 0, l2 = 0, b2 = 0, pl = 0, pb = 0; const bias = tanh(.2);
    for (let i = 0; i < x.length; i++) { a += hp * (x[i] - a); let v = tanh((x[i] - a) * g + .2) - bias; v = tanh(v * 1.9); l1 += f1 * b1; b1 += f1 * (v - l1 - 1.25 * b1); l2 += f2 * b2; b2 += f2 * (l1 - l2 - .9 * b2); pl += pk * pb; pb += pk * (l2 - pl - .9 * pb); v = l2 + pb * (o.mg ?? .5); z += hp2 * (v - z); if (!(i & 1)) out[i >> 1] = v - z; }
    return out;
  }
  // ints: the strings of the chord as ratios. Everything closes on itself inside the loop
  function guitar(m, o) {
    const f = hz(m), L = 4 * round((o.L || 1.5) * sr / 4), A = 2 * floor((o.A || .26) * sr / 2), n = (A + L) * 2, C = 2 * round(f * L / sr / 2), T = 2048, chs = [];
    const t = new Float32Array(T + 1); for (let k = 1; k <= 40 && k * f < 5200; k++) for (let i = 0; i <= T; i++) t[i] += abs(sin(PI * k * .14)) / pow(k, .85) * sin(TAU * k * i / T + k * k * .7);
    for (let c = 0; c < (o.st ? 2 : 1); c++) {
      const x = new Float32Array(n); o.ints.forEach((q, j) => { const cyc = round(C * q) + (j ? (c ? -1 : 1) * j : c), inc = cyc / (L * 2), vr = max(1, round((o.vr || 5.6) * L / sr)), dep = (o.vd || 0) / 1200 * .693 * inc; let p = R();
        for (let i = 0; i < n; i++) { p += inc + (dep ? dep * sin(TAU * vr * i / (L * 2)) * min(1, pow(i / (A * 2), 2)) : 0); if (p >= 1) p -= 1; const u = p * T, w = u | 0; x[i] += (t[w] + (t[w + 1] - t[w]) * (u - w)) * (j ? .8 : 1); } });
      for (let i = 0; i < n; i++) { const s = i / (sr * 2), fade = max(0, 1 - i / (A * 2)); x[i] *= min(1, s / .003) * .3 * (1 + 1.5 * exp(-s / .05) * fade); if (s < .012) x[i] += (R() * 2 - 1) * .5 * (1 - s / .012); }
      chs.push(amp(x, o));
    }
    let r = 0; for (const b of chs) for (let i = A; i < A + L; i++) r += b[i] * b[i]; const g = .2 / Math.sqrt(r / (L * chs.length)); for (const b of chs) { for (let i = 0; i < b.length; i++) b[i] *= g; for (let i = 0; i < 24; i++) b[i] *= i / 24; }
    // a few samples past the loop end keep the seam smooth
    return { ch: chs.map(b => { const q = new Float32Array(b.length + 32); q.set(b); for (let i = 0; i < 32; i++) q[b.length + i] = b[A + i]; return q; }), loop: [A / sr, (A + L) / sr] };
  }
  // the hand on the strings: short and heavy
  function chug(m, d = .3) {
    const f = hz(m), x = new Float32Array(ceil2(d * sr * 2)); for (const q of [1, 1.5, 2]) for (let k = 1; k < 26 && k * f * q < 4200; k++) { const w = TAU * f * q * k / (sr * 2), c = 2 * cos(w), dk = exp(-(11 + 3.4 * k) / (sr * 2)), ph = R() * TAU; let y1 = sin(ph - w), y2 = sin(ph - 2 * w), e = .4 * abs(sin(PI * k * .13)) / pow(k, .8); for (let i = 0; i < x.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; x[i] += y * e; e *= dk; } }
    for (let i = 0; i < x.length; i++) x[i] *= min(1, (x.length - i) / 2000); return { ch: even([amp(x, { g: 7, lp: 2900, mg: .3 })], .2) };
  }
  const ceil2 = n => 2 * Math.ceil(n / 2);
  // plucked string: k partials with a pick position, a body knock
  const pluck = (m, d, o) => hit(d, b => { const f = hz(m), q = pow(2, (55 - m) / 26), p = []; for (let k = 1; k < 30 && k * f < (o.top || 7000); k++) p.push([k * Math.sqrt(1 + (o.inh || .0002) * k * k), abs(sin(PI * k * (o.at || .17))) / pow(k, o.sl || .95), d * .9 * q / (1 + (o.dk || .28) * k)]); M(b, 0, f, p, .5); if (o.body) M(b, 0, o.body, [[1, .3, .09], [1.9, .2, .06]], .5); Z(b, 0, o.nl || .014, 'bp', o.nf || 1800, (o.nf || 1800) * .6, 1, o.na ?? .3); if (o.buzz) for (let i = 0; i < b.length; i++) { const v = b[i] * o.buzz; b[i] = tanh(v + .3) - tanh(.3) + (v > .35 ? (v - .35) * .4 : 0); } }, .2);

  // name: [lowest, highest, step, maker]
  const TONES = {
    gtr: [38, 56, 3, m => guitar(m, { st: 1, ints: [1, 1.5, 2], g: 7, lp: 3000, mid: 900, mg: .55 })],
    mute: [38, 56, 3, m => chug(m)],
    lead: [57, 89, 4, m => guitar(m, { ints: [1], g: 11, lp: 3100, mid: 1300, mg: .9, vd: 26, cut: 260, A: .3, L: 1.3 })],
    bass: [28, 48, 4, m => hit(1.5, b => { const f = hz(m), p = []; for (let k = 1; k < 18 && k * f < 2600; k++) p.push([k * (1 + .00012 * k * k), (.35 + abs(sin(PI * k * .19))) / pow(k, .9), 1.4 / (1 + .3 * k)]); M(b, 0, f, p, .45); Z(b, 0, .012, 'bp', 1500, 900, 1, .35); for (let i = 0; i < b.length; i++) b[i] = tanh(b[i] * 1.7); }, .22)],
    piano: [36, 91, 5, m => hit(clamp2(3.6 * pow(2, (55 - m) / 30), .9, 3.4), b => { const f = hz(m), q = pow(2, (55 - m) / 26), p = []; for (let k = 1; k < 20 && k * f < 8000; k++) { const a = (abs(sin(PI * k * .12)) + .12) / pow(k, 1.15 + (m - 60) * .006), d = 3.4 * q / (1 + .3 * k); p.push([k * Math.sqrt(1 + .00035 * k * k), a, d], [k * Math.sqrt(1 + .00035 * k * k) * 1.0009, a * .7, d * .7]); } M(b, 0, f, p, .5); M(b, 0, 160, [[1, .1, .06], [2.7, .08, .04]], .5); Z(b, 0, .02, 'bp', 1700, 900, .9, .14); }, .2)],
    koto: [50, 91, 5, m => pluck(m, 2, { at: .11, sl: .8, inh: .0001, dk: .22, nf: 3200, na: .4, body: 240 })],
    sham: [48, 88, 5, m => pluck(m, .9, { at: .07, sl: .62, dk: .3, nf: 2600, na: .9, nl: .02, body: 300, buzz: 2.2, top: 6500 })],
    pizz: [33, 86, 5, m => pluck(m, 1.3, { body: 190, nf: 1500, top: 6000, dk: .3, sl: 1.05 })],
    box: [60, 100, 5, m => hit(2.2, b => { const f = hz(m), q = pow(2, (72 - m) / 30); M(b, 0, f, [[1, 1, 2.2 * q], [2, .18, 1.2 * q], [3.01, .1, .8 * q], [5.4, .22, .28 * q], [8.9, .1, .12 * q]], .5); Z(b, 0, .012, 'bp', 5200, 3800, 2, .25); }, .2)],
    chime: [55, 84, 5, m => hit(3.6, b => { const f = hz(m) / 2; M(b, 0, f, [[2, 1, 3.4], [3.01, .55, 2.4], [4.15, .5, 2], [5.43, .3, 1.4], [6.79, .2, 1], [1, .3, 3.2], [8.3, .12, .5]], .5); Z(b, 0, .02, 'bp', 2600, 1800, 1, .3); }, .2)],
    timp: [36, 52, 4, m => hit(1.8, b => { const f = hz(m); M(b, 0, f, [[1, 1, 1.7], [1.5, .55, 1.1], [1.98, .4, .8], [2.44, .2, .5], [.62, .25, .16]], .6); S(b, 0, .07, f * 1.7, f, .4); Z(b, 0, .05, 'lp', 900, 200, 1, .5); }, .24)],
    shaku: [57, 90, 5, m => hold(m, { h: k => [0, 1, .3, .12, .05, .03][k] || 0, v: [{ c: 0, d: 14, r: 5 }, { c: 6, a: .3, d: 9, r: 4.4 }], atk: .05, A: .26, air: .13, chiff: 9, airF: 2600 })],
    vln: [55, 91, 4, m => hold(m, { saw: 1, L: 1.4, nh: 40, h: (k, f) => 1 / k * (f > 3000 ? 3000 / f : 1) * (.6 + .6 * bump(f, 520, 220) + .5 * bump(f, 1150, 350) + .6 * bump(f, 2600, 700)), h0: (k, f) => 1 / pow(k, 1.5), v: [{ c: 0, d: 17, r: 5.9 }, { c: 6, a: .5, d: 14, r: 5.3 }], atk: .035, A: .2, air: .02, airF: 3600, punch: .4 })],
    str: [36, 91, 5, m => hold(m, { st: 1, saw: 1, L: 1.6, nh: 40, h: (k, f) => 1 / k * (f > 2600 ? 2600 / f : 1) * (.7 + .5 * bump(f, 480, 260) + .3 * bump(f, 1300, 500)), h0: (k, f) => 1 / pow(k, 1.6), v: [{ c: 0, d: 10, r: 5.4 }, { c: 8, d: 12, r: 4.9 }, { c: -9, d: 9, r: 5.9 }, { c: 15, d: 13, r: 5.1 }, { c: -16, d: 10, r: 6.1 }, { c: 4, d: 8, r: 4.6 }], atk: .06, A: .26, air: .025, airF: 3200 })],
    celli: [33, 63, 5, m => hold(m, { st: 1, saw: 1, L: 2, nh: 44, h: (k, f) => 1 / k * (f > 1900 ? pow(1900 / f, 1.3) : 1) * (.7 + .8 * bump(f, 260, 130) + .3 * bump(f, 900, 300)), h0: (k, f) => 1 / pow(k, .9) * (f > 3600 ? .2 : 1), v: [{ c: 0, d: 4 }, { c: 7, d: 5, r: 4.8 }, { c: -8, d: 4, r: 5.8 }, { c: 13, a: .6 }], atk: .015, A: .14, punch: 1.3, air: .02, airF: 2400 })],
    choir: [48, 86, 5, m => hold(m, { st: 1, L: 1.7, nh: 44, h: (k, f) => 1 / pow(k, .7) * (.04 + bump(f, 640, 210) + .5 * bump(f, 1080, 220) + .16 * bump(f, 2650, 420)), h0: (k, f) => 1 / pow(k, 1.2) * (.05 + bump(f, 400, 180)), v: [{ c: 0, d: 16, r: 5.2 }, { c: 10, d: 20, r: 4.8 }, { c: -11, d: 17, r: 5.7 }, { c: 19, d: 15, r: 5 }, { c: -20, d: 22, r: 4.4 }, { c: 5, d: 18, r: 6 }], atk: .14, A: .34, air: .03, airF: 1900 })],
    brass: [45, 86, 5, m => hold(m, { st: 1, h: (k, f) => 1 / pow(k, .5) * (f > 1900 ? pow(1900 / f, 1.5) : 1), h0: k => 1 / pow(k, 2), v: [{ c: 0, d: 4, r: 5 }, { c: 6, d: 5, r: 4.6, a: .8 }, { c: -7, a: .7 }, { c: 11, a: .5, d: 6 }], atk: .022, A: .1, punch: .9, air: .012 })],
    syn: [50, 91, 5, m => hold(m, { st: 1, saw: 1, L: 1.2, nh: 48, h: (k, f) => 1 / k * (k % 2 ? 1 : .6) * (f > 4200 ? pow(4200 / f, 2) : 1), v: [{ c: 0, d: 6, r: 5.5 }, { c: 11, d: 6, r: 5 }, { c: -12, d: 6, r: 6 }, { c: 0, a: .35, oct: 2 }], atk: .006, A: .08, punch: .6 })],
  };
  const clamp2 = (v, a, b) => max(a, min(b, v));
  const vox = (b, t, d, f0, f1, v0, v1, a, n, o = {}) => { for (let i = 0; i < n; i++) { const f = R() < .6 ? rr(.9, 1.15) : rr(1.7, 2.2); V(b, t + rr(0, o.sp ?? .04), d * rr(.85, 1.15), f0 * f, f1 * f, v0, v1, a * rr(.4, .9), { br: o.br ?? .3, rough: o.ro ?? .15, atk: o.atk ?? .02, rel: d * .5, arc: o.arc }); } };
  const room = b => verb(b, [.031, .053, .087], .35, .35);
  const DRUMS = {
    kick: [3, () => hit(.42, b => { S(b, 0, .36, rr(150, 165), 46, 1, { k: 1.1 }); S(b, 0, .05, 420, 120, .5); Z(b, 0, .012, 'bp', 3200, 2000, .8, .8); }, .32)],
    snr: [4, () => hit(.5, b => { M(b, 0, rr(188, 200), [[1, .9, .17], [1.62, .5, .12], [2.4, .2, .06]], .8); Z(b, 0, .2, 'bp', 2100, 1700, .6, .9, { k: 1.1 }); Z(b, 0, .26, 'hp', 2800, 3400, .8, .4, { k: 1.2 }); Z(b, 0, .46, 'bp', 1100, 700, .6, .22, { k: .8 }); for (let i = 0; i < b.length; i++) b[i] = tanh(b[i] * 1.6); }, .28)],
    rim: [3, () => hit(.12, b => { M(b, 0, rr(820, 880), [[1, 1, .05], [2.1, .7, .04]], .8); Z(b, 0, .02, 'bp', 2600, 1800, 1, .6); }, .2)],
    clap: [3, () => hit(.4, b => { for (const t of [0, .011, .021, .03]) Z(b, t, t === .03 ? .2 : .02, 'bp', rr(1300, 1700), 1200, 1.1, .9, { k: 1.2 }); room(b); }, .22)],
    tom: [3, () => hit(.6, b => { const f = rr(118, 124); S(b, 0, .5, f * 1.4, f, 1, { k: 1.2 }); M(b, 0, f * 1.6, [[1, .3, .2]], 1); Z(b, 0, .03, 'bp', 2200, 900, .9, .6); }, .28)],
    ltom: [3, () => hit(.7, b => { const f = rr(78, 83); S(b, 0, .6, f * 1.4, f, 1, { k: 1.2 }); M(b, 0, f * 1.6, [[1, .3, .25]], 1); Z(b, 0, .03, 'bp', 1900, 700, .9, .6); }, .3)],
    odai: [3, () => hit(1.6, b => { const f = rr(56, 60); S(b, 0, 1.5, f * 1.5, f * .9, 1, { k: 1.1 }); M(b, 0, f * 1.6, [[1, .4, .7], [1.55, .3, .5], [2.3, .15, .3]], 1); Z(b, 0, .05, 'bp', 900, 300, .8, 1); Z(b, 0, .5, 'lp', 320, 90, 1, .5); }, .34)],
    taiko: [4, () => hit(1, b => { const f = rr(88, 96); S(b, 0, .85, f * 1.35, f * .82, 1, { k: 1.3 }); M(b, 0, f * 1.6, [[1, .3, .4], [1.52, .2, .28]], 1); Z(b, 0, .045, 'bp', 1500, 500, .9, 1); Z(b, 0, .3, 'lp', 500, 120, 1, .6); }, .32)],
    shime: [4, () => hit(.24, b => { const f = rr(440, 470); S(b, 0, .1, f * 1.3, f, .8); M(b, 0, f, [[1, .7, .12], [1.7, .5, .09], [2.6, .3, .05]], .8); Z(b, 0, .02, 'bp', 3000, 1800, 1, 1); }, .22)],
    hyo: [3, () => hit(.3, b => { M(b, 0, rr(1180, 1260), [[1, 1, .13], [1.52, .7, .09], [2.7, .4, .05]], .8); Z(b, 0, .006, 'hp', 3000, 3000, 1, .8); room(b); }, .2)],
    hat: [4, () => hit(.09, b => { for (let k = 0; k < 6; k++) S(b, 0, .07, rr(5200, 9800), 7000, .08, { k: 1.4 }); Z(b, 0, .08, 'hp', 6500, 7500, .7, .4, { k: 1.5 }); }, .16)],
    ohat: [3, () => hit(.42, b => { for (let k = 0; k < 8; k++) S(b, 0, .4, rr(4800, 9800), 7000, .06, { k: 1 }); Z(b, 0, .4, 'hp', 6000, 6800, .7, .4, { k: 1.1 }); }, .16)],
    ride: [3, () => hit(1.1, b => { M(b, 0, 520, Array.from({ length: 22 }, () => [rr(2, 17), rr(.2, 1), rr(.3, 1)]), .08); M(b, 0, 2900, [[1, .5, .3], [1.4, .4, .2]], .3); Z(b, 0, .8, 'hp', 6000, 6000, .7, .1); }, .16)],
    shak: [4, () => hit(.1, b => { Z(b, 0, .09, 'bp', rr(5200, 6200), 5600, .8, .6, { atk: .02, k: .9 }); }, .16)],
    crash: [2, () => { const c = [B(2.8), B(2.8)]; for (const b of c) { M(b, 0, 410, Array.from({ length: 34 }, () => [rr(1, 19), rr(.2, 1), rr(.6, 2.4)]), .07); Z(b, 0, 2.6, 'hp', 3600, 2800, .7, .5, { k: 1.2 }); Z(b, 0, .25, 'bp', 1500, 900, .7, .5); } return { ch: even(c, .22) }; }],
    swell: [1, () => { const c = [B(2.2), B(2.2)]; for (const b of c) { M(b, 0, 390, Array.from({ length: 26 }, () => [rr(1.2, 17), rr(.2, 1), 40]), .05); Z(b, 0, 2.2, 'hp', 1800, 4200, .7, .5, { k: 0 }); for (let i = 0; i < b.length; i++) { const u = i / b.length; b[i] *= u * u * u * min(1, (1 - u) * 14); } } return { ch: even(c, .2) }; }],
    stomp: [3, () => hit(.5, b => { for (let i = 0; i < 9; i++) { const t = rr(0, .045); S(b, t, .22, rr(120, 170), rr(50, 70), .4, { k: 1.2 }); Z(b, t, .06, 'lp', 900, 200, .9, .5); } room(b); }, .3)],
    // the stands, on the beat
    hey: [4, () => { const c = [0, 1].map(() => { const b = B(.75); vox(b, 0, .3, rr(205, 225), 170, 'e', 'i', .8, 16, { sp: .035, br: .35, ro: .2 }); room(b); return b; }); return { ch: even(c, .24) }; }],
    oh: [3, () => { const c = [0, 1].map(() => { const b = B(.9); vox(b, 0, .5, 220, 220, 'o', 'o', .8, 14, { sp: .05, br: .25, ro: .08, atk: .04 }); room(b); return b; }); return { ch: even(c, .22) }; }],
  };
  /* ---- effects ---- name: [variants, loudness, painter]. A painter returns one array, or two for wide sounds */
  const E = (d, fn, k) => { const b = B(d); fn(b); return k ? drive(b, k) : b; };
  const thud = (b, t, f, a, d = .28) => { S(b, t, d, f * 2.1, f * .8, a, { k: 1.2 }); Z(b, t, .05, 'lp', 1800, 300, .8, a * .9); Z(b, t, d * .7, 'lp', 420, 110, .9, a * .7); };
  const swish = (b, t, d, f0, f1, a, q = 1.2) => Z(b, t, d, 'bp', f0, f1, q, a, { atk: d * .42, k: .9 });
  const fire = (b, t, d, a, atk = .06) => { Z(b, t, d, 'lp', 900, 260, .8, a, { atk, k: .8, am: rr(9, 13) }); Z(b, t, d, 'bp', 1700, 700, .7, a * .5, { atk, k: .9 }); Z(b, t, d, 'hp', 3000, 3000, .8, a * .5, { gr: .006, k: .6 }); S(b, t, d * .7, 95, 48, a * .5, { atk, k: .9 }); };
  const glass = (b, t, a, n = 26, d = .5) => { Z(b, t, .04, 'hp', 3000, 4500, .8, a); for (let k = 0; k < n; k++) M(b, t + pow(R(), 1.7) * d, rr(2100, 7800), [[1, 1, rr(.05, .28)], [1.47, .5, .08]], a * rr(.1, .4)); };
  const splint = (b, t, a, n = 9, d = .16) => { for (let k = 0; k < n; k++) { const u = t + pow(R(), 1.5) * d; M(b, u, rr(260, 1100), [[1, 1, .05], [2.3, .6, .03], [3.7, .3, .02]], a * rr(.3, .8)); Z(b, u, .02, 'bp', rr(1200, 3000), 900, 1, a * .6); } };
  const crowd = (d, n, fn) => [0, 1].map(() => E(d, b => { for (let i = 0; i < n; i++) fn(b, i / n); verb(b, [.031, .053, .087], .35, .3); }));
  const claps = (d, n, swellIn) => [0, 1].map(() => E(d, b => { for (let i = 0; i < n; i++) { const u = swellIn ? pow(R(), .8) : pow(R(), 1.25), t = u * (d - .15), e = min(1, t / .12) * pow(1 - t / d, .8), f = rr(850, 2300); Z(b, t, rr(.012, .03), 'bp', f, f * .8, rr(1, 2.4), rr(.25, 1) * e); } verb(b, [.023, .041, .067, .101], .4, .35); }));
  const coin = (b, t, f, a) => M(b, t, f, [[1, .7, .3], [1.52, 1, .5], [2.43, .6, .3], [3.86, .35, .15]], a);
  const steel = (b, t, f, a, d = .6) => { M(b, t, f, [[1, .6, d], [1.47, .9, d * .9], [2.09, .7, d * .7], [2.93, .6, d * .5], [4.1, .4, d * .35], [5.7, .25, d * .2]], a * .6); Z(b, t, .012, 'hp', 3200, 3200, .9, a); };
  const zap = (b, t, d, a) => { let u = t; while (u < t + d) { const g = rr(.004, .03), v = a * rr(.4, 1) * (1 - (u - t) / d * .7); Z(b, u, g, 'hp', rr(1200, 3000), 2500, .7, v); S(b, u, g, rr(500, 2600), rr(90, 500), v * .6, { sh: 3 }); u += g + rr(0, .025); } S(b, t, d, 118, 96, a * .35, { sh: 6, k: .7 }); };
  const water = (b, t, d, a) => { Z(b, t, d, 'bp', 500, 1500, .7, a, { atk: d * .25, k: .8 }); Z(b, t + d * .15, d * .8, 'lp', 1400, 300, .9, a * .8, { atk: d * .1 }); for (let k = 0; k < d * 22; k++) { const f = rr(380, 1100); S(b, t + rr(.05, d * .8), rr(.03, .08), f, f * rr(1.4, 2.2), a * rr(.08, .22), { atk: .004 }); } };
  const gust = (b, t, d, a) => { Z(b, t, d, 'bp', 420, 1500, 1.6, a, { atk: d * .4, k: .6 }); Z(b, t + .04, d * .8, 'bp', 1300, 3600, 2.4, a * .45, { atk: d * .35, k: .7 }); };
  const gloom = (b, t, d, a) => { S(b, t, d, 92, 50, a, { sh: 2.5, atk: .05, k: .6, vib: 7, vd: .05 }); for (const [f, g] of [[146.8, .3], [155.6, .26], [220, .2]]) S(b, t, d, f * 1.04, f * .94, a * g, { atk: d * .2, k: .5, sh: 1.5 }); Z(b, t, d, 'bp', 700, 240, 2.2, a * .7, { atk: d * .3, k: .5 }); };
  const chordUp = (b, t, ms, gap, a, d = 1.2) => ms.forEach((m, i) => M(b, t + i * gap, hz(m), [[1, 1, d], [2, .35, d * .6], [3, .16, d * .4], [4.02, .1, d * .25]], a));
  const horns = (b, t, ms, d, a, o = {}) => { for (const m of ms) { const f = hz(m); for (let k = 1; k < 11 && k * f < 7000; k++) S(b, t, d, f * k * (o.up || 1), f * k, a / pow(k, .75) * (k * f > 2200 ? 2200 / (k * f) : 1), { atk: .008 + .006 * k, k: o.k ?? .55, ph: R() }); } };
  // painted music notes are in D, so the mixer can move them to the harmony of the moment
  const FXS = {
    // ---- interface ----
    hover: [3, .09, () => E(.07, b => M(b, 0, rr(1180, 1260), [[1, 1, .05], [2.7, .3, .02]], .5))],
    click: [3, .2, () => E(.16, b => { M(b, 0, rr(900, 940), [[1, 1, .07], [1.52, .5, .05]], .6); S(b, 0, .08, 210, 120, .6); Z(b, 0, .01, 'bp', 3000, 1800, 1, .6); })],
    tab: [3, .17, () => E(.2, b => { swish(b, 0, .13, 700, 2300, .7, 1.4); M(b, .04, rr(1180, 1260), [[1, .7, .06], [1.52, .4, .04]], .5); })],
    back: [2, .19, () => E(.22, b => { M(b, 0, 760, [[1, 1, .07], [1.52, .5, .05]], .6); M(b, .06, 560, [[1, 1, .08], [1.52, .5, .05]], .6); })],
    pick: [3, .22, () => E(.3, b => { swish(b, 0, .1, 900, 2600, .5); M(b, .03, 587.3, [[1, .8, .18], [2, .4, .1], [5.4, .2, .05]], .5); Z(b, .03, .012, 'bp', 2600, 1500, 1, .6); })],
    place: [3, .27, () => E(.4, b => { thud(b, 0, 92, .9, .22); M(b, 0, rr(440, 480), [[1, .7, .07], [2.2, .4, .05]], .7); Z(b, .02, .18, 'bp', 900, 420, .8, .3); })],
    swap: [3, .22, () => E(.36, b => { swish(b, 0, .2, 420, 1500, .9, 1); swish(b, .1, .2, 1500, 500, .6, 1); M(b, .22, 480, [[1, .5, .06], [2.2, .3, .04]], .6); })],
    buy: [2, .25, () => E(.8, b => { M(b, 0, 587.3, [[1, .8, .3], [2, .4, .2]], .4); M(b, .07, 880, [[1, .9, .5], [2, .4, .3]], .4); coin(b, .1, 1980, .35); coin(b, .16, 2480, .3); thud(b, 0, 96, .5, .16); })],
    sell: [2, .22, () => E(.7, b => { for (const [t, f] of [[0, 2480], [.06, 2200], [.12, 1980], [.19, 1760]]) coin(b, t, f, .35); })],
    coin: [4, .15, () => E(.45, b => { coin(b, 0, rr(2000, 2500), .6); coin(b, .05, rr(2300, 2900), .4); })],
    deny: [2, .22, () => E(.3, b => { for (const t of [0, .11]) { S(b, t, .14, 147, 131, .7, { sh: 2.2, atk: .005 }); M(b, t, 300, [[1, .4, .05], [2.2, .3, .04]], .6); } })],
    open: [2, .2, () => E(.6, b => { swish(b, 0, .36, 400, 1900, .6, .8); M(b, .05, 440, [[1, .3, .3], [1.5, .2, .3]], .25); })],
    close: [2, .18, () => E(.4, b => { swish(b, 0, .3, 1700, 420, .6, .8); M(b, .16, 440, [[1, .4, .06], [2.2, .2, .04]], .5); })],
    card: [4, .2, () => E(.3, b => { Z(b, 0, .13, 'bp', 1900, 4200, .9, .8, { atk: .05 }); Z(b, .1, .02, 'bp', 2400, 1200, 1, 1); M(b, .1, 330, [[1, .4, .05]], .6); })],
    type: [4, .1, () => E(.05, b => { M(b, 0, rr(1500, 1700), [[1, .8, .03]], .5); Z(b, 0, .008, 'bp', 3000, 2000, 1, .5); })],
    tick: [2, .15, () => E(.08, b => M(b, 0, 1320, [[1, 1, .05], [2.4, .3, .02]], .6))],
    equip: [3, .25, () => E(.5, b => { M(b, 0, rr(900, 1000), [[1, .6, .1], [2.4, .5, .07]], .5); steel(b, .07, rr(700, 760), .5, .35); thud(b, .06, 110, .5, .15); })],
    roll: [2, .22, () => E(.6, b => { for (let k = 0; k < 6; k++) { Z(b, k * .05, .05, 'bp', 1700 + k * 260, 3600, .9, .7, { atk: .015 }); M(b, k * .05 + .03, 300 + k * 40, [[1, .4, .04]], .5); } M(b, .34, 587.3, [[1, .5, .2], [2, .2, .1]], .5); })],
    go: [1, .32, () => E(1.4, b => { thud(b, 0, 66, 1, .5); S(b, 0, .6, 110, 60, .6); chordUp(b, .01, [62, 69, 74], .035, .35, .9); swish(b, 0, .5, 300, 2200, .5, .8); })],
    save: [1, .2, () => E(.9, b => chordUp(b, 0, [69, 74, 78], .08, .35, .6))],
    gear: [1, .28, () => E(1.5, b => { steel(b, 0, 880, .5, .8); chordUp(b, .06, [69, 74, 81], .07, .28, 1); })],
    levelup: [1, .28, () => E(1.6, b => { chordUp(b, 0, [62, 66, 69, 74, 78], .055, .3, 1); Z(b, .05, .9, 'hp', 5000, 8000, .8, .06, { atk: .3 }); })],
    rank: [1, .36, () => E(2.4, b => { horns(b, 0, [62, 66, 69], .16, .16); horns(b, .18, [62, 66, 69], .16, .16); horns(b, .36, [66, 69, 74], 1.4, .16); thud(b, .36, 60, .8, .5); chordUp(b, .4, [74, 78, 81, 86], .06, .14, 1.2); })],
    merge: [1, .38, () => E(2.4, b => { for (const s of [1, -1]) S(b, 0, .5, 440 * (s > 0 ? .5 : 2), 587, .25, { atk: .2, k: 0 }); swish(b, 0, .5, 300, 4200, .8, 1); thud(b, .5, 60, 1.2, .6); S(b, .5, .9, 170, 42, .8); chordUp(b, .5, [62, 69, 74, 78, 81, 86], .03, .26, 1.5); Z(b, .5, 1.3, 'hp', 4500, 7000, .8, .1); })],
    // ---- swings ----
    s_fist: [4, .2, () => E(.24, b => { swish(b, 0, .17, 280, 820, 1, .9); swish(b, .02, .12, 900, 1500, .3); })],
    s_blade: [5, .18, () => E(.26, b => { swish(b, 0, .13, 2000, 5200, .8, 1.8); M(b, .02, rr(2900, 3500), [[1, .5, .14], [1.51, .4, .09]], .2); })],
    s_heavy: [4, .24, () => E(.4, b => { swish(b, 0, .3, 150, 640, 1.2, .8); swish(b, .06, .22, 700, 1700, .4, 1.2); })],
    s_pole: [4, .19, () => E(.26, b => { swish(b, 0, .18, 500, 1700, .9, 1.4); S(b, .02, .12, 210, 330, .15, { atk: .03 }); })],
    s_far: [4, .18, () => E(.3, b => { S(b, 0, .09, 520, 180, .5); Z(b, 0, .02, 'bp', 1500, 900, 1, .8); swish(b, .02, .22, 1500, 4000, .5, 2); })],
    s_magic: [4, .17, () => E(.36, b => { const f = rr(560, 640); S(b, 0, .32, f, f * 1.6, .35, { fm: 1.5, ix: 1.5, atk: .02 }); swish(b, 0, .2, 1400, 3400, .3); })],
    // ---- hits, by what lands ----
    h_fist: [6, .28, () => E(.32, b => { thud(b, 0, rr(78, 96), 1, .24); Z(b, 0, .02, 'bp', rr(1500, 2300), 900, .8, 1); Z(b, .008, .09, 'bp', 750, 350, .8, .5); }, 1.5)],
    h_claw: [4, .23, () => E(.3, b => { for (let k = 0; k < 3; k++) Z(b, k * .022, .07, 'bp', rr(3000, 4200), 1500, 1.1, .8); thud(b, .01, 110, .6, .16); })],
    h_blade: [6, .23, () => E(.34, b => { Z(b, 0, .07, 'bp', rr(3400, 4800), 1500, .9, 1); steel(b, 0, rr(1500, 1900), .22, .26); S(b, 0, .11, 230, 90, .7); Z(b, .01, .1, 'lp', 900, 300, .9, .5); })],
    h_cleave: [4, .32, () => E(.55, b => { thud(b, 0, 68, 1, .4); Z(b, 0, .13, 'bp', 2700, 700, .8, 1); steel(b, .004, rr(760, 860), .32, .45); }, 1.5)],
    h_heavy: [5, .34, () => E(.55, b => { thud(b, 0, rr(56, 64), 1.3, .45); Z(b, 0, .04, 'bp', 1100, 500, .8, 1.1); M(b, 0, rr(270, 310), [[1, .5, .16], [2.31, .4, .12], [3.7, .2, .08]], .5); }, 1.7)],
    h_pole: [5, .24, () => E(.26, b => { M(b, 0, rr(540, 640), [[1, .8, .07], [2.4, .5, .05]], .8); thud(b, 0, 105, .8, .18); Z(b, 0, .02, 'bp', 2300, 1200, 1, .8); })],
    h_arrow: [5, .22, () => E(.3, b => { Z(b, 0, .025, 'bp', 2600, 1100, 1, 1.1); S(b, 0, .1, 320, 120, .8); S(b, .01, .22, 190, 180, .25, { vib: 32, vd: .06 }); })],
    h_magic: [4, .22, () => E(.4, b => { S(b, 0, .3, rr(820, 940), 380, .5, { fm: 2.41, ix: 2.2 }); S(b, 0, .13, 220, 90, .8); Z(b, 0, .06, 'bp', 2600, 1000, 1, .6); })],
    h_blast: [4, .32, () => E(.8, b => { S(b, 0, .5, 140, 40, 1.2); Z(b, 0, .5, 'lp', 2400, 180, .8, 1); Z(b, 0, .03, 'hp', 1200, 1200, .7, 1); }, 1.6)],
    h_chain: [4, .24, () => E(.4, b => { for (let k = 0; k < 6; k++) M(b, k * .016, rr(1700, 3000), [[1, .8, .08], [1.6, .5, .05]], .35); thud(b, 0, 90, .8, .2); Z(b, 0, .03, 'bp', 2200, 1200, 1, .8); })],
    h_big: [4, .42, () => E(1, b => { S(b, 0, .75, 170, 36, 1.3, { k: 1 }); thud(b, 0, 56, 1.2, .5); Z(b, 0, .03, 'hp', 1500, 1500, .7, 1.3); Z(b, .01, .35, 'bp', 1200, 300, .7, .9); splint(b, .03, .3, 7, .25); }, 1.9)],
    guarded: [4, .25, () => E(.4, b => { S(b, 0, .2, 300, 240, .7, { fm: 1.41, ix: 1.2 }); M(b, 0, 640, [[1, .6, .2], [1.52, .5, .14], [2.6, .3, .1]], .5); thud(b, 0, 120, .5, .14); })],
    thorn: [3, .18, () => E(.2, b => { for (let k = 0; k < 3; k++) M(b, k * .02, rr(2000, 3200), [[1, .7, .07], [1.7, .4, .04]], .5); })],
    burn: [4, .1, () => E(.3, b => fire(b, 0, .28, .9, .02))],
    dodge: [4, .22, () => E(.34, b => { swish(b, 0, .16, 800, 3400, 1, 1.4); swish(b, .09, .2, 2800, 900, .5, 1.2); S(b, .01, .14, 420, 900, .15, { atk: .03 }); })],
    // ---- six elements: a release, then where it lands ----
    c_fire: [2, .36, () => E(1.3, b => { fire(b, 0, 1.15, 1, .05); S(b, 0, .5, 80, 190, .6, { atk: .08, sh: 2 }); swish(b, 0, .5, 250, 1500, .8, .8); })],
    c_bolt: [2, .34, () => E(1.1, b => { zap(b, 0, .75, .9); S(b, 0, .3, 200, 2400, .22, { sh: 2, atk: .02, k: .2 }); Z(b, .28, .5, 'hp', 1600, 900, .7, .7); })],
    c_tide: [2, .36, () => E(1.4, b => { water(b, 0, 1.25, 1.2); S(b, .1, .8, 70, 130, .5, { atk: .2, k: .7 }); })],
    c_wind: [2, .33, () => E(1.1, b => { gust(b, 0, 1, 1.3); for (let k = 0; k < 4; k++) swish(b, .12 + k * .11, .14, 1600, 5000, .5, 2.4); })],
    c_dark: [2, .37, () => E(1.4, b => { gloom(b, 0, 1.25, .9); V(b, 0, 1, 120, 84, 'u', 'a', .5, { br: .7, rough: .3, atk: .2, rel: .5 }); })],
    c_iron: [2, .35, () => E(1.2, b => { steel(b, 0, 620, .9, 1); steel(b, .13, 930, .6, .7); swish(b, 0, .4, 400, 3000, .6, 1.4); thud(b, 0, 72, .7, .3); })],
    x_fire: [3, .4, () => E(1.2, b => { S(b, 0, .7, 150, 38, 1.2); Z(b, 0, .6, 'lp', 2800, 200, .8, 1.1); fire(b, .03, 1, .8, .01); }, 1.6)],
    x_bolt: [3, .4, () => E(1.1, b => { Z(b, 0, .06, 'hp', 900, 2000, .7, 1.5); S(b, 0, .5, 190, 40, 1); zap(b, .02, .55, .7); Z(b, .03, .8, 'lp', 1200, 120, .8, .8); }, 1.5)],
    x_tide: [3, .4, () => E(1.3, b => { S(b, 0, .6, 130, 42, 1.1); Z(b, 0, .3, 'bp', 1800, 500, .6, 1.2); water(b, .04, 1.1, .8); }, 1.4)],
    x_wind: [3, .36, () => E(.9, b => { for (let k = 0; k < 5; k++) { Z(b, k * .055, .1, 'bp', rr(3000, 4600), 1300, 1, .9); swish(b, k * .055, .12, 900, 2800, .6); } S(b, 0, .4, 170, 60, .8); gust(b, .1, .7, .6); })],
    x_dark: [3, .42, () => E(1.4, b => { S(b, 0, 1.2, 110, 27, 1.4, { sh: 1.5 }); gloom(b, .02, 1.1, .6); Z(b, 0, .1, 'bp', 900, 200, .8, 1); }, 1.6)],
    x_iron: [3, .4, () => E(1.2, b => { steel(b, 0, rr(500, 540), .9, .95); thud(b, 0, 58, 1.2, .45); Z(b, 0, .05, 'bp', 2300, 1200, .8, 1); S(b, 0, .5, 140, 45, .8); })],
    // ---- what specials give ----
    b_heal: [1, .3, () => E(1.9, b => { chordUp(b, 0, [62, 66, 69, 74, 78, 81], .07, .26, 1.3); Z(b, 0, 1.4, 'bp', 1800, 3600, .9, .12, { atk: .4 }); })],
    b_shield: [1, .34, () => E(1.4, b => { S(b, 0, .4, 146.8, 293.7, .5, { sh: 2, atk: .06, k: .2 }); M(b, .16, 293.7, [[1, 1, 1], [1.5, .8, .9], [2.52, .5, .5], [4.1, .3, .3]], .5); thud(b, .16, 80, .9, .3); })],
    b_energy: [1, .3, () => E(1.1, b => { S(b, 0, .6, 220, 1174, .3, { sh: 2, atk: .05, k: .1 }); zap(b, .1, .35, .2); chordUp(b, .4, [74, 81, 86], .05, .28, .7); })],
    b_up: [1, .3, () => E(1, b => { horns(b, 0, [62, 69], .5, .2, { up: .75, k: .3 }); chordUp(b, .16, [69, 74, 78], .06, .2, .6); thud(b, 0, 84, .6, .25); })],
    b_down: [1, .3, () => E(1.1, b => { for (const [i, m] of [74, 70, 67, 62].entries()) S(b, i * .08, .34, hz(m), hz(m - 1.5), .4, { sh: 2, k: .6 }); gloom(b, 0, .8, .35); })],
    b_fast: [1, .28, () => E(.9, b => { for (let k = 0; k < 5; k++) { swish(b, k * .07, .1, 900 + k * 350, 2600 + k * 500, .8, 1.6); M(b, k * .07, hz([62, 66, 69, 74, 81][k]), [[1, .5, .25], [2, .2, .12]], .5); } })],
    stun: [3, .28, () => E(1, b => { M(b, 0, 1244, [[1, 1, .4], [1.34, .7, .3], [2.4, .4, .2]], .5); S(b, .02, .8, 900, 700, .25, { vib: 9, vd: .09, k: .7 }); thud(b, 0, 90, .8, .2); })],
    energyfull: [1, .24, () => E(.9, b => { S(b, 0, .12, 587, 1174, .2, { atk: .01, k: .2 }); M(b, .05, 1174.7, [[1, 1, .5], [2, .4, .3], [3.01, .2, .2]], .45); M(b, .13, 1760, [[1, .7, .5], [2, .3, .25]], .4); })],
    focus: [2, .24, () => E(.4, b => { Z(b, 0, .02, 'bp', 2400, 1500, 1, .8); M(b, 0, 880, [[1, .8, .08], [2.01, .4, .06]], .6); M(b, .08, 880, [[1, .8, .14], [2.01, .4, .1]], .6); })],
    cast: [2, .3, () => E(.7, b => { swish(b, 0, .3, 300, 2600, 1, .9); S(b, 0, .4, 110, 330, .5, { atk: .04, sh: 1.6, k: .4 }); thud(b, 0, 88, .6, .2); })],
    cutin: [1, .36, () => E(.9, b => { Z(b, 0, .05, 'bp', 1800, 5000, .8, 1.3, { atk: .01 }); swish(b, 0, .4, 900, 6000, 1, 1); thud(b, .02, 62, 1, .4); horns(b, .03, [62, 69, 74], .5, .12); })],
    // ---- the counter: steel, a clean gap, then the floor drops and the chord lights up ----
    counter: [1, .6, () => { const c = [0, 1].map(s => E(2.9, b => {
      Z(b, 0, .014, 'hp', 2400, 2400, .8, 2); steel(b, 0, 1174.7 * (s ? 1.004 : 1), 1.1, 1.1); steel(b, .012, 1760, .5, .8); S(b, 0, .07, 700, 120, 1.2);
      S(b, .085, 1.5, 165, 31, 1.9, { k: 1 }); thud(b, .085, 58, 1.7, .55); Z(b, .085, .5, 'lp', 3400, 200, .8, 1.1); Z(b, .085, .03, 'bp', 1900, 900, .8, 1.6);
      [62, 69, 74, 76, 81, 86, 88, 93].forEach((m, i) => M(b, .1 + i * .028 + s * .004, hz(m), [[1, 1, 1.9], [2, .4, 1.1], [3, .2, .7], [4.02, .1, .4]], .42 * pow(.95, i)));
      horns(b, .1, [50, 57, 62, 69], 1.1, .16, { k: .8 }); swish(b, .1, .8, 700, 7000, .5, 1.2); verb(b, s ? [.041, .097, .171] : [.047, .089, .163], .28, .5);
    }, 1.15)); return c; }],
    brace: [2, .46, () => E(1.4, b => { steel(b, 0, 392, 1, .9); thud(b, 0, 52, 1.7, .55); S(b, 0, .6, 130, 48, 1.1); M(b, .01, 146.8, [[1, 1, 1], [1.5, .7, .8], [2, .5, .6], [3.01, .3, .4]], .7); Z(b, 0, .3, 'bp', 900, 300, .7, .8); }, 1.4)],
    windoff: [2, .26, () => E(.7, b => { S(b, 0, .5, 740, 130, .6, { sh: 1.6, k: .5, vib: 11, vd: .05 }); Z(b, 0, .3, 'bp', 2000, 400, 1, .4); })],
    warn: [2, .3, () => E(.5, b => { for (const t of [0, .1]) { M(b, t, 1108.7, [[1, 1, .16], [1.06, .5, .12], [2.9, .3, .06]], .5); S(b, t, .08, 300, 220, .5, { sh: 2 }); } })],
    combo: [1, .56, () => [0, 1].map(s => E(3, b => { swish(b, 0, .24, 300, 5000, 1, .9); horns(b, .2, [50, 57, 62, 66, 69, 74], 1.6, .2, { k: .7 }); thud(b, .2, 46, 1.8, .9); S(b, .2, 1.7, 150, 27, 1.8, { k: .9 }); Z(b, .2, .9, 'lp', 4200, 140, .8, 1.2); Z(b, .2, 1.7, 'hp', 3400, 2400, .7, .35); chordUp(b, .28 + s * .01, [74, 78, 81, 86, 90], .04, .2, 1.4); verb(b, s ? [.061, .127] : [.053, .139], .25, .4); }, 1.3))],
    link: [1, .27, () => E(.8, b => { M(b, 0, 587.3, [[1, 1, .5], [2, .5, .3], [3, .3, .2]], .5); M(b, .045, 880, [[1, .9, .5], [2, .4, .3]], .45); Z(b, 0, .02, 'bp', 3000, 2000, 1, .6); })],
    form: [1, .5, () => [0, 1].map(s => E(3.6, b => { S(b, 0, 1, 55, 220, .9, { atk: .3, k: 0, sh: 2 }); Z(b, 0, 1, 'bp', 200, 3800, .9, 1.1, { atk: .7, k: 0 }); for (let k = 0; k < 9; k++) thud(b, .1 + k * .1 - k * k * .001, 60 + k * 4, .25 + k * .05, .12); thud(b, 1, 42, 1.9, 1); S(b, 1, 1.6, 170, 28, 1.7); horns(b, 1, [50, 57, 62, 69, 74], 1.8, .17, { k: .6 }); chordUp(b, 1.02 + s * .01, [74, 78, 81, 86, 90, 93], .05, .17, 1.6); Z(b, 1, 1.9, 'hp', 3800, 3000, .7, .3); }, 1.3))],
    cheerup: [1, .32, () => E(1.5, b => { chordUp(b, 0, [62, 69, 74], .05, .35, .9); horns(b, .12, [62, 69], .8, .14, { k: .5 }); thud(b, 0, 70, .7, .3); })],
    fall: [3, .42, () => E(1.6, b => { thud(b, 0, 52, 1.4, .5); S(b, 0, 1.1, 300, 40, .7, { k: .8, sh: 1.6 }); thud(b, .28, 66, .8, .3); Z(b, .28, .35, 'bp', 500, 200, .8, .4); M(b, 0, 146.8, [[1, .8, 1.3], [1.06, .5, 1.1], [2.02, .4, .8]], .5); }, 1.4)],
    fallus: [2, .46, () => E(2, b => { thud(b, 0, 48, 1.5, .6); for (const [i, m] of [69, 65, 62].entries()) S(b, i * .1, 1.1, hz(m), hz(m - .8), .35, { sh: 1.6, k: .8 }); S(b, 0, 1.6, 98, 40, .9, { k: .7 }); M(b, .02, 73.4, [[2, .8, 1.6], [2.12, .5, 1.3], [4.1, .3, .8]], .6); }, 1.3)],
    rise: [1, .4, () => E(2, b => { S(b, 0, .6, 110, 440, .5, { atk: .2, k: 0, sh: 2 }); chordUp(b, .45, [62, 66, 69, 74, 78, 81], .045, .28, 1.3); thud(b, .45, 60, 1, .4); horns(b, .45, [62, 69], .9, .14); })],
    ko: [1, .66, () => [0, 1].map(s => E(4, b => { Z(b, 0, .02, 'hp', 1600, 1600, .8, 1.8); S(b, 0, 2.8, 190, 25, 2, { k: .9 }); thud(b, 0, 40, 2, 1.1); Z(b, 0, 2.4, 'lp', 3600, 80, .8, 1.3); steel(b, 0, 440, .6, 1.4); splint(b, .06, .35, 16, .9); M(b, .03, 73.4, [[1, 1, 3], [2.01, .8, 2.4], [2.98, .5, 1.8], [4.2, .4, 1.3], [5.4, .25, .9]], .6); verb(b, s ? [.083, .171, .29] : [.079, .163, .31], .3); }, 1.5))],
    impact: [3, .44, () => E(1, b => { S(b, 0, .8, 150, 34, 1.4); thud(b, 0, 54, 1.3, .5); Z(b, 0, .3, 'lp', 2600, 200, .8, .9); }, 1.6)],
    // ---- the ring announcer: drums and bronze ----
    gong: [1, .42, () => [0, 1].map(s => E(4.4, b => { const f = 73.4 * (s ? 1.003 : 1); M(b, 0, f, [[1, .8, 4], [2.02, .9, 3.6], [2.76, .8, 3], [3.52, .7, 2.6], [4.61, .6, 2.1], [5.93, .5, 1.7], [7.4, .4, 1.2], [9.7, .3, .8], [12.6, .2, .5]], .5); Z(b, 0, 1.6, 'bp', 900, 2400, .7, .25, { atk: .25 }); thud(b, 0, 62, 1, .3); }))],
    drumcall: [1, .5, () => E(2.6, b => { const don = (t, v) => { S(b, t, .85, 92, 56, 1.3 * v, { k: 1.2 }); M(b, t, 140, [[1, .4, .4], [1.55, .3, .3]], v); Z(b, t, .05, 'bp', 1300, 400, .9, 1.2 * v); Z(b, t, .3, 'lp', 420, 110, 1, .6 * v); }; don(0, .8); don(.42, .8); for (let k = 0; k < 5; k++) don(.84 + k * .085, .3 + k * .07); don(1.3, 1.3); M(b, 1.3, 1210, [[1, .8, .13], [1.52, .6, .09]], .5); }, 1.2)],
    roundcall: [1, .46, () => E(1.5, b => { const don = (t, v) => { S(b, t, .7, 92, 56, 1.3 * v, { k: 1.2 }); M(b, t, 140, [[1, .4, .3]], v); Z(b, t, .05, 'bp', 1300, 400, .9, 1.2 * v); }; don(0, .8); don(.17, .6); don(.5, 1.2); M(b, .5, 1210, [[1, .8, .13], [1.52, .6, .09]], .5); }, 1.2)],
    clack: [2, .26, () => E(1.4, b => { let t = 0; for (let k = 0; k < 9; k++) { M(b, t, 1210, [[1, 1, .1], [1.52, .7, .07], [2.7, .4, .04]], .5 + k * .04); t += .2 * pow(.82, k); } M(b, t + .16, 1210, [[1, 1, .16], [1.52, .7, .1], [2.7, .4, .05]], 1.1); })],
    rush: [1, .44, () => E(2.4, b => { for (const [t, u] of [[0, 1], [.36, 1], [.72, 1.12]]) horns(b, t, [57 * 1, 62, 65].map(m => m + 12 * Math.log2(u)), t > .7 ? 1.2 : .28, .2, { k: .3 }); for (let k = 0; k < 12; k++) thud(b, k * .09, 74, .3 + k * .04, .1); thud(b, 1.08, 48, 1.2, .6); })],
    heart: [1, .36, () => E(.6, b => { S(b, 0, .17, 74, 44, 1); S(b, .2, .18, 64, 40, .8); Z(b, 0, .05, 'lp', 260, 120, 1, .4); })],
    // ---- the stands ----
    gasp: [3, .24, () => crowd(1.2, 22, b => { const f = rr(170, 340); V(b, rr(0, .1), rr(.45, .8), f * .9, f * 1.25, 'a', 'o', rr(.3, .8), { br: .75, atk: .1, rel: .3 }); })],
    ooh: [3, .22, () => crowd(1.6, 22, b => { const f = rr(150, 330); V(b, rr(0, .16), rr(.8, 1.2), f, f * 1.35, 'u', 'o', rr(.3, .8), { arc: 1, br: .35, atk: .18, rel: .5 }); })],
    aww: [2, .22, () => crowd(2, 22, b => { const f = rr(160, 320); V(b, rr(0, .2), rr(1, 1.5), f * 1.15, f * .75, 'a', 'o', rr(.3, .8), { br: .35, atk: .15, rel: .7 }); })],
    cheer: [3, .26, () => crowd(2.8, 34, b => { const f = rr(190, 440); V(b, rr(0, .5), rr(1.1, 1.9), f, f * rr(1.2, 1.6), R() < .5 ? 'e' : 'a', 'a', rr(.3, .8), { arc: 1, br: .4, rough: .12, atk: .12, rel: .8 }); })],
    roar: [2, .34, () => [0, 1].map(() => E(4.2, b => { for (let i = 0; i < 46; i++) { const f = R() < .7 ? rr(150, 290) : rr(330, 520); V(b, rr(0, .5), rr(1.8, 3.2), f, f * rr(1.15, 1.5), R() < .5 ? 'a' : 'o', 'a', rr(.3, .8), { arc: 1, br: .45, rough: .2, atk: .25, rel: 1.4 }); } Z(b, 0, 4, 'bp', 700, 1100, .5, .5, { atk: .5, k: .7 }); verb(b, [.031, .053, .087], .35, .3); })) ],
    clapS: [2, .18, () => claps(1.9, 170)], clapL: [1, .24, () => claps(4.4, 800)],
    chant: [2, .27, () => [0, 1].map(() => E(2.7, b => { for (const [t, d, f] of [[0, .2, 1], [.34, .2, 1], [.68, .42, 1.19], [1.36, .2, 1], [1.7, .2, 1], [2.04, .45, .89]]) { vox(b, t, d, 196 * f, 190 * f, 'o', 'e', .7, 13, { sp: .045, br: .3, ro: .12 }); for (let k = 0; k < 8; k++) Z(b, t + rr(0, .04), .025, 'bp', rr(1000, 2000), 900, 1.4, .3); } verb(b, [.031, .053, .087], .3, .3); })) ],
  };
  // the air of a place: loops without a seam. Everything that rings past the end is folded back onto the start
  const fold = (L, X, fn, want) => { const n = floor(L * sr), chs = [0, 1].map(c => { const b = B(L + X); fn(b, c, L); const q = b.slice(0, n); for (let i = n; i < b.length; i++) q[i - n] += b[i]; return q; }); let e = 0; for (const b of chs) for (const x of b) e += x * x; const g = want / Math.sqrt(e / (n * 2)); return { ch: chs.map(b => { const q = new Float32Array(n + 32); for (let i = 0; i < n + 32; i++) q[i] = b[i % n] * g; return q; }), loop: [0, L * 1] }; };
  // steady noise for a loop: two takes that cross over once each round
  const steady = (b, L, X, ty, f, q, a) => { const n = floor(L * sr), x = floor(X * sr), t = B(L + X + .1); Z(t, 0, L + X + .1, ty, f, f, q, a, { k: 0, atk: .001 }); for (let i = 0; i < n + x && i < b.length; i++) { const w = i < x ? Math.sqrt(i / x) : i > n ? Math.sqrt(max(0, 1 - (i - n) / x)) : 1; b[i] += t[i + 400] * w; } };
  const BEDS = {
    crowd: () => fold(6, 1.6, (b, c, L) => { steady(b, L, 1.5, 'bp', 480, .5, .16); for (let i = 0; i < 95; i++) { const f = R() < .65 ? rr(110, 190) : rr(200, 330), d = rr(.18, .8), v = 'aoeui'[floor(R() * 5)], w = 'aoeu'[floor(R() * 4)]; V(b, rr(0, L), d, f, f * rr(.85, 1.15), v, w, rr(.2, .7), { br: .4, atk: .05, rel: d * .5 }); } verb(b, [.043, .071, .113], .4, .22); }, .1),
    rain: () => fold(5, 1, (b, c, L) => { steady(b, L, .9, 'hp', 2600, .7, .1); steady(b, L, .9, 'bp', 900, .5, .13); for (let i = 0; i < 260; i++) { const f = rr(900, 3800); S(b, rr(0, L), rr(.01, .03), f, f * 1.5, rr(.03, .16), { atk: .001 }); } }, .1),
    wind: () => fold(7, 1.6, (b, c, L) => { steady(b, L, 1.5, 'lp', 260, .8, .5); for (let i = 0; i < 7; i++) { const f = rr(300, 620); Z(b, i * L / 7 + rr(0, .5), 2.1, 'bp', f, f * rr(1, 1.5), 3, .22, { atk: .9, k: .5 }); } }, .1),
    night: () => fold(6, 1, (b, c, L) => { steady(b, L, .9, 'lp', 300, .7, .05); for (let i = 0; i < 9; i++) { const f = 3700 + (i % 3) * 330 + c * 40, t = i * .66 + rr(0, .2); for (let k = 0; k < 7; k++) S(b, t + k * .043, .03, f, f, .1, { atk: .008, k: .4 }); } for (let i = 0; i < 46; i++) Z(b, rr(0, L), rr(.003, .02), 'bp', rr(700, 2600), 900, .9, rr(.05, .5)); }, .05),
  };

  // the tent as a room: early echoes, then a tail that loses its top first
  function hall() { const n = floor(1.9 * sr), out = [0, 1].map(() => new Float32Array(n)); out.forEach((b, c) => { let z = 0, z2 = 0; for (let i = floor(.018 * sr); i < n; i++) { const t = i / sr, u = .55 * exp(-t * 7) + .045, x = (R() * 2 - 1); z += u * (x - z); z2 += .02 * (z - z2); b[i] = (z - z2) * exp(-t * 3.3) * min(1, (t - .018) / .03) / Math.sqrt(u); } for (let k = 0; k < 9; k++) { const i = floor((.011 + k * .0083 + (c ? .0031 : 0) + R() * .004) * sr); b[i] += (k % 2 ? -1 : 1) * 1.6 * pow(.8, k); } let e = 0; for (const x of b) e += x * x; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) b[i] *= g; for (let i = 0; i < 800; i++) b[n - 1 - i] *= i / 800; }); return { ch: out }; }

  // dark sounds are kept at half the sample rate: half the memory, nothing audible lost
  const FIR = Array.from({ length: 31 }, (_, i) => { const x = i - 15, w = .54 + .46 * cos(PI * x / 15.5); return w * (x ? sin(PI * .4 * x) / (PI * x) : .4); });
  function thin(o) {
    let e = 0, h = 0; for (const b of o.ch) { let z = 0, y = 0; const k = 1 - exp(-TAU * 5000 / sr); for (let i = 0; i < b.length; i++) { z += k * (b[i] - z); const u = b[i] - z; y += k * (u - y); const v = u - y; e += b[i] * b[i]; h += v * v; } }
    if (h > e * .0009) return o; o.rate = sr / 2; o.ch = o.ch.map(b => { const n = b.length >> 1, q = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < 31; j++) { const x = i * 2 + j - 15; if (x >= 0 && x < b.length) v += b[x] * FIR[j]; } q[i] = v; } return q; }); return o;
  }

  /* ---- the work list, most urgent first ---- */
  const jobs = [], id = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; }, seenJob = new Set(), job = (key, fn) => { if (seenJob.has(key)) return; seenJob.add(key); jobs.push([key, () => { sd[0] = id(key) || 1; for (let i = 0; i < 9; i++) R(); const o = fn(); return key === 'hall' ? o : thin(o); }]); };
  const tone = n => { const [lo, hi, st, fn] = TONES[n]; for (let m = lo; m <= hi; m += st) job(n + ':' + m, () => fn(m)); }, drum = n => { for (let v = 0; v < DRUMS[n][0]; v++) job('~' + n + ':' + v, DRUMS[n][1]); };
  const fx = n => { const [c, , fn] = FXS[n]; for (let v = 0; v < c; v++) job('!' + n + ':' + v, () => { const x = fn(); return { ch: even(Array.isArray(x) ? x : [x]) }; }); };
  job('hall', hall); ['hover', 'click', 'tab', 'back', 'open', 'go', 'pick', 'place'].forEach(fx); ['piano', 'choir', 'celli'].forEach(tone); drum('odai'); drum('swell'); ['str', 'bass', 'vln'].forEach(tone); ['kick', 'snr', 'hat', 'tom', 'crash', 'timp'].forEach(n => DRUMS[n] ? drum(n) : tone(n)); ['gtr', 'mute', 'lead', 'brass', 'vln', 'pizz', 'koto', 'sham', 'shaku', 'celli'].forEach(tone);
  Object.keys(DRUMS).forEach(drum); Object.keys(FXS).filter(n => /^(gong|drumcall|h_|s_|counter|warn|cheer|roar|gasp)/.test(n)).forEach(fx); Object.keys(FXS).forEach(fx); Object.keys(BEDS).forEach(n => job('@' + n, BEDS[n])); Object.keys(TONES).forEach(tone);
  const info = { tones: {}, drums: {}, fx: {} }; for (const k in TONES) info.tones[k] = TONES[k].slice(0, 3); for (const k in DRUMS) info.drums[k] = DRUMS[k][0]; for (const k in FXS) info.fx[k] = FXS[k].slice(0, 2);
  return { jobs, info };
}

/* ================= 2. the score ================= */
/* Notes: "a4:1 bb4 f5:2" are pitch and beats, a missing length repeats the last one, | ends a bar, r rests.
   A part plays the melody (m), a harmony under it (h), or a pattern of steps: b bass, B bass an octave up, f fifth, p power chord, c whole chord, 0-9 chord tones upward from `lo`, - hold, . rest. Several patterns take turns by bar.
   at: danger where the part enters. to: danger where it steps back. on: scenes it plays in. fill: only the last bar of a section. rest: not in the last bar.
   form: section letter + scene letter, +2 = the whole band moves up two semitones.
   The motif of the whole game is a fifth up and a step back, then three steps climbing (d a g, e f g). It belongs to the player's team. The dark mirror plays it upside down. */
const N = (i, w, lo, v, o = {}) => ({ i, w, lo, v, ...o }), D = (d, w, v, o = {}) => ({ d, w, v, ...o });
const R1 = ['x', ...Array(7).fill('.')], CRASH = R1.map(s => s + '...'), FILLS = ['........ggooxxxx', '....x.x.oxoxxxxx'];
/* the fight band: how the layers rise. Every fight song gets this and then its own voices on top.
   0 drums and bass with a lead you can hum, .2 muted guitar, .35 strings, .45 open guitar, brass hits and crash, .6 lead guitar and running strings, .75 choir and taiko, .88 the stands shout along */
const BAND = o => [
  N(o.lv, 'm', o.lvo || 0, o.vv || .3, { on: 'ab' }), N(o.lc, 'm', o.lco || 0, o.vc || .3, { on: 'cdf' }), N(o.lb || o.lv, 'm', o.lbo || 0, .3, { on: 'e' }), N('lead', 'm', 0, .3, { at: .58, on: 'bdf' }), N('lead', 'h', 0, .17, { at: .7, on: 'df' }), N('brass', 'm', o.bro || 0, .15, { at: .5, on: 'df' }),
  N('bass', o.bass || ['b b b b b b f b', 'b b b b b f b B'], 28, .5, { len: .86, on: 'abcdf' }), N('bass', 'b - - - . . f .', 28, .5, { on: 'e' }),
  N('mute', o.mute || ['p . p p . p p .', 'p . p p . p . p'], 38, .34, { at: .16, on: 'abf' }), N('gtr', o.riff || ['p - - . p - - -', 'p - - . p - p -'], 38, .3, { at: .4, on: 'cdf' }), N('gtr', 'p - - - - - - -', 38, .22, { at: .62, on: 'abe' }), N('mute', 'p p p p p p p p', 38, .22, { at: .8, on: 'df' }),
  N('str', 'c - - -', 57, .1, { at: .3 }), N('str', o.run || '0 1 2 3 2 1 2 1 0 1 2 3 4 3 2 1', 67, .13, { at: .58, on: 'bcdf', len: .85 }), N('brass', o.stab || ['c . . c . . . .', 'c . . c . . c .'], 52, .12, { at: .46, len: .7, on: o.sb || 'bd' }), N('choir', 'c - - -', 53, .15, { at: .72 }), N('celli', 'b b b b b b b b', 38, .16, { at: .52, on: 'abcd', len: .7 }),
  D('kick', o.kick || ['x..x..x...x..x..', 'x..x..x.x.x...x.'], .44, { on: 'abcdf' }), D('kick', 'x.......', .44, { on: 'e' }), D('kick', '..x...x...x...x.', .24, { at: .86, on: 'df' }), D('snr', o.snr || ['....x.......x...', '....x.......x..g'], .32, { rest: 1, on: 'abcdf' }), D('snr', FILLS, .3, { fill: 1 }), D('snr', '........x.......', .3, { on: 'e', rest: 1 }),
  D('hat', o.hat || 'x.o.x.o.x.o.x.o.', .1, { to: .62, on: 'abce' }), D('ohat', '..x...x...x...x.', .1, { at: .5, on: 'bcdf' }), D('ride', 'x.x.x.x.', .1, { on: 'df' }), D('crash', CRASH, .17, { at: .1, on: 'cdef' }), D('crash', CRASH, .15, { at: .45, on: 'ab' }), D('tom', '..........x.x...', .26, { fill: 1, at: .2 }), D('ltom', '..............x.', .28, { fill: 1, at: .2 }),
  D('taiko', o.taiko || ['x..x..x.', 'x..x..xx'], .26, { at: .7 }), D('hey', o.hey || ['....x.......x...', '....x.......x.x.'], .22, { at: .86, on: 'df' }), D('clap', '....x.......x...', .14, { at: .86, on: 'bdf' }),
];
const SCORE = {
  // ---- title: the vow ----
  title: { bpm: 132, beats: 4, key: 62, back: 1, sec: {
    I: ['Dm | C | Bb | F/A | Gm | Dm/F | Em7b5 | A7', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | d5:1.5 bb5:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 d5:1 | f5:1.5 e5:.5 d5:2 | e5:1 g5:1 bb5:1 g5:1 | a5:3 r:1'],
    V: ['Dm | Dm | Bb | C | Dm | Dm | Gm | A7', 'r:.5 a4:.5 d5:.5 e5:.5 f5:1 e5:.5 d5:.5 | a4:1.5 c5:.5 d5:2 | r:.5 d5:.5 d5:.5 f5:.5 bb5:1 a5:.5 f5:.5 | g5:1.5 e5:.5 c5:2 | r:.5 a4:.5 d5:.5 e5:.5 f5:1 g5:.5 a5:.5 | a5:1.5 f5:.5 d5:2 | r:.5 bb4:.5 d5:.5 g5:.5 bb5:1 a5:.5 g5:.5 | a5:1.5 g5:.5 e5:1 c#5:1'],
    P: ['Gm | C | F | Bb | Gm | Em7b5 | A7sus4 | A7', 'd5:1 bb4:.5 d5:.5 g5:2 | e5:1 c5:.5 e5:.5 g5:2 | a5:1 f5:.5 a5:.5 c6:2 | bb5:1.5 a5:.5 f5:2 | g5:1 d5:.5 g5:.5 bb5:2 | bb5:1 g5:.5 e5:.5 g5:2 | a5:1 e5:.5 a5:.5 d6:2 | c#6:2 a5:1 e5:1'],
    C: ['Bb | C | Am | Dm | Bb | C | F | A7 | Bb | C | Am | Dm | Gm | A7 | Dm | Dm', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 f5:1 | g5:1.5 f5:.5 e5:1 c5:1 | f5:1 a5:1 c6:1.5 a5:.5 | g5:1 e5:1 c#5:2 | d5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 bb5:1 | a5:1.5 g5:.5 e5:1 c#5:1 | d5:4 | r:4'],
    S: ['Dm | Bb | F | C | Gm | Dm | Bb | A7', 'd5:.5 f5:.25 a5:.25 d6:1 c6:.5 a5:.5 f5:.5 g5:.5 | f5:.5 d5:.25 f5:.25 bb5:1.5 a5:.5 f5:1 | a5:.5 c6:.25 a5:.25 f5:.5 a5:.5 c6:2 | c6:.5 g5:.25 e5:.25 g5:.5 c6:.5 g5:2 | g5:.5 bb5:.25 g5:.25 d5:.5 g5:.5 bb5:1 d6:1 | d6:.5 a5:.25 f5:.25 a5:.5 d6:.5 a5:2 | bb5:.5 d6:.25 bb5:.25 f5:.5 bb5:.5 d6:1 c6:.5 bb5:.5 | c#6:1 a5:.5 g5:.5 e5:.5 g5:.5 a5:1'] },
    form: 'Ia Vb Pc Cd Ib Se Pc Cd Cf+2', parts: [
      N('piano', 'm', 0, .42, { on: 'a' }), N('piano', '0 1 2 3 2 1 2 1', 50, .2, { on: 'ab' }), N('piano', '. c . c . c . c', 57, .13, { on: 'cd', len: .5 }), N('choir', 'c - - -', 53, .13, { on: 'a' }), N('vln', 'm', 0, .26, { on: 'bc' }), N('str', 'm', 0, .16, { on: 'c' }), N('lead', 'm', 0, .32, { on: 'def' }), N('brass', 'm', 0, .19, { on: 'df' }), N('lead', 'h', 0, .16, { on: 'df' }), N('str', 'm', 12, .1, { on: 'f' }),
      N('str', 'c - - -', 57, .1, { on: 'bcdef' }), N('str', '0 1 2 3 2 1 2 1 0 1 2 3 4 3 2 1', 67, .1, { on: 'df', len: .85 }), N('choir', 'c - - -', 53, .14, { on: 'df' }), N('celli', 'b - - -', 36, .2, { on: 'a' }), N('brass', ['c . . c . . . .', 'c . . c . . c .'], 52, .1, { on: 'ce', len: .7 }),
      N('bass', ['b b b b b b f b', 'b b b b b f b B'], 28, .46, { on: 'bcdef', len: .86 }), N('mute', ['p . p p . p p .', 'p . p p . p . p'], 38, .28, { on: 'be' }), N('gtr', ['p - - . p - - -', 'p - - . p - p -'], 38, .25, { on: 'cdf' }),
      D('kick', ['x..x..x...x..x..', 'x..x..x.x.x...x.'], .4, { on: 'bcdef' }), D('snr', ['....x.......x...', '....x.......x..g'], .28, { on: 'bcdef', rest: 1 }), D('snr', FILLS, .27, { on: 'bcdef', fill: 1 }), D('hat', 'x.o.x.o.x.o.x.o.', .09, { on: 'bce' }), D('ride', 'x.x.x.x.', .09, { on: 'df' }), D('ohat', '..x...x...x...x.', .08, { on: 'df' }), D('crash', CRASH, .16, { on: 'bcdef' }), D('odai', ['x...', '....', 'x...', '....', 'x...', '....', 'x...', 'x.xx'], .3, { on: 'a' }), D('taiko', ['x..x..x.', 'x..x..xx'], .2, { on: 'cf' }), D('tom', '..........x.x...', .24, { on: 'bcdef', fill: 1 }), D('swell', ['.', '.', '.', '.', '.', '.', '.', 'o'], .16, { on: 'ac' }) ] },

  // ---- camp at evening: the same vow, sung by the fire ----
  camp: { gain: 1.5, bpm: 80, beats: 4, key: 67, sec: {
    A: ['G | D/F# | Em | C | G/B | C | Am7 | D7', 'g4:1.5 d5:1.5 b4:1 | a4:1 b4:.5 a4:2.5 | b4:1.5 g5:1.5 e5:1 | c5:1 d5:.5 e5:2.5 | d5:1.5 b4:.5 g4:1 b4:1 | c5:1.5 e5:.5 g5:2 | e5:1 c5:1 a4:1 c5:1 | d5:3 r:1'],
    B: ['Em | Bm | C | G | Am | Em | C | D', 'e5:1 g5:.5 e5:.5 b4:2 | d5:1 f#5:.5 d5:.5 b4:2 | c5:1 e5:.5 g5:.5 a5:1 g5:1 | d5:3 b4:1 | c5:1 e5:.5 a5:.5 g5:1 e5:1 | b4:2 e5:1 g5:1 | e5:1.5 d5:.5 c5:1 e5:1 | d5:2 a4:1 f#4:1'],
    C: ['C | D | Bm | Em | C | D | G | G', 'g5:1.5 e5:.5 c5:1 e5:1 | f#5:1.5 d5:.5 a4:2 | b4:1 d5:.5 f#5:.5 b5:1 a5:1 | g5:3 e5:1 | g5:1.5 a5:.5 g5:1 e5:1 | f#5:1 e5:.5 d5:.5 a4:2 | b4:1 d5:1 g5:2 | g5:2 r:2'] },
    form: 'Aa Ab Bc Cd Aa Be Cd', parts: [
      N('koto', 'm', 0, .42, { on: 'ab' }), N('shaku', 'm', 0, .26, { on: 'cd' }), N('piano', 'm', 0, .3, { on: 'e' }), N('shaku', 'h', 0, .13, { on: 'be' }), N('vln', 'm', 0, .14, { on: 'd' }),
      N('piano', '0 . 2 . 1 . 3 .', 55, .17, { on: 'bcde' }), N('koto', '. 0 . 2 . 1 . 3', 62, .13, { on: 'cd' }), N('box', ['3 . . . . . 2 .', '. . . . . . . .'], 74, .1, { on: 'ae' }), N('str', 'c - - -', 53, .09, { on: 'bcde' }), N('bass', ['b - - . f - . .', 'b - - . . . f .'], 31, .3, { on: 'bcde' }), N('pizz', 'b . . . f . . .', 36, .3, { on: 'a' }), N('celli', 'b - - -', 36, .12, { on: 'd' }),
      D('shak', '..x...x.', .08, { on: 'cd' }), D('taiko', ['g.......', '........'], .16, { on: 'cd' }), D('rim', '....g...', .08, { on: 'd' }), D('hyo', ['........', '......g.'], .05, { on: 'be' }) ] },

  // ---- draft: light feet, a plan forming ----
  draft: { gain: 1.2, bpm: 112, beats: 4, key: 60, sec: {
    A: ['Cm7 | F7 | Cm7 | F7 | Ab | Bb | Gm | G7', 'c5:.5 eb5:.5 g5:1 f5:.5 eb5:.5 c5:1 | a4:1 c5:.5 eb5:.5 c5:2 | c5:.5 eb5:.5 g5:1 bb5:.5 g5:.5 eb5:1 | f5:1 eb5:.5 c5:.5 a4:2 | c5:.5 eb5:.5 ab5:1 g5:.5 eb5:.5 c5:1 | d5:.5 f5:.5 bb5:1 f5:2 | g5:1 d5:.5 bb4:.5 d5:1 g4:1 | b4:1 d5:1 f5:.5 d5:.5 g4:1'],
    B: ['Ab | Bb | Eb | Cm | Fm | G7 | Cm | Cm', 'eb5:1.5 c5:.5 ab4:1 c5:1 | f5:1.5 d5:.5 bb4:1 d5:1 | g5:1.5 f5:.5 eb5:1 bb4:1 | g5:1 eb5:.5 g5:.5 c6:2 | ab5:1 f5:.5 ab5:.5 c6:1 ab5:1 | g5:1 f5:.5 d5:.5 b4:2 | c5:1 eb5:.5 g5:.5 c5:2 | r:4'],
    C: ['Fm7 | Gm7 | Ab | Bb | Fm7 | Gm7 | Ab | G7', 'c5:2 ab4:1 c5:1 | d5:2 bb4:1 d5:1 | eb5:1.5 c5:.5 ab4:2 | f5:1.5 d5:.5 bb4:2 | ab5:2 f5:1 c5:1 | bb5:2 g5:1 d5:1 | c6:1 ab5:1 eb5:1 c5:1 | b4:2 d5:1 f5:1'] },
    form: 'Aa Ab Bc Cd Ab Bc Ce', parts: [
      N('sham', 'm', 0, .3, { on: 'ab' }), N('koto', 'm', 0, .3, { on: 'bc' }), N('shaku', 'm', 0, .22, { on: 'cd' }), N('piano', 'm', 0, .28, { on: 'e' }), N('vln', 'h', 0, .12, { on: 'c' }),
      N('piano', ['. . c . . c . .', '. c . . c . . c'], 58, .15, { on: 'abce', len: .5 }), N('pizz', ['b . . b . f . .', 'b . . b . . f B'], 36, .42), N('bass', ['b . . b . f . .', 'b . . b . . f B'], 28, .34, { on: 'bce', len: .8 }), N('str', 'c - - -', 56, .1, { on: 'cde' }), N('mute', ['. . . . . . p p', '. . p . . . . p'], 41, .12, { on: 'c' }), N('piano', '0 1 2 3 2 1 2 1', 60, .13, { on: 'd' }),
      D('kick', ['x.....x.', 'x..x....'], .32, { on: 'bce' }), D('rim', ['....x...', '....x..g'], .16, { on: 'abce' }), D('shak', 'x.o.x.o.x.o.x.o.', .07, { on: 'bcde' }), D('clap', '....x.......x...', .1, { on: 'c' }), D('hyo', ['............g.g.', '................'], .06, { on: 'ab' }), D('shime', '..........g.oogg', .12, { fill: 1 }), D('taiko', 'x.......', .16, { on: 'd' }) ] },

  // ---- versus: the walk to the ring ----
  versus: { bpm: 126, beats: 4, key: 62, back: 1, sec: {
    A: ['Dm | Dm | Bb | Bb | Gm | Gm | A7 | A7', 'd4:1.5 a4:1.5 g4:1 | a4:2 r:2 | d4:1.5 bb4:1.5 a4:1 | bb4:2 r:2 | g4:1.5 d5:1.5 bb4:1 | d5:2 g4:1 bb4:1 | a4:1.5 e5:1.5 c#5:1 | a4:1 c#5:1 e5:1 g5:1'],
    B: ['Dm | C | Bb | Gm | Eb | Eb | A7 | A7', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | f5:1.5 d6:1.5 bb5:1 | g5:1 a5:.5 bb5:2.5 | g5:1.5 bb5:2.5 | eb5:1 g5:1 bb5:2 | a5:1.5 e5:1.5 g5:1 | a5:4'] },
    form: 'Aa Bb Ac Bd Ac+2 Bd+2', parts: [
      N('brass', 'm', 0, .28, { on: 'acd' }), N('str', 'm', 0, .26, { on: 'bd' }), N('brass', 'm', 0, .2, { on: 'b' }), N('lead', 'm', 0, .27, { on: 'd' }), N('choir', 'm', 0, .16, { on: 'd' }), N('celli', 'b b f b b f b f', 38, .3, { len: .7 }), N('str', '0 0 1 0 0 2 0 1 0 0 1 0 0 2 0 3', 62, .13, { on: 'bcd', len: .7 }), N('str', 'c - - -', 55, .1), N('choir', 'c - - -', 50, .15, { on: 'bcd' }), N('gtr', 'p - - - - - - .', 38, .22, { on: 'cd' }), N('mute', 'p . . p . . p .', 38, .24, { on: 'bcd' }), N('bass', 'b - - b - - b -', 28, .4, { on: 'bcd' }),
      D('odai', ['x.......', 'x.....o.'], .42), D('taiko', ['x..x..x.x..x..x.', 'x..x..x.x..xx.xx'], .26), D('shime', ['..g...g...g...g.', '..g...g...g.gogx'], .12), D('snr', 'g.ggg.ggg.ggooxx', .16, { on: 'bcd' }), D('crash', CRASH, .16, { on: 'bcd' }), D('timp', ['x...', '....', 'x...', '....', 'x...', '....', 'x...', 'oxxx'], .3, { pitch: 1 }), D('hyo', ['x...............', '................'], .08, { on: 'a' }), D('swell', ['.', '.', '.', '.', '.', '.', '.', 'x'], .16), D('stomp', 'x...x...', .16, { on: 'd' }) ] },

  // ---- school gym: first bell ----
  gym: { bpm: 166, beats: 4, key: 64, sec: {
    A: ['Em | C | D | Em | Em | C | Am | B7', 'e5:.5 b4:.5 e5:.5 g5:1 f#5:.5 e5:1 | g5:1.5 e5:.5 c5:2 | f#5:.5 d5:.5 f#5:.5 a5:1 g5:.5 f#5:1 | g5:1 f#5:.5 e5:.5 b4:2 | e5:.5 b4:.5 e5:.5 g5:1 f#5:.5 e5:1 | g5:1.5 a5:.5 g5:1 e5:1 | c6:1 a5:.5 e5:.5 a5:2 | b5:1 a5:.5 f#5:.5 d#5:2'],
    B: ['C | D | Bm | Em | C | D | B7 | B7', 'e5:1 g5:.5 e5:.5 c5:2 | f#5:1 a5:.5 f#5:.5 d5:2 | b5:1 f#5:.5 d5:.5 f#5:2 | g5:1 b5:.5 g5:.5 e5:2 | g5:1 e5:.5 g5:.5 c6:2 | a5:1 f#5:.5 a5:.5 d6:2 | b5:1.5 a5:.5 f#5:1 d#5:1 | b4:1 d#5:1 f#5:1 a5:1'],
    C: ['C | D | G | Em | C | D | Em | Em | C | D | G | B7/D# | C | D | Em | B7', 'g5:1.5 e5:1.5 g5:1 | a5:1.5 f#5:1.5 a5:1 | b5:2.5 d6:.5 b5:1 | g5:3 e5:.5 f#5:.5 | g5:1.5 e5:1.5 c6:1 | a5:1 b5:.5 a5:.5 f#5:2 | e5:3 b4:1 | e5:1 g5:1 b5:2 | c6:1.5 g5:1.5 c6:1 | d6:1.5 a5:1.5 d6:1 | b5:2.5 a5:.5 g5:1 | f#5:3 a5:.5 b5:.5 | c6:1 b5:.5 g5:.5 e5:2 | d6:1 c6:.5 a5:.5 f#5:2 | e5:1 f#5:.5 g5:.5 b5:2 | b5:1 a5:1 f#5:1 d#5:1'],
    D: ['Em | Em | F | F | Em | Em | F | B7', 'e5:3 b4:1 | g5:2 f#5:1 e5:1 | f5:3 c5:1 | a5:2 g5:1 f5:1 | e5:1 b4:1 e5:1 g5:1 | b5:3 g5:1 | c6:2 a5:1 f5:1 | f#5:1 d#5:1 b4:2'] },
    form: 'Aa Ab Bc Cd De Ab Bc Cf', parts: [...BAND({ lv: 'piano', lc: 'brass', lb: 'vln', vv: .34, vc: .24 }), N('piano', ['. c . c . c . c', '. c . c . c c .'], 57, .13, { on: 'bcdf', to: .7, len: .5 }), N('vln', 'm', 0, .2, { on: 'df' })] },

  // ---- rain and fast streets: outrun it ----
  storm: { bpm: 176, beats: 4, key: 66, sec: {
    A: ['F#m | D | E | C#m | F#m | D | Bm | C#7', 'c#5:1 f#5:1.5 g#5:.5 a5:1 | a5:1.5 f#5:.5 d5:2 | g#5:1 e5:1.5 f#5:.5 g#5:1 | e5:1.5 c#5:.5 g#4:2 | c#5:1 f#5:1.5 g#5:.5 a5:1 | a5:1.5 b5:.5 a5:1 f#5:1 | d6:1.5 b5:.5 f#5:2 | f5:1 g#5:1 b5:1 g#5:1'],
    B: ['D | E | C#m | F#m | D | E | A | C#7', 'f#5:2 a5:1 f#5:1 | g#5:2 b5:1 g#5:1 | e5:1 g#5:1 c#6:2 | a5:2 f#5:2 | d6:2 c#6:1 a5:1 | b5:2 g#5:1 e5:1 | c#6:1.5 b5:.5 a5:2 | g#5:1 f5:1 c#5:2'],
    C: ['D | E | F#m | F#m | D | E | A | C#7 | D | E | C#m | F#m | Bm | C#7 | F#m | F#m', 'a5:3 c#6:1 | b5:3 g#5:1 | a5:1 g#5:.5 f#5:.5 c#5:2 | f#5:1 a5:1 c#6:2 | d6:3 c#6:1 | b5:1.5 c#6:.5 b5:1 g#5:1 | a5:1 e5:1 c#5:1 e5:1 | f5:2 g#5:2 | a5:3 d6:1 | b5:3 e6:1 | c#6:1 b5:.5 g#5:.5 e5:2 | f#5:1 a5:1 c#6:2 | d6:1 c#6:.5 b5:.5 f#5:2 | f5:1 g#5:1 b5:1 c#6:1 | a5:1.5 g#5:.5 f#5:2 | f#5:4'],
    D: ['Bm | F#m | D | A | Bm | F#m | G | C#7', 'b4:2 d5:1 f#5:1 | a5:2 f#5:1 c#5:1 | d5:2 f#5:1 a5:1 | e5:4 | d5:2 f#5:1 b5:1 | c#6:2 a5:1 f#5:1 | b5:2 g5:1 d5:1 | c#5:1 f5:1 g#5:2'] },
    form: 'Aa Bb Cd De Ab Bc Cf', parts: [...BAND({ lv: 'vln', lc: 'vln', lb: 'piano', vv: .3, vc: .32, kick: ['x...x...x...x...', 'x...x...x..xx.x.'], hat: '..x...x...x...x.', riff: ['p - . p - . p -', 'p - . p - p p -'] }), N('piano', '0 1 2 3 4 3 2 1 0 1 2 3 4 3 2 1', 61, .13, { on: 'abce', len: .9 }), N('piano', 'm', 12, .13, { on: 'df' }), N('syn', '0 2 1 3 2 4 3 2', 54, .07, { on: 'abdf', at: .22, len: .5 })] },

  // ---- shrine and temple: old drums ----
  shrine: { bpm: 142, beats: 4, key: 62, sec: {
    A: ['Dm | Dm | Eb | Dm | Dm | Gm | Eb | A7', 'a4:1 bb4:.5 a4:.5 d5:2 | f5:1 e5:.5 d5:.5 a4:2 | g4:1 bb4:.5 eb5:.5 g5:1 f5:1 | d5:3 a4:1 | a5:1 bb5:.5 a5:.5 f5:1 d5:1 | g5:1 a5:.5 g5:.5 d5:2 | eb5:1 g5:.5 bb5:.5 g5:1 eb5:1 | e5:1 c#5:1 a4:2'],
    B: ['Bb | C | Dm | Dm | Bb | Gm | Eb | A7', 'f5:1.5 d5:.5 bb4:1 d5:1 | g5:1.5 e5:.5 c5:1 e5:1 | a5:1.5 g5:.5 f5:1 d5:1 | a5:3 bb5:.5 a5:.5 | bb5:1 f5:.5 d5:.5 f5:2 | d6:1 bb5:.5 g5:.5 bb5:2 | bb5:1.5 g5:.5 eb5:2 | c#5:1 e5:1 g5:1 a5:1'],
    C: ['Dm | Bb | C | Dm | Dm | Bb | Eb | A7 | Gm | C | F | Bb | Gm | A7 | Dm | Dm', 'd5:1 a5:2 g5:.5 f5:.5 | d5:1 bb5:2 a5:.5 f5:.5 | e5:1 g5:1 c6:1 g5:1 | a5:3 f5:.5 g5:.5 | a5:1 d6:2 c6:.5 a5:.5 | bb5:1 f5:2 d5:1 | eb5:1 g5:.5 bb5:.5 eb6:1 bb5:1 | a5:2 c#5:1 e5:1 | d5:1 g5:1 bb5:1 a5:.5 g5:.5 | g5:1 c6:2 e5:1 | f5:1 a5:1 c6:1 a5:1 | f5:1 bb5:1.5 a5:.5 f5:1 | g5:1 bb5:1 d6:1 bb5:1 | a5:1 g5:.5 e5:.5 c#5:2 | d5:1 e5:.5 f5:.5 a5:2 | d5:4'],
    D: ['Dm | Dm | Eb | Eb | Dm | Dm | Gm | A7', 'r:4 | r:2 a4:.5 bb4:.5 a4:1 | r:4 | r:2 g4:.5 bb4:.5 eb5:1 | r:4 | r:2 a5:.5 bb5:.5 a5:1 | g5:1 d5:1 bb4:1 d5:1 | a4:2 c#5:1 e5:1'] },
    form: 'Aa Ab Bb Cd De Bc Cf', parts: [...BAND({ lv: 'sham', lc: 'shaku', lb: 'shaku', vv: .3, vc: .3, kick: ['x.....x...x.....', 'x.....x...x...x.'], snr: '....g.......x...', hat: 'g.g.x.g.g.g.x.g.', taiko: ['x..x..x.x..x..x.', 'x..x..x.x.x.xxxx'], stab: ['c . . . . . . .', 'c . . . . . c c'] }), N('sham', '0 0 2 0 1 0 2 3', 62, .15, { on: 'bcd', len: .8 }), N('koto', 'm', 0, .24, { on: 'df' }), D('odai', ['x...', '..x.'], .34), D('taiko', ['x..x..x.x..x..x.', 'x..x..x.x.x.xxxx'], .3, { on: 'e' }), D('shime', ['x.oox.oox.oox.oo', 'x.oox.oox.ooxxxx'], .13, { on: 'bcdef' }), D('hyo', ['x...............', '................'], .1)] },

  // ---- sold-out stadium: stamp, stamp, clap ----
  stadium: { bpm: 152, beats: 4, key: 67, sec: {
    A: ['Gm | Gm | Eb | F | Gm | Gm | Cm | D7', 'g4:.5 bb4:.5 d5:1 r:.5 d5:.5 c5:.5 bb4:.5 | d5:1 g5:1 r:2 | eb5:.5 g5:.5 bb5:1 r:.5 bb5:.5 g5:.5 eb5:.5 | f5:1 a5:1 r:2 | g5:.5 a5:.5 bb5:1 r:.5 a5:.5 g5:.5 d5:.5 | g5:1 d5:1 bb4:2 | c5:.5 eb5:.5 g5:1 r:.5 g5:.5 eb5:.5 c5:.5 | d5:1 f#5:1 a5:1 c6:1'],
    B: ['Eb | F | Dm | Gm | Eb | F | D7 | D7', 'g5:1.5 bb5:.5 g5:1 eb5:1 | a5:1.5 c6:.5 a5:1 f5:1 | f5:1 a5:.5 f5:.5 d5:2 | g5:1 bb5:.5 g5:.5 d5:2 | bb5:1.5 g5:.5 eb5:1 g5:1 | c6:1.5 a5:.5 f5:1 a5:1 | d6:2 c6:1 a5:1 | f#5:2 a5:2'],
    C: ['Bb | F/A | Gm | Dm | Eb | Bb/D | Cm | F | Bb | F/A | Gm | D7/F# | Eb | F | Gm | D7', 'd5:1 f5:1 bb5:1.5 a5:.5 | a5:1.5 g5:.5 f5:1 c5:1 | d5:1 g5:1 bb5:1.5 a5:.5 | a5:3 f5:1 | g5:1.5 bb5:.5 eb6:1 d6:.5 bb5:.5 | f5:1 bb5:1 d6:2 | c6:1.5 bb5:.5 g5:1 eb5:1 | f5:2 a5:1 c6:1 | d6:1.5 c6:.5 bb5:1 f5:1 | c6:1.5 bb5:.5 a5:1 f5:1 | bb5:1 a5:.5 g5:.5 d5:2 | f#5:1 a5:1 d6:2 | eb6:1.5 d6:.5 bb5:1 g5:1 | c6:1.5 bb5:.5 a5:1 f5:1 | g5:1 a5:.5 bb5:.5 d6:2 | d6:1 c6:1 a5:1 f#5:1'],
    D: ['Cm | Gm | Eb | Bb | Cm | Gm | Ab | D7', 'eb5:3 c5:1 | d5:3 bb4:1 | g5:3 eb5:1 | f5:4 | eb5:1 g5:1 c6:2 | bb5:1 g5:1 d5:2 | c6:1.5 ab5:.5 eb5:2 | d5:1 f#5:1 a5:2'] },
    form: 'Aa Ab Bc Cd De Bc Cf', parts: [...BAND({ lv: 'brass', lc: 'brass', lb: 'lead', vv: .24, vc: .26, kick: ['x...x.....x.x...', 'x...x.....x.x.x.'], bass: ['b . b b . b b .', 'b . b b . b f B'], stab: ['. . . . . . c c', '. . . . . . c .'], sb: 'bcd' }), N('piano', 'c . . c . . c .', 57, .13, { on: 'bcdf', to: .75, len: .6 }), N('choir', 'm', 0, .14, { on: 'df' }), D('stomp', 'x.x.....x.x.....', .3, { on: 'abce' }), D('clap', '....x.......x...', .17, { on: 'abce' }), D('oh', ['................', '........x...x...'], .16, { on: 'a', at: .1 })] },

  // ---- high places: a waltz with nothing underneath ----
  heights: { bpm: 186, beats: 3, key: 71, sec: {
    A: ['Bm | G | A | F#m | Bm | G | Em | F#7', 'b4:1 d5:1 f#5:1 | b5:2 g5:1 | a5:1 e5:1 c#5:1 | f#5:2 c#5:1 | d5:1 f#5:1 b5:1 | d6:2 b5:1 | g5:1 b5:1 e5:1 | f#5:2 a#5:1'],
    B: ['G | A | D | Bm | G | A | F#7 | F#7', 'b5:1 d6:1 b5:1 | c#6:2 a5:1 | f#5:1 a5:1 d6:1 | d6:2 b5:1 | b5:1 a5:1 g5:1 | e5:1 a5:1 c#6:1 | a#5:2 c#6:1 | f#5:3'],
    C: ['G | A | F#m | Bm | Em | A | D | D | G | A | F#m | Bm | Em | F#7 | Bm | Bm', 'g5:1 b5:1 d6:1 | c#6:2 a5:1 | a5:1 c#6:1 f#5:1 | b5:3 | g5:1 b5:1 e6:1 | c#6:2 e5:1 | f#5:1 a5:1 d6:1 | a5:3 | d6:1 b5:1 g5:1 | e5:1 a5:1 c#6:1 | c#6:2 a5:1 | d6:2 b5:1 | e5:1 g5:1 b5:1 | a#5:2 f#5:1 | b5:3 | b5:2 r:1'],
    D: ['Bm | Bm | C | C | Bm | Bm | Em | F#7', 'f#5:3 | b5:2 f#5:1 | g5:3 | e5:2 g5:1 | f#5:1 d5:1 b4:1 | d5:3 | e5:1 g5:1 b5:1 | a#5:3'] },
    form: 'Aa Ab Bc Cd De Ab Bc Cd Cf', parts: [
      N('piano', 'm', 0, .34, { on: 'abe' }), N('vln', 'm', 0, .32, { on: 'cdf' }), N('lead', 'm', 0, .28, { at: .56, on: 'bdf' }), N('lead', 'h', 0, .16, { at: .7, on: 'df' }), N('choir', 'm', 0, .15, { at: .4, on: 'df' }), N('box', 'm', 12, .16, { on: 'ae' }), N('brass', 'm', 0, .14, { at: .5, on: 'df' }),
      N('piano', ['0 1 2 3 2 1', '0 2 1 3 2 4'], 59, .16), N('bass', ['b . . b . f', 'b . b b . f'], 28, .48, { on: 'abcdf', len: .9 }), N('bass', 'b - - - - .', 28, .42, { on: 'e' }), N('mute', ['p . p p . p', 'p . p p p .'], 38, .32, { at: .16, on: 'abf' }), N('gtr', ['p - - p - -', 'p - - p - p'], 38, .28, { at: .4, on: 'cdf' }), N('gtr', 'p - - - - -', 38, .2, { at: .62, on: 'abe' }), N('str', 'c - -', 57, .11, { at: .2 }), N('str', '0 1 2 3 4 3', 67, .13, { at: .56, on: 'bcdf', len: .85 }), N('brass', ['c . . . . .', 'c . . c . c'], 52, .12, { at: .46, len: .7, on: 'bcd' }), N('choir', 'c - -', 53, .14, { at: .7 }), N('celli', 'b b b b b b', 38, .17, { at: .5, on: 'abcd', len: .7 }),
      D('kick', ['x.....', 'x..x..'], .42), D('kick', ['x.x.x.'], .24, { at: .86, on: 'df' }), D('snr', ['...x..', '...x.g'], .28, { on: 'abcdf', rest: 1 }), D('snr', 'ggooxxxxxxxx', .22, { fill: 1 }), D('ride', 'x.x.x.', .11), D('shime', '..o..o', .12, { on: 'bcdf', at: .24 }), D('ohat', '..x..x', .09, { at: .5, on: 'cdf' }), D('crash', R1.map(s => s + '..'), .16, { at: .1, on: 'cdef' }), D('tom', '....x.', .24, { fill: 1, at: .2 }), D('taiko', ['x..x.x', 'x..xxx'], .26, { at: .7 }), D('hey', ['x..', '...'], .2, { at: .86, on: 'df' }) ] },

  // ---- lantern festival: dance first, fight second ----
  festival: { bpm: 150, beats: 4, key: 69, sec: {
    A: ['A | A | D | E | A | F#m | Bm | E7', 'e5:.5 f#5:.5 a5:1 f#5:.5 e5:.5 c#5:1 | a5:1 e5:.5 f#5:.5 e5:2 | f#5:.5 a5:.5 b5:1 a5:.5 f#5:.5 d5:1 | b4:1 e5:.5 g#5:.5 e5:2 | e5:.5 f#5:.5 a5:1 c#6:.5 a5:.5 e5:1 | f#5:1 a5:.5 c#6:.5 a5:2 | b5:1 f#5:.5 d5:.5 f#5:1 b5:1 | g#5:1 b5:.5 g#5:.5 e5:2'],
    B: ['D | E | C#m | F#m | D | E | A | E7', 'f#5:1.5 a5:.5 d6:1 a5:1 | g#5:1.5 b5:.5 e6:1 b5:1 | c#6:1 g#5:.5 e5:.5 g#5:2 | a5:1 c#6:.5 a5:.5 f#5:2 | d5:1 f#5:1 a5:2 | e5:1 g#5:1 b5:2 | c#6:1.5 b5:.5 a5:1 e5:1 | b5:1 g#5:1 e5:2'],
    C: ['A | E/G# | F#m | D | A | E | D | E | A | E/G# | F#m | D | Bm | E7 | A | A', 'c#6:1.5 a5:1.5 e5:1 | b5:1.5 g#5:1.5 e5:1 | a5:1 b5:.5 c#6:.5 a5:1 f#5:1 | f#5:1 e5:.5 f#5:.5 a5:2 | c#6:1.5 a5:1.5 c#6:1 | e6:1.5 b5:1.5 g#5:1 | f#5:1 a5:1 d6:1.5 a5:.5 | b5:3 g#5:.5 b5:.5 | c#6:1.5 a5:1.5 e5:1 | b5:1.5 g#5:1.5 e5:1 | a5:1 b5:.5 a5:.5 f#5:2 | d6:1.5 a5:.5 f#5:2 | d6:1 b5:1 f#5:1 b5:1 | b5:1 g#5:.5 b5:.5 e6:1 d6:1 | c#6:1 b5:.5 a5:.5 e5:1 a5:1 | a5:3 r:1'],
    D: ['F#m | F#m | D | D | Bm | Bm | E7 | E7', 'c#5:1 f#5:1 a5:2 | a5:1.5 f#5:.5 c#5:2 | d5:1 f#5:1 a5:2 | a5:1.5 f#5:.5 d5:2 | f#5:1 b5:1 d6:2 | d6:1.5 b5:.5 f#5:2 | e5:1 g#5:1 b5:1 d6:1 | e6:2 b5:1 g#5:1'] },
    form: 'Aa Ab Bc Cd De Ab Bc Cf', parts: [...BAND({ lv: 'shaku', lc: 'shaku', lb: 'koto', vv: .3, vc: .32, bass: ['b . . b . . f .', 'b . . b . f . B'], kick: ['x.....x.x.....x.', 'x.....x.x...x.x.'], snr: '....g..g....x..g', hat: 'x.ggx.ggx.ggx.gg', mute: '. p . p . p . p' }), N('sham', ['. c . c . c . c', '. c . c . c c c'], 60, .14, { len: .5 }), N('koto', 'm', 12, .2, { on: 'bdf' }), D('taiko', ['x..x..x.x.......', 'x..x..x.x...o.o.'], .3), D('shime', 'x.xgx.xgx.xgx.xg', .14), D('hey', ['................', '............x...'], .15, { on: 'abd' }), D('tom', '....x.......x...', .1, { on: 'e' })] },

  // ---- the rival: two blades, one respect ----
  rival: { bpm: 160, beats: 4, key: 61, sec: {
    A: ['C#m | C#m | A | B | C#m | C#m | F#m | G#7', 'g#5:.5 e5:.5 c#5:.5 g#5:1 f#5:.5 e5:1 | e5:1.5 d#5:.5 c#5:2 | a5:.5 e5:.5 c#5:.5 a5:1 g#5:.5 e5:1 | f#5:1.5 d#5:.5 b4:2 | g#5:.5 e5:.5 c#5:.5 g#5:1 a5:.5 g#5:1 | c#6:1.5 g#5:.5 e5:2 | a5:1 f#5:.5 c#5:.5 f#5:1 a5:1 | g#5:1 f#5:.5 d#5:.5 c5:2'],
    B: ['A | B | G#m | C#m | A | B | G#7 | G#7', 'c#6:1 a5:.5 c#6:.5 e6:2 | d#6:1 b5:.5 f#5:.5 b5:2 | b5:1 g#5:.5 d#5:.5 g#5:2 | g#5:1 c#6:.5 g#5:.5 e5:2 | e5:1 a5:1 c#6:2 | f#5:1 b5:1 d#6:2 | d#6:1 c6:1 g#5:1 f#5:1 | g#5:4'],
    C: ['A | B | E | C#m | F#m | B | E | G#7 | A | B | G#m | C#m | F#m | G#7 | C#m | C#m', 'e5:1 a5:1 c#6:1.5 b5:.5 | b5:3 f#5:1 | g#5:1 b5:1 e6:1.5 d#6:.5 | c#6:3 g#5:1 | a5:1.5 c#6:.5 a5:1 f#5:1 | b5:1.5 a5:.5 f#5:1 d#5:1 | e5:1 g#5:1 b5:2 | c6:1 g#5:1 d#5:2 | e5:1 a5:1 c#6:1.5 b5:.5 | d#6:3 b5:1 | b5:1 g#5:1 d#5:1 g#5:1 | c#6:1.5 b5:.5 g#5:2 | a5:1 f#5:1 c#5:1 f#5:1 | g#5:1 c6:1 d#6:2 | e6:1.5 d#6:.5 c#6:2 | c#6:3 r:1'],
    D: ['F#m | C#m | D | A | F#m | C#m | D | G#7', 'a5:3 f#5:1 | g#5:3 e5:1 | f#5:2 d5:1 a4:1 | c#5:2 e5:2 | f#5:1 a5:1 c#6:2 | c#6:1 g#5:1 e5:2 | d6:1.5 a5:.5 f#5:2 | g#5:1 f#5:1 d#5:1 c5:1'] },
    form: 'Aa Ab Bc Cd De Ab Bc Cf', parts: [...BAND({ lv: 'lead', lc: 'vln', lb: 'vln', vv: .26, vc: .34, mute: ['p p . p p . p p', 'p p . p p . p .'], riff: ['p - . p - - p -', 'p - . p - p - -'], kick: ['x.xx..x.x.xx..x.', 'x.xx..x.x.x.xxx.'] }), N('vln', 'h', 0, .16, { on: 'b' }), N('celli', 'b b . b b . b b', 38, .2, { on: 'abc', len: .7 }), D('hyo', CRASH, .1)] },

  // ---- the dark mirror: the vow upside down ----
  boss: { bpm: 172, beats: 4, key: 62, back: 1, sec: {
    I: ['Gm | F | C | Eb | Gm | Dm | Bbm | A7', 'd5:1.5 g4:1.5 a4:1 | c5:1 bb4:.5 a4:2.5 | c5:1.5 e4:1.5 g4:1 | bb4:1 a4:.5 g4:2.5 | d5:1.5 g4:.5 bb4:1 d5:1 | f5:1.5 d5:.5 a4:2 | db5:1 bb4:1 f4:1 bb4:1 | a4:4'],
    A: ['Dm | Dm | Eb | Dm | Dm | Dm | Abm | A7', 'd5:.5 a4:.5 d5:.5 f5:1 e5:.5 d5:1 | a4:1.5 bb4:.5 a4:2 | eb5:.5 bb4:.5 eb5:.5 g5:1 f5:.5 eb5:1 | d5:3 a4:1 | d5:.5 a4:.5 d5:.5 a5:1 g5:.5 f5:1 | d6:1.5 a5:.5 f5:2 | ab5:1 eb5:.5 b4:.5 eb5:1 ab5:1 | a5:1.5 g5:.5 e5:1 c#5:1'],
    P: ['Bb | Gm | Eb | Eb | Em7b5 | Em7b5 | A7 | A7', 'bb5:1.5 f5:.5 d5:2 | bb5:1.5 g5:.5 d5:2 | g5:1 bb5:.5 g5:.5 eb5:2 | eb6:2 bb5:2 | bb5:1 g5:1 e5:1 g5:1 | d6:1.5 bb5:.5 g5:2 | c#6:1 a5:1 e5:1 g5:1 | a5:4'],
    C: ['Gm | F | C | Eb | D7 | Gm | Eb | A7 | Gm | F | C | Eb | Bbm | A7 | Dm | Dm', 'd6:1.5 g5:1.5 a5:1 | c6:1 bb5:.5 a5:2.5 | c6:1.5 e5:1.5 g5:1 | bb5:1 a5:.5 g5:2.5 | f#5:1.5 g5:.5 a5:1 c6:1 | bb5:1.5 a5:.5 g5:1 d5:1 | eb5:1 g5:1 bb5:1.5 g5:.5 | a5:1 g5:1 e5:2 | d6:1.5 g5:1.5 a5:1 | c6:1 bb5:.5 a5:2.5 | c6:1.5 e5:1.5 g5:1 | bb5:1 a5:.5 g5:2.5 | db6:1.5 bb5:.5 f5:1 bb5:1 | c#6:1.5 a5:.5 e5:1 g5:1 | f5:1 e5:.5 d5:.5 a5:2 | d5:4'],
    H: ['Bb | C | Am | Dm | Bb | C | F | A7', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 f5:1 | g5:1.5 f5:.5 e5:1 c5:1 | f5:1 a5:1 c6:1.5 a5:.5 | g5:1 e5:1 c#5:2'] },
    form: 'Ia Ab Pc Cd He Ab Pc Cf', parts: [...BAND({ lv: 'celli', lvo: -12, lc: 'choir', lb: 'piano', vv: .34, vc: .3, mute: ['p p p . p p p .', 'p p p . p p . p'], kick: ['x.xxx.x.x.xxx.x.', 'x.xxx.x.xxxxx.xx'], hat: 'x...x...x...x...', riff: ['p - - p - - p -', 'p - - p - - p p'] }), N('brass', 'm', -12, .2, { on: 'abcd' }), N('str', 'm', 0, .18, { on: 'cdf' }), N('chime', ['b - - -', '. . . .', '. . . .', '. . . .'], 57, .16), N('choir', 'c - - -', 50, .13), D('odai', ['x...', 'x..x'], .34), D('timp', ['x...', '....', 'x...', '..oo'], .3, { pitch: 1 })] },

  // ---- a win ----
  win: { gain: 1.25, bpm: 140, beats: 4, key: 65, back: 1, sec: {
    A: ['Bb | C | F | F', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:1.5 c6:1 | a5:1 f5:.5 a5:.5 c6:2 | f5:1 a5:1 c6:2'],
    B: ['F | C/E | Dm | Bb | F/A | Gm | C7 | F', 'a5:1 f5:.5 a5:.5 c6:1 a5:1 | g5:1 e5:.5 g5:.5 c6:2 | f5:1 d5:.5 f5:.5 a5:1 f5:1 | d5:1 f5:1 bb5:2 | c6:1 a5:.5 f5:.5 a5:2 | bb5:1 g5:.5 d5:.5 g5:2 | e5:1 g5:1 bb5:1 g5:1 | f5:3 r:1'],
    C: ['Bb | C | Am | Dm | Gm | C | F | F', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 d5:1 | e5:1 g5:1 c6:2 | a5:4 | r:4'] },
    form: 'Aa Bb Cc Bd Cc', parts: [
      N('brass', 'm', 0, .3, { on: 'ac' }), N('lead', 'm', 0, .26, { on: 'a' }), N('piano', 'm', 0, .32, { on: 'bd' }), N('koto', 'm', 0, .18, { on: 'd' }), N('vln', 'm', 0, .2, { on: 'c' }), N('brass', 'c . . c . . c .', 55, .12, { on: 'a', len: .6 }), N('piano', '. c . c . c . c', 57, .15, { on: 'bcd', len: .5 }), N('str', 'c - - -', 57, .1), N('choir', 'c - - -', 53, .14, { on: 'a' }), N('gtr', 'p - - . p - - .', 38, .2, { on: 'a' }), N('mute', ['p . . p . . p .'], 41, .14, { on: 'cd' }), N('bass', ['b . b . b . f B', 'b . b . f . b .'], 28, .42, { len: .8 }),
      D('kick', ['x...x...x...x...', 'x...x...x.x.x...'], .34), D('snr', '....x.......x...', .22, { on: 'abd', rest: 1 }), D('snr', FILLS, .22, { fill: 1 }), D('clap', '....x.......x...', .13, { on: 'cd' }), D('shak', 'x.o.x.o.x.o.x.o.', .07, { on: 'bcd' }), D('crash', ['x...', '....', 'x...', '....'], .16, { on: 'a' }), D('crash', CRASH, .1, { on: 'cd' }), D('timp', ['x...', '..oo', 'x...', 'xxxx'], .3, { on: 'a', pitch: 1 }) ] },

  // ---- a loss: the vow, small, and then again a little taller ----
  lose: { gain: 1.45, bpm: 72, beats: 4, key: 62, sec: {
    A: ['Dm | C | Bb | Am | Gm | Dm/F | Em7b5 | A7', 'd4:1.5 a4:1.5 g4:1 | e4:1 f4:.5 g4:2.5 | d4:1.5 bb4:1.5 a4:1 | c5:1 b4:.5 a4:2.5 | g4:1.5 a4:.5 bb4:1 g4:1 | a4:2 f4:1 d4:1 | e4:1 g4:1 bb4:1 g4:1 | a4:3 r:1'],
    B: ['Bb | F/A | Gm | C | Bb | F/A | Gm | A7', 'd5:1.5 f5:.5 d5:1 bb4:1 | c5:2 a4:2 | bb4:1.5 d5:.5 bb4:1 g4:1 | c5:3 e5:1 | d5:1.5 a5:1.5 g5:1 | f5:1 g5:.5 a5:2.5 | bb5:1 a5:.5 g5:.5 d5:2 | c#5:2 e5:1 a4:1'] },
    form: 'Aa Bb Ac Bd', parts: [ N('piano', 'm', 0, .44), N('piano', '0 . 2 . 1 . 3 .', 50, .18), N('celli', 'b - - -', 36, .16, { on: 'bcd' }), N('str', 'c - - -', 53, .1, { on: 'bcd' }), N('vln', 'm', 0, .17, { on: 'd' }), N('shaku', 'h', 0, .12, { on: 'c' }), N('piano', 'b - - -', 33, .26), D('odai', ['g...', '....'], .22, { on: 'bd' }), D('timp', ['....', '....', '....', '..go'], .2, { on: 'd', pitch: 1 }) ] },

  // ---- champion: the vow kept ----
  champion: { bpm: 138, beats: 4, key: 65, back: 1, sec: {
    A: ['F | C/E | Dm | Bb | F | C | Bb | C', 'c5:1 f5:2 g5:1 | g5:2 e5:1 c5:1 | d5:1 f5:2 a5:1 | bb5:2 f5:2 | c6:1.5 a5:.5 f5:1 a5:1 | g5:1.5 c6:.5 g5:2 | f5:1 bb5:1 d6:2 | c6:2 g5:1 e5:1'],
    C: ['Bb | C | Am | Dm | Bb | C | F | A7 | Bb | C | Am | Dm | Gm | C7 | F | F', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 f5:1 | g5:1.5 f5:.5 e5:1 c5:1 | f5:1 a5:1 c6:1.5 a5:.5 | g5:1 e5:1 c#5:2 | d5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 bb5:1 | c6:1.5 bb5:.5 g5:1 e5:1 | f5:1 a5:1 c6:2 | f5:3 r:1'],
    E: ['Bb | C | Am | Dm | Gm | C | F | F', 'd5:1.5 a5:1.5 g5:1 | e5:1 f5:.5 g5:2.5 | e5:1.5 c6:1.5 a5:1 | f5:1 g5:.5 a5:2.5 | bb5:1.5 a5:.5 g5:1 d5:1 | e5:1 g5:1 c6:2 | a5:4 | r:4'] },
    form: 'Aa Ab Cd Ec Ab Cd Cd+2 Ec', parts: [
      N('brass', 'm', 0, .3, { on: 'ab' }), N('lead', 'm', 0, .3, { on: 'bd' }), N('lead', 'h', 0, .16, { on: 'd' }), N('vln', 'm', 0, .24, { on: 'd' }), N('piano', 'm', 0, .38, { on: 'c' }), N('box', 'm', 12, .12, { on: 'c' }), N('choir', 'm', 0, .18, { on: 'd' }), N('str', '0 1 2 3 2 1 2 1 0 1 2 3 4 3 2 1', 65, .1, { on: 'bd', len: .85 }), N('str', 'c - - -', 57, .1), N('choir', 'c - - -', 53, .15, { on: 'abd' }), N('piano', '0 1 2 3 2 1 2 1', 53, .17, { on: 'c' }), N('piano', 'c . c . c . c .', 57, .13, { on: 'bd', len: .6 }),
      N('gtr', ['p - - . p - - -', 'p - - . p - p -'], 38, .25, { on: 'bd' }), N('bass', ['b b b b b b f b', 'b b b b b f b B'], 28, .46, { on: 'abd', len: .86 }), N('bass', 'b - - - - - - .', 28, .34, { on: 'c' }), N('brass', ['. . . c . . c .', '. . . c . . c c'], 55, .11, { on: 'd', len: .7 }),
      D('kick', ['x..x..x...x..x..', 'x..x..x.x.x...x.'], .4, { on: 'bd' }), D('snr', '....x.......x...', .28, { on: 'bd', rest: 1 }), D('snr', FILLS, .26, { on: 'abd', fill: 1 }), D('ride', 'x.x.x.x.', .1, { on: 'bd' }), D('crash', ['x...', '....', '....', '....'], .16, { on: 'abd' }), D('timp', ['x...', '..x.', 'x...', '..oo'], .32, { on: 'ab', pitch: 1 }), D('taiko', ['x..x..x.', 'x..x..xx'], .22, { on: 'ad' }), D('chime', '.', 0), D('clap', '....x.......x...', .13, { on: 'd' }), D('hey', ['................', '................', '................', '........x...x...'], .16, { on: 'b' }) ] },
};
SCORE.champion.parts = SCORE.champion.parts.filter(p => p.d !== 'chime');
// the same song in another place: other voices, another key, another pace
const PLACE = { gym: 'gym', rain: 'storm', glass: 'heights', crowd: 'stadium', fog: 'shrine', neon: ['storm', { vln: 'syn', shaku: 'syn' }, -3, 1.03], ruin: ['shrine', { sham: 'koto', shaku: 'choir' }, -2, .95], lantern: 'festival', snow: ['heights', { piano: 'box', vln: 'shaku' }, -3, .94], train: ['storm', { vln: 'brass', syn: 'sham' }, 1, 1.02] };

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, pc = s => (PC[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10], '7sus4': [0, 5, 7, 10], maj7: [0, 4, 7, 11] };
const chord = s => { const [a, b] = s.split('/'), m = /^([A-G][b#]?)(.*)$/.exec(a), r = pc(m[1]), tones = QUAL[m[2]].map(q => (q + r) % 12); return { name: s, tones, root: r, bass: b ? pc(b) : r, pow: tones.includes((r + 7) % 12) ? r : tones[1] }; };
const tune = s => { let last = 1; return s.split('|').map(bar => { let t = 0; return bar.trim().split(/\s+/).map(w => { const [n, l] = w.split(':'); if (l) last = +l; const o = { t, d: last, m: n === 'r' ? null : pc(n) + 12 * (+n.slice(-1) + 1) }; t += last; return o; }); }); };
const above = (p, lo) => lo + ((p - lo) % 12 + 12) % 12;
// open a theme once: read its text into bars. 'storm@neon' is a song in another place
const themes = {};
function song(name) {
  if (themes[name]) return themes[name]; let [base, place] = name.split('@'), T = SCORE[base], P = place && PLACE[place]; if (!T) return null; T = { ...T }; if (P && P[1] && typeof P !== 'string') { T.parts = T.parts.map(p => p.i && P[1][p.i] ? { ...p, i: P[1][p.i] } : p); T.up = P[2] || 0; T.bpm = Math.round(T.bpm * (P[3] || 1)); } else T.parts = T.parts.map(p => ({ ...p }));
  const S = {}; for (const k in T.sec) S[k] = { ch: T.sec[k][0].split('|').map(s => chord(s.trim())), mel: tune(T.sec[k][1]) };
  T.bars = []; T.form.split(' ').forEach((w, i) => { if (i === (T.back || 0)) T.loop = T.bars.length; const up = +(w.split('+')[1] || 0); S[w[0]].ch.forEach((c, k) => T.bars.push({ c, mel: S[w[0]].mel[k], k, scene: w[1], up, n: S[w[0]].ch.length })); });
  for (const p of T.parts) { const l = Array.isArray(p.w) ? p.w : [p.w]; if (p.i ? p.w !== 'm' && p.w !== 'h' : 1) p.steps = l.map(x => p.i ? x.split(' ') : [...x]); } return themes[name] = T;
}
// one bar of music at a danger from 0 to 1: a list of notes in beats
function play(T, n, danger, lite, out = []) {
  const b = T.bars[n], c = b.c, set = c.tones, end = b.k === b.n - 1;
  for (const p of T.parts) {
    if (p.on && !p.on.includes(b.scene) || p.fill && !end || p.rest && end || lite && p.v < .135 && !p.d && T.parts.length > 16) continue; let lv = p.at ? clamp((danger - p.at) / .12 + .35, 0, 1) : 1; if (p.at && danger < p.at) lv = 0; if (p.to) lv *= clamp((p.to + .14 - danger) / .14, 0, 1); if (lv < .08) continue; const v = p.v * lv;
    if (p.w === 'm' || p.w === 'h') { for (const q of b.mel) if (q.m !== null) { let m = q.m; if (p.w === 'h') { m -= 3; while (!set.includes(m % 12)) m--; } out.push({ t: q.t, d: q.d * .96, i: p.i, m: m + p.lo, v: v * (q.t ? .92 : 1), lead: p.w === 'm' }); } continue; }
    const st = p.fill ? p.steps[(n >> 3) % p.steps.length] : p.steps[b.k % p.steps.length], len = T.beats / st.length;
    if (p.d) { st.forEach((s, k) => { if (s !== '.') out.push({ t: k * len, d: 0, dr: p.d, m: p.pitch ? above(c.root, 38) : 0, v: v * (s === 'x' ? 1 : s === 'o' ? .62 : .34) }); }); continue; }
    st.forEach((s, k) => { if (s === '.' || s === '-') return; let hold = 1; while (st[k + hold] === '-') hold++; const o = { t: k * len, d: (hold - 1 + (hold > 1 ? .97 : p.len || .92)) * len, i: p.i, v: v * (k ? .88 : 1) };
      if (s === 'b' || s === 'B') out.push({ ...o, m: above(c.bass, p.lo) + (s === 'B' ? 12 : 0) }); else if (s === 'p') out.push({ ...o, m: above(c.pow, p.lo), pow: 1 }); else if (s === 'f') out.push({ ...o, m: above(c.bass === c.root ? set[2] : c.root, p.lo) }); else if (s === 'c') for (const q of set) out.push({ ...o, m: above(q, p.lo), v: o.v * (set.length > 3 ? .64 : .74) }); else { const l = set.map(q => above(q, p.lo)).sort((x, y) => x - y), d = +s; out.push({ ...o, m: l[d % l.length] + 12 * Math.floor(d / l.length) }); } });
  }
  return out;
}

/* ================= 3. the engine ================= */
// families of effects against each other: common ones stay under rare ones
const CLASS = [[/^s_/, .25], [/^h_big/, .82], [/^h_/, .5], [/^(burn|thorn)/, .4], [/^(guarded|dodge)/, .5], [/^c_/, .72], [/^x_/, .85], [/^b_/, .72], [/^(counter|ko)/, 1.3], [/^combo/, .95], [/^(form|brace|impact)/, 1.05], [/^(gasp|ooh|aww|cheer|roar|clap|chant)/, .5]], share = n => { for (const [re, v] of CLASS) if (re.test(n)) return v; return .85; };
// how each instrument sits in the room: level, left-right, how much hall
const SEAT = { gtr: [1.35, 0, .1], mute: [1.5, -.22, .06], lead: [1, .14, .34], bass: [1.2, 0, .02], piano: [1.35, -.18, .26], koto: [1.5, .24, .34], sham: [1.35, -.26, .2], pizz: [1.2, -.14, .3], box: [1.7, -.24, .45], chime: [1.7, .3, .6], shaku: [1.15, .12, .45], vln: [1.05, -.1, .36], str: [.72, 0, .42], celli: [.8, .14, .2], choir: [.62, 0, .55], brass: [.8, .16, .3], syn: [.72, .1, .24], drum: [1.45, 0, .1], drumL: [1.4, -.28, .2], drumR: [1.4, .3, .2], stands: [1.5, 0, .4] };
const DRSEAT = { timp: 'drumR', taiko: 'drumL', odai: 'drum', shime: 'drumR', hyo: 'drumL', hat: 'drumR', ohat: 'drumR', ride: 'drumR', crash: 'drumL', swell: 'drumL', tom: 'drumL', ltom: 'drumR', shak: 'drumL', hey: 'stands', oh: 'stands', stomp: 'stands' };
const HITS = { hat: 1.6, ohat: 1.5, ride: 1.6, shak: 1.9, crash: 1.2, timp: 1.3, snr: 1.55, rim: 1.5, hyo: 1.6, shime: 1.4 };
const MUSIC = 1.3, EFFECT = .8, VOICES = 26, LOOK = .28, hz = m => 440 * Math.pow(2, (m - 69) / 12);

function engine(ac, bank, info) {
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, now = () => ac.currentTime, curve = f => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) c[i] = f(i / 1024 - 1); return c; };
  // out: glue, limiter, then a ceiling that cannot be passed
  const ceil = ac.createWaveShaper(); ceil.curve = curve(x => { const v = x * 2, a = Math.abs(v); return Math.sign(v) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); }); ceil.connect(ac.destination); const all = G(.5, ceil);
  const comp = (t, r, a, rel, k, to) => { const c = ac.createDynamicsCompressor(); c.threshold.value = t; c.ratio.value = r; c.attack.value = a; c.release.value = rel; c.knee.value = k; c.connect(to); return c; };
  const lim = comp(-5, 20, .001, .09, 2, all), trim = G(.86, lim), master = comp(-14, 2.2, .012, .24, 10, trim);
  const hall = ac.createConvolver(); hall.normalize = false; const wet = G(.42, master); hall.connect(wet);
  // music: instruments, warmth, tone, dip, volume. The hall send follows the same dips
  const mVol = G(1, master), mDip = G(1, mVol), mTone = ac.createBiquadFilter(); mTone.type = 'lowpass'; mTone.frequency.value = 17000; mTone.Q.value = .4; mTone.connect(mDip); const air = ac.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 5200; air.gain.value = 3; air.connect(mTone); const mud = ac.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 185; mud.Q.value = .9; mud.gain.value = -3; mud.connect(air); const warm = ac.createWaveShaper(); warm.curve = curve(x => Math.tanh(x * 1.35) / 1.3); warm.connect(mud); const mIn = G(.5 * MUSIC, warm), sVol = G(1, hall), sDip = G(1, sVol), mSend = G(MUSIC * .7, sDip);
  const seat = {}; for (const k in SEAT) { const [v, pan, send] = SEAT[k], p = ac.createStereoPanner(); p.pan.value = pan; const g = G(v, p); p.connect(mIn); const s = G(send); p.connect(s); s.connect(mSend); seat[k] = g; }
  // effects: near, far (more hall), stands (own volume), top (the big moments, never ducked), ui (dry, keeps playing in the pause menu)
  const eVol = G(1, master), eSend = G(1, hall), game = G(1, eVol), gameS = G(1, eSend), duck = G(1, game), duckS = G(1, gameS), near = G(EFFECT, duck), far = G(EFFECT, duck), ui = G(EFFECT, eVol), top = G(EFFECT, game), cVol = G(1), crowd = G(EFFECT, cVol); cVol.connect(game); near.connect(G(.14, duckS)); far.connect(G(.5, duckS)); top.connect(G(.22, gameS)); cVol.connect(G(.3, gameS)); const BUS = { near, far, ui, top, crowd };

  const M = { T: null, name: '', bar: 0, at: 0, spb: .5, danger: 0, want: 0, q: [], next: null, notes: [], root: 2, lite: false }, voices = [], last = {}, seen = {};
  let rnd = 7, standsV = 1; const R = () => { rnd = Math.imul(rnd ^ rnd >>> 15, 1 | rnd) + 0x6D2B79F5 | 0; return (rnd >>> 0) / 4294967296; };
  function sample(i, m) { const [lo, hi, st] = info.tones[i], n = clamp(Math.round((m - lo) / st), 0, Math.floor((hi - lo) / st)); for (const k of [n, n - 1, n + 1]) { const b = bank(i + ':' + (lo + k * st)); if (b) return [b, Math.pow(2, (m - lo - k * st) / 12)]; } return null; }
  // start one note at time t. Two nodes, freed when it ends
  function note(e, t) {
    let b, rate = 1, out; if (e.dr === 'timp') { const s = sample('timp', e.m); if (!s) return; [b, rate] = s; out = seat.drumR; } else if (e.dr) { const n = info.drums[e.dr]; let v = Math.floor(R() * n); if (n > 1 && v === last['~' + e.dr]) v = (v + 1) % n; last['~' + e.dr] = v; b = bank('~' + e.dr + ':' + v); rate = .98 + R() * .04; out = seat[DRSEAT[e.dr] || 'drum']; } else { const s = sample(e.i, e.m); if (!s) return; [b, rate] = s; out = seat[e.i]; }
    if (!b) return; const n = ac.createBufferSource(), g = ac.createGain(), v = Math.min(1.2, e.v * (HITS[e.dr] || 1) * (M.T && M.T.gain || 1) * (out === seat.stands ? standsV : 1) * (.92 + R() * .16)); n.buffer = b.buf; n.playbackRate.value = rate; n.connect(g); g.connect(out); let end;
    if (b.loop) { n.loop = true; n.loopStart = b.loop[0]; n.loopEnd = b.loop[1]; const r = /choir|str/.test(e.i) ? .11 : /gtr|lead|vln|shaku/.test(e.i) ? .05 : .035; end = t + Math.max(.05, e.s); if (e.lead && e.s > .8) { g.gain.setValueAtTime(v * .86, t); g.gain.linearRampToValueAtTime(v * 1.08, t + e.s * .55); g.gain.linearRampToValueAtTime(v * .9, end); } else { g.gain.setValueAtTime(v, t); if (e.i === 'gtr' && e.s > .5) g.gain.linearRampToValueAtTime(v * .62, end); else g.gain.setValueAtTime(v, end); } g.gain.setTargetAtTime(0, end, r); end += r * 7; }
    else { g.gain.setValueAtTime(v, t); end = t + b.buf.duration / rate; if (e.i && e.s && /piano|bass|mute|sham|koto/.test(e.i)) { const r = e.i === 'piano' || e.i === 'koto' ? .16 : .04, c = t + Math.max(.07, e.s * (e.i === 'koto' ? 2 : 1)); if (c + r * 6 < end) { g.gain.setValueAtTime(v, c); g.gain.setTargetAtTime(0, c, r); end = c + r * 7; } } }
    n.start(t); n.stop(end); const o = { g, n, end }; M.notes.push(o); n.onended = () => { g.disconnect(); const k = M.notes.indexOf(o); if (k >= 0) M.notes.splice(k, 1); };
  }
  const enter = (name, t) => { M.T = name && name !== 'off' ? song(name) : null; M.name = name; M.bar = 0; M.at = t; M.next = null; M.danger = M.want; if (M.T) M.spb = 60 / M.T.bpm; };
  // change of theme. soft: at the next bar. hard: at the next beat, letting go of what rings
  function theme(name, hard) {
    if (name === (M.next ? M.next.name : M.name)) return; const t = now(); if (!M.T) return enter(name, t + .08);
    if (!hard) { M.next = { name }; return; } const start = M.at0 ?? t, beat = M.spb; let cut = start + Math.ceil((t + .04 - start) / beat) * beat; if (!(cut > t) || cut > t + 1.2) cut = t + .08;
    M.q = M.q.filter(e => e.at < cut); for (const o of M.notes) if (o.end > cut) { const p = o.g.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(cut); else p.cancelScheduledValues(cut); p.setTargetAtTime(0, cut, .09); try { o.n.stop(cut + .7); } catch { /* already over */ } } enter(name, cut); }
  // write bars into the queue and start what is due before `until`
  function pump(until) {
    const t = now(); for (let guard = 0; M.T && M.at < until && guard < 400; guard++) {
      if (M.at < t - .3) M.at = t + .05; // the page slept: pick up from here, do not rush
      if (M.next) { enter(M.next.name, M.at); if (!M.T) break; }
      const up = M.want - M.danger; M.danger += clamp(up, -.12, .34); const T = M.T, b = T.bars[M.bar], shift = b.up + (T.up || 0); M.spb = 60 / T.bpm / (1 + .025 * clamp((M.danger - .7) / .3, 0, 1) * (T.parts.some(p => p.at) ? 1 : 0)); const ev = play(T, M.bar, M.danger, M.lite); M.at0 = M.at;
      for (const e of ev) M.q.push({ ...e, m: e.dr && e.dr !== 'timp' ? 0 : e.m + shift, s: e.d * M.spb, at: M.at + e.t * M.spb + (e.t ? (R() - .5) * .007 : 0) });
      if (up > .16 && M.bar) M.q.push({ dr: 'crash', at: M.at, v: .18, m: 0, s: 0 }); // the band answers a sudden turn
      M.root = (b.c.root + shift + 24) % 12; if (T.parts.some(p => p.at) && b.k === b.n - 2 && M.danger > .3) M.q.push({ dr: 'swell', at: M.at + 2 * T.beats * M.spb - 2.1, v: .08 + .1 * M.danger, m: 0, s: 0 });
      M.at += T.beats * M.spb; M.bar++; if (M.bar >= T.bars.length) M.bar = T.loop || 0; M.q.sort((a, c) => a.at - c.at);
    }
    while (M.q.length && M.q[0].at < until) { const e = M.q.shift(); if (e.at > t - .06) note(e, Math.max(t, e.at)); }
  }
  // make room: a deep dip is never cut short by a shallow one
  const dips = {}; const push = (key, ps, to, hold, back) => { const t = now(), d = dips[key]; if (d && t < d.t && d.to < to) return; dips[key] = { t: t + hold, to }; for (const p of ps) { p.cancelScheduledValues(t); p.setTargetAtTime(to, t, .02); p.setTargetAtTime(1, t + hold, back); } };
  const dip = (to, hold, back) => push('m', [mDip.gain, sDip.gain], to, hold, back), clear = (to, hold, back) => push('e', [duck.gain, duckS.gain], to, hold, back);
  /* one effect. v level, x place -1..1, p pitch, pri 0..3, bus, at delay, lp lowpass, gap least seconds between two */
  function sfx(name, { v = 1, x, p = 1, pri = 1, bus = 'near', at = 0, gap = .04, tuned, lp } = {}) {
    const f = info.fx[name], t0 = now(), t = t0 + at; if (!f || v < .02) return null; const s = seen[name] || (seen[name] = { t: -9, n: 0 }); if (Math.abs(t - s.t) < gap) return null; s.n = Math.max(0, s.n - (t - s.t) * 4); const thick = 1 / (1 + .3 * s.n); s.n++; s.t = t;
    for (let i = voices.length; i--;) if (voices[i].end < t0) voices.splice(i, 1);
    if (voices.length >= VOICES) { let w = null; for (const o of voices) if (o.pri <= pri && (!w || o.pri < w.pri || o.pri === w.pri && o.end < w.end)) w = o; if (!w) return null; stop(w, .015); voices.splice(voices.indexOf(w), 1); }
    let k = Math.floor(R() * f[0]); if (f[0] > 1 && k === last[name]) k = (k + 1 + Math.floor(R() * (f[0] - 1))) % f[0]; last[name] = k; const b = bank('!' + name + ':' + k); if (!b) return null;
    // sounds with a clear note are painted in D and follow the harmony of the music
    if (tuned && M.T) { let d = (M.root - 2 + 12) % 12; if (d > 6) d -= 12; p *= Math.pow(2, d / 12); } else if (bus !== 'ui' && !tuned) p *= .955 + R() * .09;
    const n = ac.createBufferSource(), g = ac.createGain(), pan = ac.createStereoPanner(); n.buffer = b.buf; n.playbackRate.value = p; g.gain.value = Math.min(1.9, f[1] / .3 * (f[2] ??= share(name)) * v * thick * (.92 + R() * .16)); pan.pan.value = x === undefined ? 0 : clamp(x * .8, -.8, .8); let h = n; if (lp) { h = ac.createBiquadFilter(); h.type = 'lowpass'; h.frequency.value = lp; n.connect(h); } h.connect(g); g.connect(pan); pan.connect(BUS[bus] || near); n.start(t);
    const o = { n, g, pan, pri, bus, name, end: t + b.buf.duration / p }; voices.push(o); n.onended = () => pan.disconnect(); return o;
  }
  const stop = (o, r) => { const t = now(); o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, r); try { o.n.stop(t + r * 6); } catch { /* already over */ } };
  const ramp = (ps, v, k = .06) => ps.forEach(p => { p.cancelScheduledValues(now()); p.setTargetAtTime(v, now(), k); });
  /* the wind-up: a live tone that climbs with k (0 to 1), so it is always exactly as long as the real one */
  const winds = new Map(), climb = k => Math.pow(2, 1.585 * Math.pow(k, 1.25)); // it ends an octave and a fifth above where it began
  function wind(n, k, el = 'iron', x = 0, soft) {
    const t = now(); let w = winds.get(n); if (!w) {
      let root = hz(57 + (M.T ? (M.root - 9 + 12) % 12 : 5)); if (root > 330) root /= 2; const lp = ac.createBiquadFilter(), g = G(0), trem = G(.7), pan = ac.createStereoPanner(), dep = G(.3), lfo = ac.createOscillator(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.value = 900; pan.pan.value = clamp(x * .7, -.7, .7); lfo.frequency.value = 5; lfo.connect(dep); dep.connect(trem.gain);
      const os = [['sawtooth', 1, .3, -5], ['sawtooth', 1, .3, 6], [el === 'bolt' || el === 'iron' ? 'square' : 'triangle', 2, .4, 0]].map(([ty, m, a, c]) => { const o = ac.createOscillator(); o.type = ty; o.frequency.value = root * m; o.detune.value = c; o.connect(G(a, lp)); o.start(t); return [o, m]; }); lp.connect(trem); trem.connect(g); g.connect(pan); pan.connect(top); lfo.start(t); w = { root, os, lp, g, lfo, dep, pan, warned: 0 }; winds.set(n, w); }
    k = clamp(k, 0, 1); const f = w.root * climb(k), S = (p, v) => p.setTargetAtTime(v, t, .03); for (const [o, m] of w.os) S(o.frequency, f * m); S(w.lp.frequency, 900 + 3600 * k * k); S(w.lfo.frequency, 5 + 15 * k * k); S(w.g.gain, (soft ? .4 : 1) * (.14 + .42 * Math.pow(k, 1.3))); return w;
  }
  function unwind(n, broken) { const w = winds.get(n), t = now(); if (!w) return; winds.delete(n); if (broken) for (const [o] of w.os) o.frequency.setTargetAtTime(50, t, .05); w.g.gain.cancelScheduledValues(t); w.g.gain.setTargetAtTime(0, t, broken ? .05 : .025); for (const [o] of w.os) o.stop(t + .4); w.lfo.stop(t + .4); w.os[0][0].onended = () => w.pan.disconnect(); }
  /* the air of a place: up to two loops at once, slow cross-fades */
  const beds = {}; function bed(name, v) { let o = beds[name]; if (!o) { if (v < .01) return; const b = bank('@' + name); if (!b) return; const n = ac.createBufferSource(), g = G(0, name === 'crowd' ? crowd : far); n.buffer = b.buf; n.loop = true; n.loopStart = b.loop[0]; n.loopEnd = b.loop[1]; n.connect(g); n.start(now()); o = beds[name] = { n, g, v: 0 }; } if (Math.abs(o.v - v) > .015 || v === 0 && o.v) { o.v = v; ramp([o.g.gain], v, .5); } if (v < .01) { try { o.n.stop(now() + 4); } catch { /* already over */ } delete beds[name]; } }
  return { M, voices, winds, theme, pump, sfx, dip, clear, stop, wind, unwind, bed, beds, seat, ready: () => { const h = bank('hall'); if (h && !hall.buffer) hall.buffer = h.buf; }, setAll: v => ramp([all.gain], v * v * .5), setMusic: v => ramp([mVol.gain, sVol.gain], v * v), setFx: v => ramp([eVol.gain, eSend.gain], v * v), setCrowd: v => { standsV = v * v * 1.2; ramp([cVol.gain], v * v); }, muffle: (hz, k) => ramp([mTone.frequency], hz, k || .2), hush: on => ramp([game.gain, gameS.gain], on ? 0 : 1, .05), out: ceil };
}

/* ================= 4. the public face ================= */
let ac = null, E = null, asked = 'off', auto = '', paused = false, vol = { master: 1, music: .8, sfx: .9, crowd: .9 }, bufs = {}, total = 0, done = 0, info = null, failed = false;
const store = (key, o, rate) => { if (bufs[key]) return; const b = ac.createBuffer(o.ch.length, o.ch[0].length, o.rate || rate); o.ch.forEach((c, i) => b.copyToChannel ? b.copyToChannel(c, i) : b.getChannelData(i).set(c)); bufs[key] = { buf: b, loop: o.loop }; done++; if (key === 'hall') E.ready(); };
// two painters side by side when the machine has room, one otherwise. Blocked workers: small slices on the page
function paint(K) {
  const rate = ac.sampleRate, team = []; total = K.jobs.length; let i = 0, dead = false;
  const slices = () => { if (dead) return; dead = true; for (const w of team) w.terminate(); const go = () => { const t = performance.now(); while (i < total && performance.now() - t < 7) { const [k, fn] = K.jobs[i++]; if (!bufs[k]) store(k, fn(), rate); } if (i < total) setTimeout(go, 14); }; go(); };
  try {
    const n = (navigator.hardwareConcurrency || 2) >= 4 ? 2 : 1, url = URL.createObjectURL(new Blob(['const kit=' + kit.toString() + ';onmessage=e=>{const [w,n]=e.data,K=kit(' + rate + ');for(let i=w;i<K.jobs.length;i+=n){const [k,fn]=K.jobs[i],o=fn();postMessage([k,o],o.ch.map(c=>c.buffer))}close()}'], { type: 'text/javascript' })), watch = setTimeout(() => { if (!done) slices(); }, 4000);
    for (let w = 0; w < n; w++) { const p = new Worker(url); team.push(p); p.onmessage = m => { if (!dead) store(m.data[0], m.data[1], rate); if (done >= total) { clearTimeout(watch); URL.revokeObjectURL(url); } }; p.onerror = e => { if (e.preventDefault) e.preventDefault(); slices(); }; p.postMessage([w, n]); }
  } catch { slices(); }
}
// a theme starts once the instruments of its first page are painted; the rest join when they are ready
const canPlay = n => { if (n === 'off' || done >= total) return true; const T = song(n); return T.parts.filter(p => !p.at && (!p.on || p.on.includes(T.bars[0].scene))).every(p => p.d ? p.d === 'timp' ? bufs['timp:36'] : bufs['~' + p.d + ':0'] : bufs[p.i + ':' + (info.tones[p.i][0] + info.tones[p.i][2] * Math.floor((info.tones[p.i][1] - info.tones[p.i][0]) / info.tones[p.i][2]))]); };
const awake = () => E && ac.state === 'running', say = (n, o) => awake() && (!paused || o && o.bus === 'ui') ? E.sfx(n, o) : null;

/* ---- where we are ---- */
const SCENE = { title: 'title', camp: 'camp', draft: 'draft', captain: 'draft', path: 'draft', versus: 'versus', boss: 'boss', rival: 'rival', win: 'win', lose: 'lose', champion: 'champion', off: 'off', none: 'off' };
const HARD = /^(gym|storm|shrine|stadium|heights|festival|rival|boss|win|lose|champion|off)/;
// each arena: air, its level, how full the stands are
const AIR = { gym: [null, 0, .8], rain: ['rain', .55, .5], glass: ['wind', .5, .5], crowd: [null, 0, 1.15], fog: ['wind', .28, .4], neon: [null, 0, .85], ruin: ['wind', .4, .5], train: ['wind', .85, .35], snow: ['wind', .6, .4], lantern: ['night', .2, 1] };
const songOf = id => { const p = PLACE[id]; if (p) return typeof p === 'string' ? p : p[0] + '@' + id; const all = Object.keys(PLACE); let h = 0; for (const c of String(id)) h += c.charCodeAt(0); return songOf(all[h % all.length]); };
let S = { name: 'off', arena: 'gym', given: null }, F = null, full = {}, heat = 0, crowdAt = -9, chantAt = 0, heartAt = 0, lag = {}, overAt = 0, roarAt = 0;
const audience = (n, v = 1, at = 0, force) => { const t = ac.currentTime, a = AIR[S.arena] || AIR.gym; if (n === 'roar' && t < roarAt) n = 'cheer'; if (n === 'roar') roarAt = t + 6; if (!force && t - crowdAt < 2.4) return; crowdAt = t + at; say(n, { v: v * clamp(a[2], .4, 1.1), bus: 'crowd', at, pri: 2, gap: .9 }); };
const place = u => !u ? 0 : (u.slot === undefined ? 0 : u.slot % 3 - 1) * .7, unit = (f, n) => f && f.units && f.units[n] || null, elOf = u => u && u.f && u.f.el || 'iron';
const KIT = { none: ['s_fist', 'h_fist'], gauntlets: ['s_fist', 'h_fist'], claws: ['s_blade', 'h_claw'], sword: ['s_blade', 'h_blade'], katana: ['s_blade', 'h_blade'], twin: ['s_blade', 'h_blade'], rapier: ['s_blade', 'h_blade'], greatsword: ['s_heavy', 'h_cleave'], scythe: ['s_heavy', 'h_cleave'], axe: ['s_heavy', 'h_cleave'], hammer: ['s_heavy', 'h_heavy'], anchor: ['s_heavy', 'h_heavy'], shield: ['s_heavy', 'h_heavy'], wrench: ['s_pole', 'h_heavy'], pan: ['s_pole', 'h_heavy'], spear: ['s_pole', 'h_blade'], staff: ['s_pole', 'h_pole'], umbrella: ['s_pole', 'h_pole'], drumsticks: ['s_pole', 'h_pole'], bow: ['s_far', 'h_arrow'], fan: ['s_blade', 'h_claw'], cards: ['s_far', 'h_arrow'], chain: ['s_heavy', 'h_chain'], book: ['s_magic', 'h_magic'], clock: ['s_magic', 'h_magic'], bombs: ['s_far', 'h_blast'] };
const kitOf = u => { const w = u && u.f && u.f.look && u.f.look.weapon; return KIT[w] || (u && u.f && u.f.reach === 'far' ? ['s_magic', 'h_magic'] : KIT.none); };
const BUFF = { Shield: ['b_shield'], Energy: ['b_energy'], Drained: ['b_down', 1.12], 'Dodge up': ['b_fast'], Faster: ['b_fast', .89], Slower: ['b_down', .84], Stronger: ['b_up'], Weaker: ['b_down'], Burning: ['c_fire', 1, .6], Taunt: ['b_up', .75], Heal: ['b_heal'] };
// a special needs a breath before it lands. If the stage already waited, nothing is added
const wait = a => Math.max(0, (lag[a] || 0) - ac.currentTime), ink = n => { heat = Math.min(1, heat + n); };
const on = {
  swing: (f, [a]) => { const u = unit(f, a); say(kitOf(u)[0], { x: place(u), v: u && u.side ? .85 : 1, gap: .05, pri: 0 }); },
  hit: (f, [a, b, n, kind, soaked]) => {
    const u = unit(f, a), q = unit(f, b), x = place(q), w = q ? n / q.max : .1, mine = q && !q.side; if (kind === 'burn' || kind === 'floor') return say('burn', { x, v: .8, gap: .3, pri: 0 }); if (kind === 'thorn') return say('thorn', { x, gap: .1, pri: 0 });
    if (kind === 'big' || kind === 'combo') { const at = wait(a); say('h_big', { x, v: clamp(.6 + w, .6, 1.1), at, gap: .07, pri: 2 }); if (kind === 'big') say('x_' + elOf(u), { x, v: clamp(.7 + w, .7, 1.1), at, gap: .22, pri: 2 }); if (u) say(kitOf(u)[1], { x, v: .8, at, gap: .07 }); if (at < .02 || w > .25) E.dip(.55, at + .16, .25); ink(w * .4); if (w > .35) audience(mine ? 'gasp' : 'ooh', .9, at + .1); return; }
    const at = 0; if (soaked > n * .5) say('guarded', { x, at, v: .9, gap: .06 }); else say(kitOf(u)[1], { x, at, v: clamp(.5 + w * 4, .5, 1.15) * (mine ? .9 : 1), p: clamp(1.08 - w * 1.2, .85, 1.08), gap: .045, pri: w > .08 ? 1 : 0 }); },
  link: (f, [n, c]) => say('link', { x: place(unit(f, n)), p: Math.pow(2, [0, 0, 2, 4, 7, 9, 12, 14][clamp(c, 0, 7)] / 12), tuned: 1, pri: 2, v: 1 }),
  move: (f, [n, name, chain, power, target, key]) => { const u = unit(f, n), x = place(u), el = elOf(u), mine = u && !u.side; E.unwind(n); lag[n] = ac.currentTime + .28; say(mine ? 'cutin' : 'cast', { x: x * .5, v: mine ? .75 : .95, pri: 2, gap: .1, tuned: mine }); say('c_' + el, { x, v: clamp(.7 + (power || 1) * .25, .7, 1.15), pri: 2, gap: .08 }); E.dip(.6, .3, .3); ink(.08); },
  wind: (f, [n, sec]) => { const u = unit(f, n); if (!u) return; say('warn', { x: place(u), v: .75, pri: 2, tuned: 1, gap: .25, bus: 'top' }); if (u.wind === undefined) lag['w' + n] = [ac.currentTime, sec]; E.wind(n, 0, elOf(u), place(u), E.winds.size > 0); },
  halt: (f, [n]) => { if (E.winds.has(n)) say('windoff', { x: place(unit(f, n)), pri: 1 }); E.unwind(n, 1); },
  counter: (f, [a, b]) => { const x = place(unit(f, b)); E.unwind(b, 1); const at = wait(a); say('counter', { x: x * .3, pri: 3, bus: 'top', tuned: 1, at, gap: .15 }); say('windoff', { x, at, v: .7 }); E.dip(.04, at + .5, .45); E.clear(.3, at + .42, .3); audience('roar', 1, at + .22, 1); ink(.5); },
  brace: (f, [n]) => { say('brace', { x: place(unit(f, n)) * .6, pri: 3, bus: 'top', tuned: 1 }); E.dip(.3, .3, .35); audience('ooh', .9, .15, 1); ink(.2); },
  combo: (f, [a, b]) => { const at = Math.max(wait(a), wait(b)); say('combo', { pri: 3, bus: 'top', tuned: 1, at, gap: .3 }); say('x_' + elOf(unit(f, a)), { x: -.5, v: .9, at: at + .2, pri: 2 }); say('x_' + elOf(unit(f, b)), { x: .5, v: .9, at: at + .3, pri: 2, gap: .02 }); E.dip(.12, at + .8, .6); E.clear(.45, at + .5, .4); audience('roar', 1, at + .5, 1); ink(.4); },
  stun: (f, [n]) => say('stun', { x: place(unit(f, n)), at: .05, v: .8, gap: .15 }), heal: (f, [n]) => say('b_heal', { x: place(unit(f, n)) * .5, v: .85, gap: .7, tuned: 1, at: .1 }),
  buff: (f, [n, word]) => { const b = BUFF[word]; if (b) say(b[0], { x: place(unit(f, n)) * .5, p: b[1] || 1, v: (b[2] || 1) * .85, gap: .45, tuned: 1, at: wait(n) * .5 }); },
  echo: (f, [n]) => { const u = unit(f, n); say('c_' + elOf(u), { x: place(u), v: .55, p: 1.12, pri: 1, gap: .1 }); },
  dodge: (f, [n]) => say('dodge', { x: place(unit(f, n)), gap: .08 }), focus: (f, [n]) => { if (n >= 0) say('focus', { x: place(unit(f, n)), gap: .12, tuned: 1, bus: 'ui' }); },
  shift: (f, [n]) => say('dodge', { x: place(unit(f, n)), v: .55, p: .7, gap: .2, pri: 0 }), rule: () => say('clack', { bus: 'far', v: .9, pri: 2, gap: 1 }), bond: () => { say('cheerup', { tuned: 1, pri: 2, at: .25 }); ink(.2); },
  rise: (f, [n]) => { say('rise', { x: place(unit(f, n)), pri: 3, tuned: 1, bus: 'top' }); E.dip(.4, .7, .5); audience('cheer', 1, .5, 1); ink(.4); },
  fall: (f, [n]) => { const u = unit(f, n), mine = u && !u.side; E.unwind(n, 1); if (f && f.over && f.over()) return; say(mine ? 'fallus' : 'fall', { x: place(u), pri: 3, tuned: mine, gap: .12, bus: 'top', v: mine ? 1 : .9 }); E.dip(mine ? .22 : .5, mine ? .7 : .25, .5); audience(mine ? 'gasp' : 'cheer', 1, .12, mine); ink(.3); },
  rush: () => { say('rush', { pri: 3, bus: 'top', tuned: 1 }); E.dip(.3, 1, .5); audience('chant', 1, 1.2, 1); heat = 1; },
  over: (f, [side]) => { if (overAt) return; overAt = ac.currentTime; for (const n of [...E.winds.keys()]) E.unwind(n); say('ko', { pri: 3, bus: 'top', tuned: 1 }); E.clear(.25, .6, .5); auto = 'off'; audience(side === 0 ? 'roar' : 'aww', 1.1, .45, 1); if (side === 0) { say('clapL', { bus: 'crowd', at: 1.2, pri: 2 }); say('cheer', { bus: 'crowd', at: 2, pri: 2, gap: .1 }); } },
};
const inFight = () => S.name === 'fight' || S.name === 'boss' || S.name === 'rival';
// how dangerous is it now, read from the fight itself
function mood(f) { let a = 0, am = 0, b = 0, bm = 0, w = 0, up = 0; for (const u of f.units) { if (u.side) { b += Math.max(0, u.hp); bm += u.max; if (u.wind > 0) w = 1; } else { a += Math.max(0, u.hp); am += u.max; if (u.hp > 0) up++; } } const lost = 1 - a / (am || 1), won = 1 - b / (bm || 1); return clamp(.08 + .62 * lost + .3 * won + .06 * w + (up === 1 && f.units.filter(u => !u.side).length > 1 ? .12 : 0) + clamp((f.time - 40) / 60, 0, .2), 0, 1); }
function watch() {
  const t = ac.currentTime, a = AIR[S.arena] || AIR.gym; heat = Math.max(0, heat - .0045); const f = F && F.units ? F : null;
  if (!inFight() || !f || overAt) { E.M.want = !inFight() ? .3 : overAt ? .1 : S.given ?? .1; return; }
  let d = mood(f); if (S.given !== null) d = Math.max(S.given, d * .8); if (S.name !== 'fight') d = Math.max(d, .3); E.M.want = d;
  // wind-ups follow the real clock of the fight
  for (const u of f.units) { if (!u.side) { const r = u.en >= 100 && u.hp > 0; if (r && full[u.n] === false && !u.wind) say('energyfull', { x: place(u), p: Math.pow(2, [0, 2, 4, 7, 9, 12][u.n % 6] / 12), v: .62, pri: 2, tuned: 1, gap: .03, bus: 'ui' }); full[u.n] = r; continue; }
    if (u.wind > 0) { const k = 1 - u.wind / (u.windMax || u.wind), first = !E.winds.size || [...E.winds.keys()][0] === u.n, w = E.wind(u.n, k, elOf(u), place(u), !first); if (!w.warned && u.wind < .42 && k > .3) { w.warned = 1; say('warn', { x: place(u), v: first ? 1 : .6, p: 1.26, pri: 3, tuned: 1, bus: 'top', gap: .08 }); } } else if (E.winds.has(u.n) && u.wind !== undefined) E.unwind(u.n); }
  if (E.winds.size) E.dip(.72, .1, .2);
  // hanging on: a heart under the music
  let hp = 0, mx = 0; for (const u of f.units) if (!u.side) { hp += Math.max(0, u.hp); mx += u.max; } const low = clamp(1 - hp / mx / .3, 0, 1); if (low > .1 && t > heartAt) { say('heart', { v: .5 + .4 * low, pri: 2, bus: 'top' }); heartAt = t + 1.05 - .3 * low; }
  // the stands sing when it is close
  if (t > chantAt && t - crowdAt > 4 && f.time > 6) { chantAt = t + 17 + (t * 7919 % 9); if (d > .34 && a[2] > .45) audience('chant', .7 + .3 * d, 0, 1); else if (heat > .3) audience('clapS', .8, 0, 1); }
}
function air() {
  const a = AIR[S.arena] || AIR.gym, B = {}; if (inFight()) { if (a[0]) B[a[0]] = a[1]; B.crowd = a[2] * (.32 + .3 * E.M.danger + .4 * heat); } else if (S.name === 'camp') B.night = .8; else if (S.name === 'versus') B.crowd = .4; else if (S.name === 'win') B.crowd = .3; else if (S.name === 'champion') B.crowd = .45; else if (S.name === 'title') B.wind = .16;
  for (const k of ['crowd', 'rain', 'wind', 'night']) E.bed(k, Math.round((paused ? 0 : B[k] || 0) * 20) / 20);
}
function tick() {
  if (!awake()) return; if (S.name !== 'off' && !paused) watch(); const want = auto || asked;
  if (want !== (E.M.next ? E.M.next.name : E.M.name || 'off') && canPlay(want)) { const same = E.M.name && HARD.test(want); E.theme(want, same); }
  if (!paused || S.name !== 'off') E.pump(ac.currentTime + LOOK); air();
}
const wakeUp = () => { if (ac && !document.hidden && ac.state !== 'running') ac.resume().catch(() => 0); };
const UI = { ok: 'pick', good: 'pick', bad: 'deny', warn: 'deny', win: 'rank', confirm: 'go', start: 'go', select: 'pick', choose: 'pick', drag: 'pick', drop: 'place', move: 'swap', error: 'deny', no: 'deny', upgrade: 'levelup', level: 'levelup', reroll: 'roll', lock: 'tab', screen: 'open', cancel: 'back', evolve: 'form', final: 'form', path: 'levelup', prize: 'gear', learn: 'levelup', toggle: 'tab', slider: 'tick', press: 'click', team: 'place', unequip: 'swap', next: 'go' }, TUNED = /^(go|rank|merge|form|levelup|gear|save|buy)$/;
const Sound = {
  init() {
    if (failed) return; if (ac) return wakeUp(); const C = root.AudioContext || root.webkitAudioContext; if (!C) { failed = true; return; }
    let K; try { try { ac = new C({ sampleRate: 44100, latencyHint: 'interactive' }); } catch { ac = new C(); } K = kit(ac.sampleRate); info = K.info; E = engine(ac, k => bufs[k], info); } catch (e) { failed = true; ac = null; E = null; if (Sound.debug) throw e; return; }
    E.M.lite = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent); Sound.volume(); paint(K); setInterval(tick, 50); document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend().catch(() => 0); else wakeUp(); }); wakeUp();
  },
  scene(name, data) {
    const d = data || {}; if (name === 'result') name = d.win || d.won ? 'win' : 'lose'; if (name === 'end') name = d.won || d.win ? 'champion' : 'lose'; if (name === 'fight') { const l = d.leader && (d.leader.id || d.leader); if (d.boss || l === 'dark') name = 'boss'; else if (d.rival || l === 'kuro') name = 'rival'; }
    if (d.fight) F = d.fight; const fight = name === 'fight' || name === 'boss' || name === 'rival'; if (!fight && !SCENE[name]) return; // book, settings and the like keep the music of where you were
    const ar = d.arena && (d.arena.id || d.arena) || (fight && F && F.arena && (F.arena.id || F.arena)) || S.arena, fresh = name !== S.name || fight && (ar !== S.arena || overAt && d.fight && d.fight !== S.f); S.given = typeof d.danger === 'number' && d.danger === d.danger ? clamp(d.danger, 0, 1) : null; S.arena = ar; if (!fresh) return;
    S.name = name; S.f = F; auto = ''; overAt = 0; heat = .2; full = {}; lag = {}; asked = name === 'fight' ? songOf(ar) : SCENE[name]; if (E) { for (const n of [...E.winds.keys()]) E.unwind(n); E.M.want = fight ? .1 : .3; }
    if (fight && awake()) { chantAt = ac.currentTime + 9; say(name === 'boss' ? 'gong' : 'drumcall', { pri: 3, bus: 'top', v: .9 }); if (name === 'boss') audience('gasp', 1, .4, 1); else { say('gong', { pri: 2, bus: 'top', at: 1.3, v: .55 }); audience('cheer', 1, 1.4, 1); } } else if (!fight) F = null;
    if (name === 'champion' && awake()) { audience('roar', 1, .1, 1); say('clapL', { bus: 'crowd', at: .8, pri: 2 }); }
  },
  event(e, f) { if (!awake() || paused || !e) return; if (Array.isArray(e[0])) { for (const x of e) Sound.event(x, f); return; } if (f && f.units) { if (F !== f) full = {}; F = f; } const h = on[e[1]]; if (h) try { h(f || F, e.slice(2)); } catch (x) { if (Sound.debug) throw x; } },
  ui(name) { const n = info && info.fx[name] ? name : UI[name] || 'click'; say(n, { bus: 'ui', pri: 2, gap: n === 'hover' ? .06 : .03, tuned: TUNED.test(n) }); if (n === 'form' || n === 'rank') E && awake() && E.dip(.35, 1.2, .8); },
  cue(name, o) { return say(name, { bus: 'top', pri: 3, tuned: 1, ...(o || {}) }); },
  volume(kind, v) { if (typeof kind === 'object' && kind) for (const k in kind) vol[{ fx: 'sfx', effects: 'sfx' }[k] || k] = clamp(+kind[k] || 0, 0, 1); else if (kind) { kind = { fx: 'sfx', effects: 'sfx', sound: 'sfx', all: 'master' }[kind] || kind; if (v === undefined) return vol[kind]; vol[kind] = clamp(+v || 0, 0, 1); } if (E) { E.setAll(vol.master); E.setMusic(vol.music); E.setFx(vol.sfx); E.setCrowd(vol.crowd); } },
  pause(p) { p = !!p; if (p === paused) return; paused = p; if (!E) return; E.hush(p); E.muffle(p ? 520 : 17000, .12); if (p) for (const o of E.voices) if (o.bus !== 'ui') E.stop(o, .05); },
  lite(on) { if (E) E.M.lite = !!on; },
  get state() { return { ready: total ? done / total : 0, theme: E ? E.M.name : '', asked, auto, scene: S.name, bar: E ? E.M.bar : 0, danger: E ? E.M.danger : 0, voices: E ? E.voices.length : 0, notes: E ? E.M.notes.length : 0, winds: E ? E.winds.size : 0, running: awake() }; },
  lab: { attach(a, e, i) { ac = a; E = e; info = i; total = done = 1; S = { name: 'off', arena: 'gym', given: null }; F = null; asked = 'off'; auto = ''; overAt = 0; full = {}; lag = {}; heat = 0; crowdAt = -9; chantAt = heartAt = roarAt = 0; paused = false; }, tick, kit, engine, SCORE, song, play, on, songOf, PLACE },
};
root.Sound = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
