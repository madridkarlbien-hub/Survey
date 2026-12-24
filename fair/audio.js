// Closing Night: the score and every sound, all synthesized. Author: Karl Bien Madrid
/* How it works
   1. kit()    pure math that paints short sounds and instrument notes into arrays. Runs in a worker after wake(), or in small slices on the page if workers are blocked.
   2. SCORE    the written music: melody and chords per bar, a form, and parts that enter at a level of danger.
   3. engine   mixer, note scheduler and voice limits. Works on a live or an offline context, so tests hear exactly what the player hears.
   4. Sound    the public face: reads the room and its events and decides what to play. */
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
  // name: [lowest, highest, step, maker]
  const TONES = {
    organ: [48, 88, 5, m => hold(m, { h: k => ({ 1: 1, 2: .75, 3: .32, 4: .5, 5: .1, 6: .24, 8: .26, 10: .07, 12: .09, 16: .06 })[k] || .012 / k, v: [{ c: 0 }, { c: 7, a: .55 }, { c: -6, a: .4, oct: 2 }], atk: .018, A: .16, air: .02, chiff: 14, d: 2 })],
    flute: [60, 92, 5, m => hold(m, { h: k => [0, 1, .16, .13, .03, .03][k] || 0, v: [{ c: 0, d: 9, r: 5.6 }, { c: 9, a: .35, d: 7, r: 4.7 }], atk: .035, A: .2, air: .07, chiff: 7 })],
    reed: [48, 80, 5, m => hold(m, { h: (k, f) => (k % 2 ? 1 : .55) / pow(k, .85) * (.35 + bump(f, 900, 700) + .5 * bump(f, 2300, 700)) * (f > 5200 ? .2 : 1), v: [{ c: 0 }, { c: 11, a: .7 }], atk: .02, A: .12, air: .01 })],
    str: [36, 88, 5, m => hold(m, { st: 1, saw: 1, L: 1.6, nh: 40, h: (k, f) => 1 / k * (f > 2600 ? 2600 / f : 1) * (.7 + .5 * bump(f, 480, 260) + .3 * bump(f, 1300, 500)), h0: (k, f) => 1 / pow(k, 1.6), v: [{ c: 0, d: 10, r: 5.4 }, { c: 8, d: 12, r: 4.9 }, { c: -9, d: 9, r: 5.9 }, { c: 15, d: 13, r: 5.1 }, { c: -16, d: 10, r: 6.1 }, { c: 4, d: 8, r: 4.6 }], atk: .1, A: .3, air: .025, airF: 3200 })],
    celli: [33, 60, 5, m => hold(m, { st: 1, saw: 1, L: 2.4, nh: 44, h: (k, f) => 1 / k * (f > 1900 ? pow(1900 / f, 1.3) : 1) * (.7 + .8 * bump(f, 260, 130) + .3 * bump(f, 900, 300)), h0: (k, f) => 1 / pow(k, .9) * (f > 3600 ? .2 : 1), v: [{ c: 0, d: 4 }, { c: 7, d: 5, r: 4.8 }, { c: -8, d: 4, r: 5.8 }, { c: 13, a: .6 }], atk: .022, A: .14, punch: 1.1, air: .02, airF: 2400 })],
    choir: [48, 84, 5, m => hold(m, { st: 1, L: 1.7, nh: 44, h: (k, f) => 1 / pow(k, .7) * (.04 + bump(f, 640, 210) + .5 * bump(f, 1080, 220) + .16 * bump(f, 2650, 420)), h0: (k, f) => 1 / pow(k, 1.2) * (.05 + bump(f, 400, 180)), v: [{ c: 0, d: 16, r: 5.2 }, { c: 10, d: 20, r: 4.8 }, { c: -11, d: 17, r: 5.7 }, { c: 19, d: 15, r: 5 }, { c: -20, d: 22, r: 4.4 }, { c: 5, d: 18, r: 6 }], atk: .26, A: .45, air: .03, airF: 1900 })],
    tuba: [28, 55, 5, m => hold(m, { h: (k, f) => 1 / pow(k, 1.05) * (f > 620 ? pow(620 / f, 1.8) : 1), h0: k => 1 / pow(k, 2.2), v: [{ c: 0, d: 2 }, { c: 5, a: .25 }], atk: .03, A: .1, punch: .8, air: .012, airF: 500 })],
    brass: [40, 76, 5, m => hold(m, { h: (k, f) => 1 / pow(k, .55) * (f > 1500 ? pow(1500 / f, 1.5) : 1), h0: k => 1 / pow(k, 2), v: [{ c: 0, d: 4, r: 5 }, { c: 6, d: 5, r: 4.6, a: .8 }, { c: -7, a: .7 }], atk: .035, A: .11, punch: .7, air: .012 })],
    saw: [60, 88, 5, m => hold(m, { h: k => [0, 1, .05, .02][k] || 0, v: [{ c: 0, d: 32, r: 5.8 }, { c: 0, d: 24, r: 5.8, a: .3, oct: 1 }], atk: .12, A: .35, air: .018 })],
    box: [60, 100, 5, m => hit(2.4, b => { const f = hz(m), q = pow(2, (72 - m) / 30); M(b, 0, f, [[1, 1, 2.4 * q], [2.0, .18, 1.2 * q], [3.01, .1, .8 * q], [5.4, .22, .28 * q], [8.9, .1, .12 * q]], .5); Z(b, 0, .012, 'bp', 5200, 3800, 2, .25); }, .2)],
    cel: [55, 96, 5, m => hit(2.2, b => { const f = hz(m), q = pow(2, (72 - m) / 28); M(b, 0, f, [[1, 1, 2.2 * q], [4, .24, .7 * q], [1.003, .3, 1.8 * q], [10.1, .05, .1]], .5); Z(b, 0, .02, 'lp', 900, 300, 1, .3); }, .2)],
    xyl: [60, 96, 5, m => hit(.5, b => { const f = hz(m), q = pow(2, (72 - m) / 24); M(b, 0, f, [[1, 1, .42 * q], [3, .5, .16 * q], [6.1, .2, .06], [9.4, .1, .03]], .5); Z(b, 0, .01, 'bp', 2600, 1600, 1.5, .5); }, .2)],
    pizz: [33, 86, 5, m => hit(1.3, b => { const f = hz(m), q = pow(2, (55 - m) / 26), p = []; for (let k = 1; k < 22 && k * f < 6000; k++) p.push([k * (1 + .0002 * k * k), abs(sin(PI * k * .17)) / pow(k, .95) * (k * f > 1800 ? 1800 / (k * f) : 1), 1.15 * q / (1 + .28 * k)]); M(b, 0, f, p, .5); M(b, 0, 190, [[1, .3, .09], [1.9, .2, .06]], .4); Z(b, 0, .014, 'bp', 1500, 900, 1, .3); }, .2)],
    chime: [55, 84, 5, m => hit(4, b => { const f = hz(m) / 2; M(b, 0, f, [[2, 1, 3.8], [3.01, .55, 2.6], [4.15, .5, 2.2], [5.43, .3, 1.5], [6.79, .2, 1], [1, .3, 3.5], [8.3, .12, .5]], .5); Z(b, 0, .02, 'bp', 2600, 1800, 1, .3); }, .2)],
    timp: [36, 52, 4, m => hit(1.8, b => { const f = hz(m); M(b, 0, f, [[1, 1, 1.7], [1.5, .55, 1.1], [1.98, .4, .8], [2.44, .2, .5], [.62, .25, .16]], .6); S(b, 0, .07, f * 1.7, f, .4); Z(b, 0, .05, 'lp', 900, 200, 1, .5); }, .24)],
  };
  const DRUMS = {
    gran: [3, () => hit(1.3, b => { S(b, 0, 1.2, rr(74, 80), 40, 1, { k: 1.1 }); S(b, 0, .5, 128, 70, .3); Z(b, 0, .06, 'lp', 1100, 200, 1, .5); Z(b, 0, .5, 'lp', 220, 80, 1, .5); }, .32)],
    taiko: [4, () => hit(1.1, b => { const f = rr(88, 96); S(b, 0, .9, f * 1.35, f * .82, 1, { k: 1.3 }); M(b, 0, f * 1.6, [[1, .3, .4], [1.52, .2, .28]], 1); Z(b, 0, .045, 'bp', 1500, 500, .9, .9); Z(b, 0, .3, 'lp', 500, 120, 1, .6); }, .32)],
    snare: [4, () => hit(.34, b => { M(b, 0, rr(186, 200), [[1, .8, .16], [1.7, .4, .1]], .7); Z(b, 0, .28, 'hp', 1500, 1900, .8, .5, { k: 1.2 }); Z(b, 0, .02, 'bp', 3200, 2200, 1, .7); }, .26)],
    brush: [4, () => hit(.3, b => { Z(b, 0, .28, 'bp', rr(2400, 3000), 4200, .7, .6, { atk: .05, k: .8 }); }, .2)],
    tap: [4, () => hit(.14, b => { Z(b, 0, .12, 'bp', rr(2500, 3300), 2100, .8, .7, { k: 1.2, atk: .003 }); M(b, 0, 210, [[1, .3, .07]], .5); }, .2)],
    hat: [4, () => hit(.12, b => { for (let k = 0; k < 6; k++) S(b, 0, .1, rr(5200, 9800), 7000, .1, { k: 1.4 }); Z(b, 0, .1, 'hp', 6500, 7500, .7, .4, { k: 1.4 }); }, .16)],
    crash: [2, () => { const c = [B(3), B(3)]; for (const b of c) { M(b, 0, 410, Array.from({ length: 34 }, () => [rr(1, 19), rr(.2, 1), rr(.7, 2.8)]), .07); Z(b, 0, 2.8, 'hp', 3600, 2800, .7, .5, { k: 1.15 }); Z(b, 0, .25, 'bp', 1500, 900, .7, .5); } return { ch: even(c, .22) }; }],
    swell: [1, () => { const c = [B(2.2), B(2.2)]; for (const b of c) { M(b, 0, 390, Array.from({ length: 26 }, () => [rr(1.2, 17), rr(.2, 1), 40]), .05); Z(b, 0, 2.2, 'hp', 1800, 4200, .7, .5, { k: 0 }); for (let i = 0; i < b.length; i++) { const u = i / b.length; b[i] *= u * u * u * min(1, (1 - u) * 14); } } return { ch: even(c, .2) }; }],
    tri: [2, () => hit(1.5, b => M(b, 0, rr(2300, 2340), [[1, .4, .8], [1.62, 1, 1.4], [2.83, .6, 1], [3.9, .3, .6]], .4), .12)],
    wood: [3, () => hit(.16, b => { M(b, 0, rr(840, 900), [[1, 1, .09], [2.42, .5, .05], [4.1, .2, .03]], .8); Z(b, 0, .008, 'bp', 2500, 1500, 1, .7); }, .22)],
    tock: [3, () => hit(.1, b => { M(b, 0, rr(1650, 1800), [[1, 1, .05], [1.9, .6, .035], [3.3, .4, .02]], .8); }, .2)],
    anvil: [3, () => hit(1, b => { M(b, 0, rr(610, 640), [[1, .6, .5], [1.77, 1, .8], [2.91, .8, .6], [4.36, .6, .4], [6.2, .5, .25], [9.1, .3, .1]], .5); Z(b, 0, .015, 'bp', 4200, 3000, 1, .9); }, .2)],
    clank: [4, () => hit(.5, b => { M(b, 0, rr(230, 300), [[1, .7, .22], [2.31, 1, .28], [3.73, .8, .2], [5.9, .6, .14], [8.2, .4, .08]], .5); Z(b, 0, .06, 'bp', 1900, 900, .8, .8); }, .24)],
    chain: [3, () => hit(.45, b => { for (let k = 0; k < 14; k++) M(b, k * .028 + rr(0, .012), rr(2300, 5200), [[1, 1, .05], [1.6, .6, .03]], .4 * (1 - k / 18)); }, .16)],
  };

  /* ---- effects ---- name: [variants, loudness, painter]. A painter returns one array, or two for wide sounds */
  const E = (d, fn, k) => { const b = B(d); fn(b); return k ? drive(b, k) : b; };
  const thud = (b, t, f, a, d = .28) => { S(b, t, d, f * 2.1, f * .8, a, { k: 1.2 }); Z(b, t, .05, 'lp', 1800, 300, .8, a * .9); Z(b, t, d * .7, 'lp', 420, 110, .9, a * .7); };
  const swish = (b, t, d, f0, f1, a, q = 1.2) => Z(b, t, d, 'bp', f0, f1, q, a, { atk: d * .42, k: .9 });
  const fire = (b, t, d, a, atk = .06) => { Z(b, t, d, 'lp', 900, 260, .8, a, { atk, k: .8, am: rr(9, 13) }); Z(b, t, d, 'bp', 1700, 700, .7, a * .5, { atk, k: .9 }); Z(b, t, d, 'hp', 3000, 3000, .8, a * .5, { gr: .006, k: .6 }); S(b, t, d * .7, 95, 48, a * .5, { atk, k: .9 }); };
  const coin = (b, t, f, a) => M(b, t, f, [[1, .7, .3], [1.52, 1, .5], [2.43, .6, .3], [3.86, .35, .15]], a);
  const glass = (b, t, a, n = 26, d = .5) => { Z(b, t, .04, 'hp', 3000, 4500, .8, a); for (let k = 0; k < n; k++) M(b, t + pow(R(), 1.7) * d, rr(2100, 7800), [[1, 1, rr(.05, .28)], [1.47, .5, .08]], a * rr(.1, .4)); };
  const splint = (b, t, a, n = 9, d = .16) => { for (let k = 0; k < n; k++) { const u = t + pow(R(), 1.5) * d; M(b, u, rr(260, 1100), [[1, 1, .05], [2.3, .6, .03], [3.7, .3, .02]], a * rr(.3, .8)); Z(b, u, .02, 'bp', rr(1200, 3000), 900, 1, a * .6); } };
  const boing = (b, t, d, f, a) => { S(b, t, d, f, f * .92, a, { k: .8, vib: 21, vd: .22, sh: 1.6 }); S(b, t, d, f * 2.76, f * 2.6, a * .3, { k: 1.4, vib: 21, vd: .2 }); };
  const crowd = (d, n, fn) => [0, 1].map(() => E(d, b => { for (let i = 0; i < n; i++) fn(b, i / n); verb(b, [.031, .053, .087], .35, .3); }));
  const claps = (d, n, swellIn) => [0, 1].map(() => E(d, b => { for (let i = 0; i < n; i++) { const u = swellIn ? pow(R(), .8) : pow(R(), 1.25), t = u * (d - .15), e = min(1, t / .12) * pow(1 - t / d, .8), f = rr(850, 2300); Z(b, t, rr(.012, .03), 'bp', f, f * .8, rr(1, 2.4), rr(.25, 1) * e); } verb(b, [.023, .041, .067, .101], .4, .35); }));
  const FXS = {
    // interface
    hover: [3, .1, () => E(.07, b => { M(b, 0, rr(1500, 1620), [[1, 1, .05], [2.4, .3, .02]], .5); })],
    click: [3, .22, () => E(.16, b => { M(b, 0, rr(620, 660), [[1, 1, .08], [2.42, .6, .05]], .7); S(b, 0, .09, 190, 110, .7); Z(b, 0, .012, 'bp', 3000, 1800, 1, .6); })],
    buy: [2, .26, () => E(.9, b => { Z(b, 0, .05, 'bp', 1200, 700, 1, .7); M(b, .02, 330, [[1, .5, .08], [2.6, .5, .06]], .7); coin(b, .1, 1860, .5); coin(b, .17, 2330, .5); coin(b, .23, 2790, .35); })],
    deny: [2, .24, () => E(.32, b => { for (const t of [0, .13]) { S(b, t, .16, 138, 122, .7, { sh: 2.5, atk: .006 }); M(b, t, 290, [[1, .4, .06], [2.2, .3, .04]], .6); } })],
    prize: [1, .26, () => E(2.2, b => { [62, 69, 74, 78, 81, 86].forEach((m, i) => { M(b, i * .075, hz(m), [[1, 1, 1.4], [4, .2, .5], [2, .2, .9]], .3); }); Z(b, .3, 1.5, 'hp', 6000, 8000, .8, .06, { atk: .3 }); coin(b, .46, 2350, .1); })],
    open: [2, .2, () => E(.6, b => { swish(b, 0, .4, 500, 2100, .5, .8); M(b, .05, 440, [[1, .3, .2], [2.7, .2, .1]], .2); Z(b, 0, .4, 'lp', 500, 200, 1, .4, { atk: .1 }); })],
    // performers: basic attacks
    a_bruno: [4, .24, () => E(.3, b => { swish(b, 0, .2, 260, 720, 1, .9); swish(b, .02, .16, 900, 1500, .3); })],
    a_pilar: [5, .2, () => E(.22, b => { swish(b, 0, .1, 2400, 5200, .8, 2); M(b, .01, rr(3100, 3700), [[1, .5, .12], [1.51, .4, .08]], .22); })],
    a_cinder: [4, .22, () => E(.36, b => { fire(b, 0, .32, .8, .02); swish(b, 0, .14, 700, 1900, .4); })],
    a_odessa: [4, .19, () => E(.4, b => { Z(b, 0, .05, 'bp', 3300, 2000, 1.4, .7); const f = rr(560, 640); S(b, .01, .34, f, f * 1.5, .3, { fm: 1.5, ix: 1.6, atk: .01 }); swish(b, 0, .16, 1500, 3500, .25); })],
    a_tango: [5, .2, () => E(.26, b => { const f = rr(330, 420); S(b, 0, .16, f, f * 1.9, .7, { k: 1.1, atk: .003 }); swish(b, 0, .12, 900, 1800, .35); })],
    a_mara: [4, .24, () => E(.34, b => { swish(b, 0, .12, 600, 2900, .5, 1.5); Z(b, .11, .03, 'hp', 2200, 2800, .7, 1.4, { k: 1.6 }); S(b, .11, .05, 1900, 300, .7); Z(b, .13, .18, 'bp', 1500, 700, .7, .2); })],
    // what the hits land like
    h_fist: [5, .32, () => E(.34, b => { thud(b, 0, rr(74, 90), 1, .26); Z(b, 0, .02, 'bp', rr(1500, 2300), 900, .8, 1); Z(b, .01, .1, 'bp', 700, 350, .8, .5); }, 1.5)],
    h_knife: [5, .22, () => E(.22, b => { Z(b, 0, .05, 'bp', rr(3400, 4600), 1800, 1, .9); M(b, 0, rr(2600, 3200), [[1, .3, .09], [1.6, .3, .06]], .4); S(b, 0, .09, 260, 110, .6); })],
    h_burn: [4, .2, () => E(.3, b => { fire(b, 0, .26, .9, .006); S(b, 0, .1, 210, 90, .5); })],
    h_magic: [4, .2, () => E(.36, b => { S(b, 0, .3, rr(820, 940), 420, .5, { fm: 2.41, ix: 2.4 }); S(b, 0, .12, 220, 100, .6); Z(b, 0, .05, 'bp', 2600, 1200, 1, .5); })],
    h_ball: [5, .24, () => E(.24, b => { const f = rr(250, 330); S(b, 0, .18, f * 1.7, f, .8, { k: 1.3 }); M(b, 0, f * 2.9, [[1, .3, .05]], .6); Z(b, 0, .02, 'bp', 1900, 900, 1, .6); })],
    h_whip: [4, .26, () => E(.24, b => { Z(b, 0, .035, 'hp', 1800, 2600, .7, 1.2, { k: 1.4 }); Z(b, 0, .1, 'bp', 1300, 600, .8, .7); S(b, 0, .11, 280, 95, .7); })],
    crit: [3, .34, () => E(.6, b => { thud(b, 0, 62, 1.1, .4); M(b, 0, rr(980, 1080), [[1, .4, .34], [1.51, .5, .3], [2.7, .3, .18]], .34); Z(b, 0, .03, 'hp', 2500, 2500, .8, .9); }, 1.4)],
    // skills
    c_bruno0: [2, .28, () => E(.5, b => { V(b, 0, .22, 118, 92, 'o', 'a', .6, { br: .3, rough: .2 }); swish(b, .06, .34, 180, 900, 1, .8); })],
    c_bruno1: [2, .32, () => E(.9, b => { V(b, 0, .4, 105, 84, 'a', 'o', .8, { rough: .35, br: .3 }); for (let k = 0; k < 6; k++) thud(b, .05 + k * .085, 62, .5, .12); swish(b, .05, .6, 240, 1000, .8, .7); }, 1.3)],
    c_bruno2: [2, .34, () => E(1.4, b => { V(b, 0, 1.15, 92, 128, 'o', 'a', 1.2, { rough: .4, br: .25, arc: 1, atk: .08, rel: .5 }); V(b, 0, 1.1, 61, 80, 'u', 'a', .8, { rough: .5, arc: 1, atk: .1 }); verb(b, [.043, .09, .15], .3); }, 1.6)],
    c_pilar0: [2, .26, () => E(.7, b => { for (let k = 0; k < 7; k++) { swish(b, k * .022, .12, 2200 + k * 280, 6200, .5, 2); M(b, k * .022, 2500 + k * 330, [[1, .3, .3], [1.5, .3, .2]], .16); } })],
    c_pilar1: [3, .22, () => E(.5, b => { swish(b, 0, .28, 420, 1500, .8, .8); swish(b, .12, .24, 700, 2400, .5); for (let k = 0; k < 4; k++) M(b, .04 + k * .06, rr(3200, 5200), [[1, .4, .08]], .15); thud(b, .27, 90, .35, .1); })],
    c_pilar2: [2, .26, () => E(1.1, b => { for (let k = 0; k < 9; k++) swish(b, k * .085 * (1 - k * .02), .13, 1300 + k * 190, 3600 + k * 200, .5 + k * .04, 2.2); M(b, 0, 1730, [[1, .3, .9], [1.503, .3, .8], [2.71, .2, .5]], .22); })],
    c_cinder0: [2, .32, () => E(1.1, b => { Z(b, 0, .12, 'bp', 1200, 2600, 1, .3, { atk: .06 }); fire(b, .08, .95, 1.2, .07); V(b, .06, .7, 74, 58, 'a', 'o', .4, { rough: .5, br: .6 }); }, 1.4)],
    c_cinder1: [2, .26, () => E(.9, b => { swish(b, 0, .2, 300, 900, .5); for (let k = 0; k < 9; k++) M(b, .12 + rr(0, .25), rr(240, 620), [[1, 1, .05], [2.2, .5, .03]], .4); fire(b, .16, .7, .8, .05); })],
    c_cinder2: [1, .3, () => E(1.05, b => { const n = B(.85), t = .8; for (let i = 0; i < b.length; i++) { const u = i / (t * sr); if (u > 1) break; b[i] += 0; } S(b, 0, .85, 70, 420, .6, { k: -.35, atk: .3, fm: .5, ix: 1.2, ik: 0 }); Z(b, 0, .85, 'bp', 280, 3000, 1.3, .7, { k: -.4, atk: .4 }); for (let i = floor(.78 * sr); i < b.length; i++) b[i] *= max(0, 1 - (i - .78 * sr) / (.06 * sr)); })],
    c_odessa0: [2, .24, () => E(2, b => { [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => M(b, i * .05, hz(m), [[1, 1, 1.3], [2, .3, .7], [3, .12, .4]], .28)); S(b, .05, 1.2, 293, 296, .16, { atk: .2, vib: 5, vd: .01 }); })],
    c_odessa1: [2, .28, () => E(1.8, b => { for (const [f, a] of [[146, .8], [155, .5], [207, .5], [311, .3]]) M(b, 0, f, [[1, 1, 1.5], [2.76, .5, .8], [5.4, .25, .3], [.5, .4, 1.5]], a * .5); V(b, 0, 1.1, 180, 130, 'u', 'o', .3, { br: .6, atk: .15 }); })],
    c_odessa2: [2, .24, () => E(1, b => { for (let k = 0; k < 22; k++) Z(b, k * .021, .025, 'bp', rr(2300, 3700), 1700, 1.3, .4 + k * .02); swish(b, .4, .35, 800, 3200, .5); S(b, .42, .5, 587, 1174, .16, { fm: 1.5, ix: 1.4, atk: .1 }); })],
    c_tango0: [3, .26, () => E(.5, b => { boing(b, 0, .4, rr(210, 240), .7); swish(b, 0, .14, 700, 2200, .4); })],
    c_tango1: [2, .24, () => E(.75, b => { S(b, 0, .5, 1500, 420, .5, { k: .5, atk: .02, vib: 7, vd: .02 }); S(b, 0, .5, 3000, 840, .08, { k: .5, atk: .02 }); Z(b, .44, .16, 'lp', 1300, 300, 1.5, .9); })],
    c_tango2: [2, .28, () => E(1, b => { for (let k = 0; k < 16; k++) { const f = 260 + k * 38; S(b, k * .03, .14, f, f * 1.7, .3); Z(b, k * .03, .03, 'hp', 2000, 2000, .8, .25); } swish(b, 0, .5, 500, 2500, .6); })],
    c_mara0: [3, .32, () => E(.7, b => { swish(b, 0, .18, 400, 3200, .7, 1.6); Z(b, .16, .04, 'hp', 1700, 2600, .7, 1.8, { k: 1.4 }); S(b, .16, .07, 2300, 240, 1); Z(b, .18, .4, 'bp', 1400, 600, .6, .3); verb(b, [.09, .16], .3); })],
    c_mara1: [3, .34, () => E(1.5, b => { V(b, 0, 1.2, 62, 96, 'o', 'a', 1.2, { rough: .75, br: .45, arc: 1, atk: .1, rel: .6, size: .8 }); V(b, .02, 1.15, 41, 60, 'u', 'o', 1, { rough: .9, br: .4, arc: 1, atk: .12, rel: .6, size: .7 }); verb(b, [.05, .11], .25); }, 1.8)],
    c_mara2: [2, .28, () => E(1.1, b => { swish(b, 0, .35, 300, 1400, .6); fire(b, .12, .9, 1, .04); M(b, .1, 520, [[1, .4, .6], [2.76, .4, .4], [5.4, .2, .2]], .25); })],
    // showstoppers. The brass is in D and is moved to the key of the music when played
    show: [1, .36, () => E(3, b => { for (const [m, a] of [[38, .8], [50, .7], [57, .5], [62, .6], [66, .45], [69, .4], [74, .3]]) for (const c of [0, .08, -.07]) { const f = hz(m + c); for (let k = 1; k < 9; k++) S(b, .02 + k * .003, 1.9, f * k, f * k, a * .16 / pow(k, .9), { atk: .025 + k * .006, k: .55, ph: R() }); } thud(b, 0, 52, 1.3, .8); M(b, 0, 390, Array.from({ length: 26 }, () => [rr(1, 18), rr(.2, 1), rr(.7, 2.6)]), .07); Z(b, 0, 2, 'hp', 4000, 3000, .8, .28); }, 1.2)],
    u_bruno: [1, .34, () => E(1.8, b => { V(b, 0, 1.4, 70, 104, 'o', 'a', 1.3, { rough: .4, arc: 1, atk: .08 }); S(b, 0, 1.3, 40, 78, 1, { k: .3, atk: .2, sh: 2 }); }, 1.6)],
    u_pilar: [1, .26, () => E(2, b => { for (let k = 0; k < 34; k++) { const t = k * .05; swish(b, t, .11, rr(1800, 3000), 6000, .4, 2); if (k % 2) M(b, t, rr(2500, 4700), [[1, .3, .2], [1.5, .2, .12]], .14); } })],
    u_cinder: [1, .32, () => E(1.7, b => { fire(b, 0, 1.6, 1.2, .1); V(b, 0, 1.3, 50, 74, 'o', 'a', 1.1, { rough: .7, br: .5, arc: 1, size: .7 }); }, 1.7)],
    u_odessa: [1, .28, () => E(3, b => { M(b, 0, 147, [[1, .8, 2.8], [2, .8, 2.4], [3, .4, 1.6], [4.2, .4, 1.4], [5.4, .3, 1]], .5); for (let i = 0; i < 5; i++) V(b, .1, 2.2, hz(62 + [0, 3, 7, 12, 15][i]), hz(62 + [0, 4, 7, 12, 16][i]), 'u', 'a', .3, { br: .25, atk: .7, rel: 1 }); })],
    u_tango: [1, .28, () => E(1.6, b => { for (let k = 0; k < 12; k++) boing(b, k * .09, .3, 170 + (k * 97 % 230), .4); for (let k = 0; k < 10; k++) coin(b, .1 + k * .1, rr(1200, 2600), .12); })],
    u_mara: [1, .36, () => E(2, b => { for (let j = 0; j < 3; j++) V(b, j * .13, 1.5, 56 + j * 9, 90 + j * 14, 'o', 'a', 1, { rough: .8, br: .45, arc: 1, atk: .12, rel: .7, size: .75 + j * .07 }); verb(b, [.06, .13, .21], .3); }, 1.8)],
    // blasts by size, and their coats
    boomS: [4, .3, () => E(.6, b => { thud(b, 0, rr(62, 74), 1.1, .4); Z(b, 0, .3, 'lp', 1500, 200, .8, .7); }, 1.6)],
    boomM: [3, .36, () => E(1, b => { thud(b, 0, rr(50, 58), 1.2, .7); Z(b, 0, .7, 'lp', 1900, 140, .8, .9); Z(b, .02, .5, 'bp', 700, 200, .8, .4, { gr: .1 }); }, 2)],
    boomL: [2, .42, () => E(1.9, b => { S(b, 0, 1.6, 92, 28, 1.4, { k: .9 }); Z(b, 0, .05, 'hp', 1500, 1500, .8, 1); Z(b, 0, 1.4, 'lp', 2300, 90, .8, 1.1); Z(b, .05, 1.2, 'bp', 600, 160, .8, .5, { gr: .06 }); verb(b, [.07, .13], .25); }, 2.2)],
    x_ground: [3, .28, () => E(.8, b => { splint(b, 0, .7, 10, .2); for (let k = 0; k < 12; k++) Z(b, .08 + R() * .5, .03, 'bp', rr(500, 1600), 500, 1.3, .3); M(b, 0, 118, [[1, .8, .4], [2.8, .4, .2]], .7); })],
    x_fire: [3, .26, () => E(1, b => { fire(b, 0, .95, 1, .012); })],
    x_card: [4, .22, () => E(.4, b => { Z(b, 0, .03, 'bp', 2600, 1300, .9, 1); M(b, 0, rr(560, 700), [[1, .5, .3], [1.5, .4, .24], [2.76, .3, .12]], .34); S(b, 0, .12, 190, 80, .7); })],
    x_slip: [3, .26, () => E(.55, b => { Z(b, 0, .12, 'lp', 1900, 300, 2, 1); S(b, .02, .3, 380, 900, .4, { vib: 14, vd: .1, k: .8 }); S(b, .06, .2, rr(290, 330), 270, .35, { sh: 3, k: .5 }); })],
    x_echo: [2, .22, () => E(1.6, b => { M(b, 0, 587, [[1, .6, 1.4], [1.5, .4, 1.1], [2, .4, .9], [3.02, .2, .6]], .4); swish(b, 0, .5, 400, 1600, .3); })],
    hop: [5, .2, () => E(.2, b => { const f = rr(420, 520); S(b, 0, .13, f, f * 1.6, .8, { k: 1.2 }); M(b, 0, f * 3, [[1, .3, .04]], .5); })],
    zap: [3, .18, () => E(.24, b => { coin(b, 0, rr(1900, 2300), .5); swish(b, 0, .12, 1500, 3600, .3); })],
    // feet and dodges
    step: [6, .1, () => E(.12, b => { Z(b, 0, .08, 'lp', rr(500, 800), 220, .9, 1); Z(b, .005, .06, 'bp', rr(2000, 3200), 1500, .8, .16, { gr: .2 }); })],
    dash: [5, .24, () => E(.4, b => { swish(b, 0, .3, rr(330, 420), rr(1500, 1900), 1, .8); Z(b, .01, .16, 'bp', 240, 480, 1, .6, { atk: .04, am: 26 }); swish(b, .04, .2, 2100, 4200, .22); })],
    perfect: [2, .28, () => E(1.5, b => { M(b, 0, 1174.7, [[1, .8, 1.1], [1.498, .6, .9], [2, .4, .7], [3, .2, .5]], .3); M(b, .06, 1760, [[1, .6, 1], [2, .3, .6]], .22); swish(b, 0, .24, 700, 4200, .5); S(b, 0, .2, 120, 60, .7); })],
    // getting hurt
    ouchS: [5, .28, () => E(.32, b => { thud(b, 0, rr(82, 96), .9, .2); Z(b, 0, .05, 'bp', 1100, 600, .8, .8); }, 1.4)],
    ouchL: [3, .38, () => E(.75, b => { thud(b, 0, 54, 1.3, .5); splint(b, 0, .5, 6, .08); Z(b, 0, .3, 'lp', 1400, 200, .8, .8); M(b, 0, 233, [[1, .3, .4], [1.06, .3, .4]], .4); }, 2)],
    grunt: [5, .2, () => E(.24, b => V(b, 0, .2, rr(150, 190), rr(100, 120), 'a', 'o', 1, { br: .35, rough: .2, atk: .008 }))],
    block: [3, .28, () => E(.5, b => { M(b, 0, rr(410, 450), [[1, .6, .35], [2.2, .6, .26], [3.6, .4, .16]], .5); thud(b, 0, 110, .6, .14); })],
    heart: [1, .34, () => E(.6, b => { S(b, 0, .2, 66, 42, 1, { k: 1.1, atk: .008 }); S(b, .2, .26, 58, 38, .75, { k: 1.1, atk: .008 }); })],
    fall: [1, .38, () => E(2.4, b => { thud(b, 0, 50, 1.2, .6); thud(b, .3, 62, .6, .25); for (const [m, t] of [[62, 0], [61, .32], [57, .64], [50, .96]]) M(b, t, hz(m), [[1, 1, 1.4], [2, .5, .9], [2.76, .4, .7], [5.4, .15, .3]], .3); }, 1.2)],
    up: [2, .28, () => E(1.7, b => { [50, 57, 62, 66, 69, 74].forEach((m, i) => M(b, i * .06, hz(m), [[1, 1, 1.2], [2, .4, .8], [4, .15, .4]], .32)); swish(b, 0, .6, 300, 2600, .5); })],
    heal: [3, .2, () => E(1.2, b => { [69, 74, 78, 81].forEach((m, i) => S(b, i * .07, .8, hz(m), hz(m), .3, { atk: .03, vib: 5, vd: .006 })); Z(b, 0, .8, 'hp', 5000, 7000, .8, .07, { atk: .2 }); })],
    shield: [2, .26, () => E(1, b => { M(b, 0, 293.7, [[1, .8, .8], [2.01, .6, .7], [3.02, .5, .5], [4.6, .3, .3]], .4); swish(b, 0, .3, 500, 1700, .5); thud(b, 0, 90, .5, .2); })],
    // enemies leaving
    k_flesh: [4, .28, () => E(.45, b => { thud(b, 0, rr(78, 100), .9, .3); Z(b, .01, .2, 'lp', 1300, 260, 1.4, .8); }, 1.5)],
    k_grin: [4, .24, () => E(.6, b => { const f = rr(270, 360); for (let k = 0; k < 4; k++) V(b, k * .1, .1, f * (1 - k * .13), f * (.9 - k * .13), 'e', 'a', .8 - k * .15, { br: .3, atk: .01 }); thud(b, 0, 95, .6, .18); })],
    k_wood: [4, .28, () => E(.55, b => { splint(b, 0, 1, 13, .22); thud(b, 0, 105, .7, .2); })],
    k_pop: [4, .32, () => E(.4, b => { Z(b, 0, .025, 'hp', 900, 1400, .7, 1.6, { k: 1.2 }); S(b, 0, .07, 420, 120, 1); Z(b, .01, .25, 'bp', 1600, 500, .7, .35); })],
    k_seal: [3, .26, () => E(.6, b => { for (const t of [0, .2]) V(b, t, .19, rr(210, 250), 150, 'ae', 'o', .9, { rough: .3, br: .2, atk: .01 }); Z(b, .02, .2, 'lp', 900, 200, 2, .5); })],
    k_tin: [4, .27, () => E(.8, b => { for (let k = 0; k < 7; k++) M(b, pow(k / 7, 1.4) * .42, rr(480, 1600), [[1, .7, .16], [2.3, .7, .13], [3.9, .5, .08]], .6 * (1 - k / 9)); Z(b, 0, .05, 'bp', 1800, 900, .8, .8); })],
    k_horse: [3, .28, () => E(.85, b => { V(b, 0, .6, 620, 330, 'i', 'ae', .7, { br: .25, vib: 13, vd: .11, atk: .02 }); splint(b, .05, .8, 10, .25); thud(b, 0, 82, .7, .22); })],
    k_drum: [3, .32, () => E(.7, b => { S(b, 0, .5, 170, 62, 1.1, { k: 1.2 }); splint(b, .02, .6, 8, .15); Z(b, 0, .3, 'bp', 1800, 700, .7, .5); })],
    k_jack: [4, .27, () => E(.7, b => { boing(b, 0, .6, rr(130, 165), .8); splint(b, 0, .5, 6, .1); })],
    k_car: [3, .33, () => E(.9, b => { Z(b, 0, .4, 'bp', 1100, 300, .7, 1); for (let k = 0; k < 6; k++) M(b, k * .05, rr(170, 700), [[1, .8, .3], [2.4, .8, .2], [4.1, .5, .1]], .5); S(b, 0, .4, 96, 44, .9); S(b, .05, .3, 330, 300, .2, { sh: 4, k: .5 }); }, 1.4)],
    k_moth: [4, .22, () => E(.5, b => { Z(b, 0, .4, 'bp', 1500, 3800, 1, .9, { am: 31, k: .8, atk: .02 }); S(b, 0, .22, 1900, 700, .2, { vib: 40, vd: .1 }); })],
    k_usher: [3, .28, () => E(1, b => { V(b, 0, .8, 104, 62, 'o', 'u', 1.1, { rough: .25, br: .35, atk: .03 }); thud(b, 0, 66, .7, .3); })],
    k_wax: [4, .27, () => E(.5, b => { Z(b, 0, .2, 'lp', 1500, 250, 3, 1); for (let k = 0; k < 5; k++) S(b, .03 + k * .045, .06, rr(240, 420), rr(500, 800), .35); S(b, 0, .12, 150, 70, .8); })],
    k_tongue: [3, .27, () => E(.6, b => { S(b, 0, .4, 300, 1100, .3, { fm: .5, ix: 3, vib: 18, vd: .1 }); Z(b, 0, .3, 'bp', 500, 1900, 3, .8, { am: 24 }); thud(b, .02, 86, .7, .2); })],
    k_glass: [4, .28, () => E(1, b => { glass(b, 0, .9, 30, .45); S(b, 0, .1, 220, 100, .5); })],
    k_elite: [2, .4, () => E(2, b => { thud(b, 0, 46, 1.3, .9); V(b, 0, 1.4, 110, 48, 'a', 'u', .9, { rough: .5, br: .4 }); splint(b, .1, .5, 14, .6); Z(b, 0, 1.2, 'lp', 1600, 120, .8, .7); }, 1.8)],
    // things in the ring
    s_machine: [2, .38, () => E(1.6, b => { thud(b, 0, 56, 1.2, .6); for (let k = 0; k < 13; k++) M(b, pow(k / 13, 1.3) * .8, rr(190, 1300), [[1, .8, .3], [2.31, .8, .2], [3.7, .5, .12]], .5 * (1 - k / 16)); Z(b, .05, 1.2, 'hp', 2600, 3400, .8, .3); }, 1.5)],
    s_wood: [3, .32, () => E(.8, b => { splint(b, 0, 1.1, 20, .35); thud(b, 0, 88, .9, .28); }, 1.2)],
    s_mark: [4, .28, () => E(.5, b => { M(b, 0, rr(1150, 1350), [[1, .8, .4], [1.7, .6, .3], [2.9, .4, .15]], .5); Z(b, 0, .02, 'bp', 2400, 1500, 1, .9); S(b, 0, .08, 260, 120, .6); })],
    s_cage: [2, .32, () => E(1.2, b => { for (let k = 0; k < 9; k++) M(b, k * .05, rr(700, 1900), [[1, .7, .35], [1.6, .6, .25], [2.7, .4, .12]], .4); Z(b, .2, .4, 'bp', 700, 1500, 5, .5); thud(b, 0, 100, .6, .2); })],
    // warnings and landings
    warnC: [3, .2, () => E(.6, b => { S(b, 0, .5, rr(280, 300), 440, .5, { k: .3, atk: .05, vib: 15, vd: .012, sh: 1.6 }); Z(b, 0, .5, 'bp', 700, 1700, 2, .35, { k: .2, atk: .12 }); M(b, 0, 880, [[1, .3, .06]], .5); })],
    warnL: [3, .2, () => E(.6, b => { S(b, 0, .46, rr(400, 430), 610, .42, { k: .3, atk: .03, vib: 22, vd: .016, sh: 1.5 }); swish(b, 0, .45, 900, 2900, .4, 2); M(b, 0, 1240, [[1, .4, .05], [2.3, .2, .03]], .5); })],
    warnR: [2, .24, () => E(.9, b => { S(b, 0, .75, 92, 150, .8, { k: .2, atk: .2, sh: 2 }); Z(b, 0, .75, 'lp', 260, 900, 1.6, .5, { k: .1, atk: .25 }); })],
    warnBig: [2, .28, () => E(1.2, b => { S(b, 0, 1.05, 660, 170, .5, { k: .2, atk: .08, vib: 6, vd: .014 }); S(b, 0, 1.05, 1320, 340, .1, { k: .2, atk: .08 }); Z(b, 0, 1.05, 'bp', 1600, 500, 1.6, .3, { k: -.1, atk: .3 }); })],
    landS: [4, .28, () => E(.42, b => { thud(b, 0, rr(82, 98), 1, .24); Z(b, 0, .12, 'bp', 1300, 500, .8, .6); }, 1.5)],
    landM: [4, .34, () => E(.7, b => { thud(b, 0, rr(60, 70), 1.2, .4); Z(b, 0, .3, 'lp', 1500, 200, .8, .8); splint(b, .01, .3, 5, .1); }, 1.8)],
    landL: [3, .42, () => E(1.4, b => { S(b, 0, 1.1, 100, 32, 1.4, { k: 1 }); Z(b, 0, .8, 'lp', 1900, 110, .8, 1); splint(b, 0, .6, 12, .3); for (let k = 0; k < 12; k++) Z(b, .15 + R() * .8, .03, 'bp', rr(600, 1700), 500, 1.2, .3); }, 2)],
    landLine: [4, .3, () => E(.5, b => { Z(b, 0, .06, 'bp', 2600, 900, .8, 1.1); swish(b, 0, .24, 2400, 500, .8, .8); thud(b, 0, 80, .9, .22); }, 1.4)],
    // enemy moves
    born: [4, .16, () => E(.5, b => { Z(b, 0, .4, 'lp', 700, 240, 1.2, 1, { atk: .08 }); S(b, 0, .3, 130, 260, .25, { atk: .08 }); })],
    puff: [4, .24, () => E(.5, b => { Z(b, 0, .35, 'bp', 900, 350, .7, 1, { atk: .008 }); S(b, 0, .12, 240, 110, .6); })],
    pin: [4, .2, () => E(.34, b => { for (let k = 0; k < 4; k++) swish(b, k * .06, .08, 700, 1300, .7 - k * .13, 1.6); M(b, 0, rr(430, 500), [[1, .4, .05]], .6); })],
    cork: [4, .24, () => E(.24, b => { S(b, 0, .06, 700, 260, .9); Z(b, 0, .03, 'bp', 1800, 1100, 1.2, 1); M(b, 0, 760, [[1, .3, .08], [2.7, .3, .05]], .3); })],
    ball: [3, .26, () => E(.45, b => { S(b, 0, .3, 150, 260, .8, { k: 1, vib: 16, vd: .08 }); V(b, 0, .16, 240, 180, 'ae', 'o', .5, { rough: .2, atk: .01 }); })],
    crank: [3, .24, () => E(.5, b => { for (let k = 0; k < 7; k++) M(b, k * .05, 1300 + (k % 2) * 240, [[1, .7, .03], [2.4, .4, .02]], .7); })],
    honk: [3, .26, () => E(.4, b => { S(b, 0, .3, rr(300, 330), 290, .6, { sh: 4, k: .3, atk: .01 }); S(b, 0, .3, rr(376, 384), 360, .45, { sh: 4, k: .3, atk: .01 }); })],
    drum: [2, .34, () => E(1, b => { for (const [t, a] of [[0, 1], [.15, .6], [.3, .8], [.375, .6], [.45, 1.1]]) { S(b, t, .26, 190, 92, a, { k: 1.3 }); Z(b, t, .04, 'bp', 1600, 700, .8, a * .7); } }, 1.3)],
    // boss voices
    v_wheel: [2, .32, () => E(1.8, b => { for (const m of [50, 57, 62, 65, 68.4, 73.6]) { const f = hz(m); for (let k = 1; k < 6; k++) S(b, 0, 1.6, f * k * .8, f * k * 1.02, .16 / k, { atk: .12, k: .35, vib: 6, vd: .02, ph: R() }); } })],
    v_twins: [2, .28, () => E(1.1, b => { V(b, 0, .6, 440, 620, 'o', 'i', .7, { arc: 1, br: .2 }); V(b, .22, .7, 520, 740, 'a', 'i', .7, { arc: 1, br: .2 }); swish(b, 0, .7, 400, 1700, .5); })],
    v_bigjack: [2, .33, () => E(1.5, b => { for (let k = 0; k < 6; k++) V(b, k * .19, .17, 150 - k * 8, 118 - k * 7, 'a', 'o', 1, { rough: .25, br: .25, atk: .012 }); boing(b, .9, .5, 90, .4); }, 1.4)],
    v_toad: [2, .36, () => E(1.2, b => { V(b, 0, .9, 58, 44, 'o', 'a', 1.4, { rough: .5, br: .15, gate: 17, size: .7 }); S(b, 0, .8, 70, 46, .7, { sh: 3, k: .5, atk: .04 }); }, 1.8)],
    v_claw: [2, .3, () => E(1.3, b => { S(b, 0, 1.1, 68, 180, .6, { sh: 5, k: .2, atk: .12 }); S(b, 0, 1.1, 137, 361, .3, { sh: 4, k: .2, atk: .12 }); for (let k = 0; k < 9; k++) M(b, k * .11, 1500 + k * 60, [[1, .5, .05], [2.7, .3, .03]], .4); M(b, 1.1, 320, [[1, .7, .15], [2.3, .7, .12]], .7); })],
    v_engine: [2, .36, () => E(1.9, b => { for (const [f, a] of [[311, .5], [370, .5], [466, .45], [622, .25]]) for (let k = 1; k < 4; k++) S(b, 0, 1.6, f * k * .97, f * k, a / k * .6, { atk: .09, k: .25, vib: 5, vd: .004, ph: R() }); Z(b, 0, 1.7, 'bp', 1900, 2300, .8, .5, { atk: .08, k: .4 }); })],
    v_organ: [2, .36, () => E(2.1, b => { for (const m of [38, 50, 56, 62, 65, 68, 71, 74]) { const f = hz(m); for (const [k, a] of [[1, 1], [2, .7], [3, .4], [4, .45], [6, .2], [8, .2]]) S(b, 0, 2, f * k, f * k * .997, a * .12, { atk: .03, k: .3, ph: R() }); } Z(b, 0, 1.8, 'bp', 800, 700, .8, .12, { k: .2 }); }, 1.4)],
    v_wax: [2, .28, () => E(1.7, b => { for (const [m, v] of [[62, 'u'], [63, 'o'], [69, 'u'], [74, 'u']]) V(b, rr(0, .1), 1.5, hz(m), hz(m - 1.5), v, 'a', .5, { br: .35, atk: .35, rel: .7, vd: .02 }); })],
    v_mirror: [2, .27, () => E(1.6, b => { for (const f of [1244, 1318, 1865, 2489]) S(b, 0, 1.4, f, f * 1.03, .22, { k: -.1, atk: .5, vib: 7, vd: .006 }); glass(b, .9, .4, 14, .4); })],
    v_owner: [3, .34, () => E(1.7, b => { for (let k = 0; k < 7; k++) V(b, k * .17, .15, 122 - (k % 3) * 9, 96 - k * 3, 'a', 'o', 1 - k * .07, { br: .3, rough: .18, atk: .014, size: .92 }); thud(b, 0, 60, .5, .4); verb(b, [.07, .14, .23], .35); }, 1.3)],
    v_any: [3, .34, () => E(1.4, b => { V(b, 0, 1.2, 82, 58, 'o', 'a', 1.2, { rough: .45, br: .35, atk: .05, size: .8 }); S(b, 0, 1, 62, 40, .6, { sh: 2, atk: .05 }); }, 1.6)],
    // boss moves
    m_gears: [2, .3, () => E(1.1, b => { for (let k = 0; k < 10; k++) M(b, k * .1 * (1 - k * .02), rr(300, 420), [[1, .7, .08], [2.4, .7, .06], [4.2, .4, .04]], .7); S(b, 0, 1, 55, 110, .6, { sh: 3, k: .1, atk: .2 }); })],
    m_neigh: [2, .3, () => E(1, b => { V(b, 0, .8, 540, 860, 'i', 'ae', .9, { arc: 1, br: .3, vib: 12, vd: .12, atk: .04 }); for (let k = 0; k < 5; k++) M(b, .3 + k * .1, rr(520, 640), [[1, .7, .06], [2.2, .4, .04]], .6); })],
    m_wave: [2, .32, () => E(1.2, b => { S(b, 0, 1, 130, 40, 1, { atk: .02 }); Z(b, 0, 1, 'lp', 300, 1400, 1, .8, { atk: .3, k: .7 }); }, 1.4)],
    m_rope: [2, .24, () => E(.9, b => { for (let k = 0; k < 9; k++) S(b, k * .035, .05, rr(300, 420), rr(240, 300), .35, { sh: 3 }); swish(b, .25, .55, 260, 1700, 1, .9); })],
    m_spring: [2, .3, () => E(1, b => { boing(b, 0, .8, 84, 1); for (let k = 0; k < 5; k++) M(b, k * .035, 1200, [[1, .5, .03]], .5); })],
    m_leap: [2, .32, () => E(.9, b => { thud(b, 0, 70, 1, .3); swish(b, .02, .7, 180, 1500, 1, .8); S(b, .02, .6, 110, 420, .35, { atk: .05 }); })],
    m_heave: [2, .34, () => E(.8, b => { V(b, 0, .35, 86, 64, 'a', 'o', 1.1, { rough: .4, br: .3, size: .8 }); swish(b, .15, .5, 160, 760, 1.2, .8); M(b, .5, 420, [[1, .4, .3], [2.7, .3, .2]], .3); }, 1.4)],
    m_motor: [2, .28, () => E(1.2, b => { S(b, 0, 1.1, 70, 128, .8, { sh: 5, k: .15, atk: .1, vib: 24, vd: .04 }); for (let k = 0; k < 12; k++) M(b, k * .08, rr(2400, 4000), [[1, .4, .04]], .3); })],
    m_whistle: [2, .32, () => E(1.3, b => { for (const t of [0, .5]) for (const [f, a] of [[523, .5], [622, .5], [740, .4]]) for (let k = 1; k < 4; k++) S(b, t, t ? .75 : .36, f * k * .98, f * k, a / k * .5, { atk: .05, k: .3, ph: R() }); Z(b, 0, 1.2, 'bp', 2300, 2600, 1, .35, { k: .2, atk: .06 }); })],
    m_chug: [2, .3, () => E(1.4, b => { for (let k = 0; k < 7; k++) { Z(b, k * .19, .15, 'bp', 700, 380, .8, 1, { atk: .015 }); M(b, k * .19, 260, [[1, .4, .06], [2.6, .3, .04]], .5); } })],
    m_steam: [2, .28, () => E(1.6, b => { Z(b, 0, 1.5, 'hp', 2200, 3400, .8, .8, { atk: .06, k: .6 }); Z(b, 0, 1.3, 'bp', 1200, 800, .8, .4, { atk: .1, k: .6 }); })],
    m_cluster: [3, .32, () => E(1.2, b => { const r0 = [50, 53, 56][floor(R() * 3)]; for (const m of [r0, r0 + 6, r0 + 12, r0 + 13, r0 + 18]) for (const [k, a] of [[1, 1], [2, .7], [4, .4], [6, .2]]) S(b, 0, 1.1, hz(m) * k, hz(m) * k, a * .18, { atk: .02, k: .5, ph: R() }); }, 1.3)],
    m_ghost: [2, .28, () => E(1.6, b => { for (const m of [57, 62, 65, 68]) V(b, rr(0, .2), 1.3, hz(m) * .94, hz(m) * 1.05, 'u', 'a', .5, { br: .45, atk: .3, rel: .6, arc: 1 }); })],
    m_melt: [2, .28, () => E(1.1, b => { for (let k = 0; k < 15; k++) S(b, rr(0, .9), rr(.05, .12), rr(150, 330), rr(380, 760), .45, { atk: .008 }); Z(b, 0, 1, 'lp', 500, 260, 2.4, .7, { atk: .2, k: .5 }); })],
    m_ignite: [2, .28, () => E(.9, b => { for (let k = 0; k < 5; k++) Z(b, k * .07, .3, 'lp', 900, 300, 1, .7, { atk: .015 }); fire(b, .1, .7, .7, .1); })],
    m_ring: [2, .26, () => E(1.4, b => { for (const f of [932, 1396, 1975, 2637]) S(b, 0, 1.3, f, f * 1.01, .3, { atk: .25, k: .4, vib: 6, vd: .004 }); swish(b, 0, .8, 1500, 5200, .3, 2); })],
    m_warp: [1, .32, () => E(1.7, b => { S(b, 0, 1.5, 720, 90, .6, { k: .3, atk: .06, vib: 5, vd: .1, sh: 1.5 }); S(b, 0, 1.5, 90, 720, .3, { k: .1, atk: .5, vib: 6, vd: .1 }); glass(b, 0, .3, 10, .6); })],
    m_roll: [3, .34, () => E(1.7, b => { Z(b, 0, 1.6, 'lp', 240, 420, 1.6, 1.2, { atk: .3, k: .4, am: 11 }); for (let k = 0; k < 13; k++) splint(b, k * .115, .3, 2, .03); S(b, 0, 1.4, 48, 60, .7, { atk: .3, k: .4 }); }, 1.3)],
    m_bell: [2, .26, () => E(1.1, b => { for (const t of [0, .13, .26, .39]) M(b, t, 1960, [[1, .8, .4], [1.34, .7, .4], [2.7, .4, .2]], .4); swish(b, .2, .7, 300, 1300, .5); })],
    m_switch: [1, .32, () => E(1.1, b => { Z(b, 0, .03, 'bp', 1700, 900, 1, 1.2); M(b, 0, 260, [[1, .7, .3], [2.4, .6, .2]], .7); S(b, .05, 1, 118, 121, .3, { sh: 4, k: .6, atk: .03 }); thud(b, 0, 64, .8, .4); })],
    m_crate: [2, .36, () => E(1, b => { splint(b, 0, .8, 14, .2); thud(b, .02, 66, 1.1, .4); for (let k = 0; k < 8; k++) M(b, .25 + k * .05, rr(1700, 3200), [[1, .4, .08], [1.7, .3, .06]], .35); })],
    mad: [1, .42, () => E(2.6, b => { V(b, 0, 2, 96, 176, 'o', 'a', 1.2, { rough: .55, br: .35, arc: 1, atk: .1, rel: .9, size: .85 }); V(b, 0, 2, 49, 80, 'u', 'a', 1.1, { rough: .7, br: .4, arc: 1, atk: .1, rel: .9, size: .75 }); thud(b, 0, 46, 1.4, .9); for (const m of [38, 44, 50, 51]) S(b, .02, 2, hz(m), hz(m), .3, { sh: 4, atk: .05, k: .5 }); verb(b, [.07, .15], .25); }, 1.8)],
    down: [1, .46, () => E(4, b => { S(b, 0, 3, 110, 24, 1.5, { k: .8 }); Z(b, 0, 2.6, 'lp', 2600, 80, .8, 1.2); splint(b, .1, .6, 40, 1.6); for (let k = 0; k < 14; k++) M(b, .15 + R() * 1.8, rr(160, 900), [[1, .6, .4], [2.3, .6, .3], [3.8, .3, .2]], .3); V(b, 0, 2.2, 150, 42, 'a', 'u', .9, { rough: .5, br: .4 }); verb(b, [.09, .17, .29], .3); }, 1.9)],
    tired: [2, .3, () => E(1.7, b => { S(b, 0, 1.1, 420, 60, .7, { sh: 2, k: .4, atk: .02, vib: 9, vd: .05 }); Z(b, .1, 1.1, 'bp', 1500, 300, 1, .5, { k: .5, atk: .05 }); [86, 90, 93, 90, 86].forEach((m, i) => M(b, .55 + i * .13, hz(m), [[1, 1, .4], [3, .2, .1]], .2)); })],
    gong: [1, .4, () => E(3, b => { M(b, 0, 293.7, [[1, 1, 2.8], [2.01, .8, 2.3], [2.98, .6, 1.8], [4.2, .5, 1.4], [5.4, .35, 1], [.5, .6, 2.8]], .6); thud(b, 0, 70, .9, .3); Z(b, 0, .02, 'bp', 3000, 2000, 1, .9); })],
    gulp: [3, .3, () => E(.6, b => { S(b, 0, .16, 260, 110, 1, { atk: .01 }); S(b, .16, .14, 130, 330, .7, { atk: .01 }); Z(b, 0, .3, 'lp', 900, 250, 3, .7); thud(b, .02, 80, .5, .2); })],
    m_clock: [2, .3, () => E(1.2, b => { for (let k = 0; k < 6; k++) M(b, k * .18, k % 2 ? 1150 : 1420, [[1, 1, .06], [2.4, .6, .04]], .8); M(b, 0, 196, [[1, .7, 1], [2.4, .5, .7], [3.9, .3, .5]], .5); })],
    // rewards and signals
    pickup: [2, .22, () => E(.6, b => { M(b, 0, 1174.7, [[1, 1, .4], [2, .3, .25], [3, .2, .15]], .5); Z(b, 0, .05, 'bp', 3800, 2600, 1, .3); })],
    coin: [4, .15, () => E(.45, b => { coin(b, 0, rr(2000, 2500), .6); coin(b, .05, rr(2300, 2900), .4); })],
    bonus: [1, .28, () => E(1.6, b => { [74, 78, 81, 86].forEach((m, i) => M(b, i * .085, hz(m), [[1, 1, .9], [4, .25, .4], [2, .2, .6]], .35)); coin(b, .36, 2349, .16); })],
    gate: [1, .24, () => E(.7, b => { M(b, 0, 880, [[1, 1, .5], [2.76, .4, .2], [5.4, .2, .1]], .5); M(b, .07, 1174.7, [[1, .8, .5], [2.76, .3, .2]], .4); })],
    doors: [1, .34, () => E(2, b => { for (let k = 0; k < 8; k++) M(b, k * .03, rr(1500, 2600), [[1, .3, .05]], .4); thud(b, .24, 60, 1, .5); Z(b, .22, 1.2, 'bp', 280, 620, 3, .5, { atk: .2, k: .6 }); swish(b, .3, 1.1, 260, 900, .6, .7); M(b, .3, 293.7, [[1, .6, 1.6], [2, .5, 1.3], [3, .3, 1], [4.2, .3, .7]], .4); })],
    hunt: [1, .42, () => E(3.6, b => { thud(b, 0, 40, 1.4, 1.2); for (const m of [38, 39, 45, 51]) { const f = hz(m); for (let k = 1; k < 7; k++) S(b, .02, 3, f * k, f * k * .985, .3 / k, { atk: .08 + k * .02, k: .5, ph: R() }); } M(b, .1, 98, [[1, .8, 3], [2.4, .6, 2.4], [3.9, .4, 1.6], [5.3, .3, 1]], .6); V(b, .4, 2.4, 72, 52, 'u', 'o', .7, { br: .6, rough: .4, atk: .8, rel: 1 }); }, 1.5)],
    thief: [1, .26, () => E(1, b => { [86, 85, 84, 83].forEach((m, i) => M(b, i * .08, hz(m), [[1, 1, .12], [3, .4, .06]], .6)); for (let k = 0; k < 5; k++) coin(b, .3 + k * .06, rr(1900, 3000), .2); })],
    return: [1, .3, () => E(1.6, b => { Z(b, 0, .1, 'bp', 2400, 1300, 1, .7); [62, 69, 74, 81].forEach((m, i) => M(b, .08 + i * .06, hz(m), [[1, 1, 1.2], [2, .4, .8]], .4)); thud(b, .05, 60, .8, .3); })],
    swap: [4, .24, () => E(.4, b => { swish(b, 0, .26, 260, 900, 1, .9); M(b, .2, rr(290, 340), [[1, .5, .07], [2.3, .4, .05]], .6); })],
    yes: [1, .28, () => E(1.4, b => [62, 66, 69, 74].forEach((m, i) => { for (let k = 1; k < 5; k++) S(b, i * .09, i === 3 ? .9 : .2, hz(m) * k, hz(m) * k, .3 / k, { atk: .012, k: .7 }); })) ],
    no: [1, .28, () => E(1.2, b => [58, 57, 56, 50].forEach((m, i) => { for (let k = 1; k < 6; k++) S(b, i * .17, i === 3 ? .5 : .17, hz(m) * k, hz(m - (i === 3 ? 1.5 : 0)) * k, .3 / pow(k, .8), { atk: .02, k: .4, vib: 6, vd: i === 3 ? .02 : 0 }); }))],
    cannon: [1, .46, () => E(2, b => { S(b, 0, 1.4, 130, 30, 1.5); Z(b, 0, .04, 'hp', 1200, 1200, .7, 1.4); Z(b, 0, 1.3, 'lp', 3000, 120, .8, 1.2); S(b, .1, 1.5, 420, 1300, .16, { atk: .2, k: .3 }); }, 2)],
    // the audience
    gasp: [3, .2, () => crowd(1.1, 16, b => { const f = rr(170, 340); V(b, rr(0, .1), rr(.45, .8), f * .9, f * 1.25, 'a', 'o', rr(.3, .8), { br: .75, atk: .12, rel: .3 }); })],
    ooh: [3, .18, () => crowd(1.5, 16, b => { const f = rr(150, 330); V(b, rr(0, .16), rr(.8, 1.2), f, f * 1.35, 'u', 'o', rr(.3, .8), { arc: 1, br: .35, atk: .2, rel: .5 }); })],
    aww: [2, .2, () => crowd(1.9, 16, b => { const f = rr(160, 320); V(b, rr(0, .2), rr(1, 1.5), f * 1.15, f * .75, 'a', 'o', rr(.3, .8), { br: .35, atk: .15, rel: .7 }); })],
    cheer: [3, .24, () => crowd(2.6, 26, b => { const f = rr(190, 440); V(b, rr(0, .5), rr(1.1, 1.9), f, f * rr(1.2, 1.6), rr(0, 1) < .5 ? 'e' : 'a', 'a', rr(.3, .8), { arc: 1, br: .4, rough: .12, atk: .12, rel: .8 }); })],
    clapS: [3, .18, () => claps(1.9, 150)], clapL: [1, .24, () => claps(4.2, 760)],
    laugh: [2, .17, () => crowd(1.5, 9, b => { const f = rr(190, 380), t = rr(0, .3), n = 5 + floor(R() * 3), g = rr(.12, .16); for (let k = 0; k < n; k++) V(b, t + k * g, .1, f * (1.1 - k * .05), f * (1 - k * .05), 'a', 'ae', rr(.4, .8) * (1 - k / 9), { br: .4, atk: .01 }); })],
  };
  // the tent as a room: early echoes, then a tail that loses its top first
  function hall() { const n = floor(2.5 * sr), out = [0, 1].map(() => new Float32Array(n)); out.forEach((b, c) => { let z = 0, z2 = 0; for (let i = floor(.018 * sr); i < n; i++) { const t = i / sr, u = .55 * exp(-t * 7) + .045, x = (R() * 2 - 1); z += u * (x - z); z2 += .02 * (z - z2); b[i] = (z - z2) * exp(-t * 2.7) * min(1, (t - .018) / .03) / Math.sqrt(u); } for (let k = 0; k < 9; k++) { const i = floor((.011 + k * .0083 + (c ? .0031 : 0) + R() * .004) * sr); b[i] += (k % 2 ? -1 : 1) * 1.6 * pow(.8, k); } let e = 0; for (const x of b) e += x * x; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) b[i] *= g; for (let i = 0; i < 800; i++) b[n - 1 - i] *= i / 800; }); return { ch: out }; }

  // dark sounds are kept at half the sample rate: half the memory, nothing audible lost
  const FIR = Array.from({ length: 31 }, (_, i) => { const x = i - 15, w = .54 + .46 * cos(PI * x / 15.5); return w * (x ? sin(PI * .4 * x) / (PI * x) : .4); });
  function thin(o) {
    let e = 0, h = 0; for (const b of o.ch) { let z = 0, y = 0; const k = 1 - exp(-TAU * 5000 / sr); for (let i = 0; i < b.length; i++) { z += k * (b[i] - z); const u = b[i] - z; y += k * (u - y); const v = u - y; e += b[i] * b[i]; h += v * v; } }
    if (h > e * .0009) return o; o.rate = sr / 2; o.ch = o.ch.map(b => { const n = b.length >> 1, q = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < 31; j++) { const x = i * 2 + j - 15; if (x >= 0 && x < b.length) v += b[x] * FIR[j]; } q[i] = v; } return q; }); return o;
  }

  /* ---- the work list, most urgent first ---- */
  const jobs = [], id = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; }, job = (key, fn) => jobs.push([key, () => { sd[0] = id(key) || 1; for (let i = 0; i < 9; i++) R(); const o = fn(); return key === 'hall' ? o : thin(o); }]);
  const tone = n => { const [lo, hi, st, fn] = TONES[n]; for (let m = lo; m <= hi; m += st) job(n + ':' + m, () => fn(m)); }, drum = n => { for (let v = 0; v < DRUMS[n][0]; v++) job('~' + n + ':' + v, DRUMS[n][1]); };
  const fx = n => { const [c, , fn] = FXS[n]; for (let v = 0; v < c; v++) job('!' + n + ':' + v, () => { const x = fn(); return { ch: even(Array.isArray(x) ? x : [x]) }; }); };
  job('hall', hall); ['hover', 'click', 'buy', 'deny', 'prize', 'open'].forEach(fx); ['box', 'cel', 'chime', 'pizz', 'flute', 'reed', 'str'].forEach(tone); ['brush', 'tap', 'tri', 'wood'].forEach(drum); ['tuba', 'celli', 'choir', 'timp'].forEach(tone);
  Object.keys(FXS).forEach(n => { if (!jobs.some(j => j[0] === '!' + n + ':0')) fx(n); }); ['organ', 'xyl', 'brass', 'saw'].forEach(tone); Object.keys(DRUMS).forEach(n => { if (!jobs.some(j => j[0] === '~' + n + ':0')) drum(n); });
  const info = { tones: {}, drums: {}, fx: {} }; for (const k in TONES) info.tones[k] = TONES[k].slice(0, 3); for (const k in DRUMS) info.drums[k] = DRUMS[k][0]; for (const k in FXS) info.fx[k] = FXS[k].slice(0, 2);
  return { jobs, info };
}

/* ================= 2. the score ================= */
/* Notes: "a4:1 bb4 f5:2" are pitch and beats, a missing length repeats the last one, | ends a bar, r rests.
   A part plays the melody (m), a harmony under it (h), or a pattern of steps: b bass, f fifth, c whole chord, 0-9 chord tones upward from `lo`, - hold, . rest. Several patterns take turns by bar.
   at: danger where the part enters. to: danger where it steps back. on: scenes it plays in. */
const N = (i, w, lo, v, o = {}) => ({ i, w, lo, v, ...o }), D = (d, w, v, o = {}) => ({ d, w, v, ...o });
const SCORE = {
  // The motif of the whole game: the fifth, its dark neighbour, the fifth again, then a leap up a sixth that sinks home.
  title: { bpm: 94, beats: 3, key: 62, sec: {
    A: ['Dm | Dm/F | A7/E | Dm | Gm | Gm/Bb | A7 | Dm', 'a4:1 bb4 a4 | f5:2 e5:1 | c#5:2 e5:1 | d5:3 | d5:1 eb5 d5 | bb5:2 a5:1 | g5:1 e5 c#5 | d5:3'],
    B: ['Bb | F/A | Gm | Dm/F | Eb | Gm/D | A7/C# | Dm', 'd5:1 f5 bb5 | a5:2 g5:1 | g5:1 f5 g5 | a5:3 | g5:1 bb5 g5 | d5:2 bb4:1 | a4:1 c#5 e5 | d5:3'],
    C: ['F | F/A | Bb | C7 | Am | Dm | Gm7 | C7', 'c5:1 d5 c5 | a5:2 g5:1 | f5:1 d5 f5 | e5:3 | e5:1 f5 e5 | a5:2 f5:1 | d5:1 g5 f5 | e5:2 c5:1'],
    D: ['F | D7/F# | Gm | Bbm/Db | Dm/A | Em7b5 | A7 | A7', 'c5:1 d5 c5 | a5:1 f#5 a5 | bb5:2 a5:1 | f5:2 db5:1 | d5:1 f5 a5 | g5:2 e5:1 | c#5:1 d5 e5 | a4:3'] },
    form: 'Aa Ab Bb Cc Dc Ad Bd', parts: [
      N('box', 'm', 12, .5, { on: 'ad' }), N('cel', '0 2 1', 62, .16, { on: 'ab' }), N('flute', 'm', 0, .3, { on: 'b' }), N('box', 'm', 12, .22, { on: 'bc' }), N('str', 'm', 0, .3, { on: 'c' }), N('choir', 'm', 0, .26, { on: 'd' }), N('flute', 'h', 0, .16, { on: 'd' }), N('str', 'm', 12, .14, { on: 'd' }),
      N('pizz', 'b . .', 38, .5, { on: 'bcd' }), N('reed', '. c c', 57, .1, { on: 'bcd', len: .5 }), N('str', 'c - -', 55, .1, { on: 'bcd' }), N('celli', 'b - -', 36, .26, { on: 'cd' }), N('choir', 'c - -', 53, .1, { on: 'c' }), N('tuba', 'b . .', 34, .3, { on: 'd' }), N('chime', ['b - -', '. . .', '. . .', '. . .'], 60, .1, { on: 'ad' }),
      D('brush', '.oo', .16, { on: 'cd' }), D('tri', ['x..', '...', '...', '...'], .16, { on: 'bcd' }), D('timp', ['...', '...', '...', '...', '...', '...', '...', 'o.g'], .3, { on: 'd', pitch: 1 }) ] },

  menu: { bpm: 100, beats: 4, key: 67, sec: {
    A: ['Gm | Cm/G | D7/F# | Gm | Eb | Cm | A7/C# | D7', 'd5:1.5 eb5:.5 d5:1 g5:1 | g5:1.5 f5:.5 eb5:1 c5 | d5:1.5 c5:.5 a4:1 f#4 | g4:2 r:1 d5:1 | eb5:1.5 d5:.5 eb5:1 g5 | c5:1.5 d5:.5 eb5:2 | a4:1 c#5 e5 g5 | f#5:2 r:2'],
    B: ['Bb | F7/A | Gm | D7 | Eb | Bb/D | Cm | D7', 'f5:1 d5:.5 f5 bb5:2 | a5:1.5 g5:.5 f5:2 | g5:1 d5:.5 g5 bb5:1 a5 | f#5:2 a5:1 r | g5:1.5 f5:.5 eb5:2 | d5:1.5 eb5:.5 f5:2 | eb5:1 c5 g4 c5 | d5:2 a4:1 f#4'],
    C: ['Cm | Gm/Bb | Ab | Gm | Cm7 | F7 | Bb | D7', 'c5:.5 d5 eb5:1 g5:2 | d5:.5 eb5 d5:1 bb4:2 | c5:.5 eb5 ab5:2 g5:1 | g5:1 d5 bb4 g4 | eb5:1 c5 g5 eb5 | a4:1 c5 f5 eb5 | d5:2 f5:2 | f#5:1 d5 c5 a4'] },
    form: 'Aa Ab Bb Cc Ac Ba Cb', parts: [
      N('pizz', 'm', 0, .42, { on: 'a' }), N('cel', 'm', 12, .24, { on: 'bc' }), N('flute', 'm', 0, .2, { on: 'b' }), N('reed', 'm', 0, .2, { on: 'c' }), N('box', '. . 2 . 1 . 3 .', 74, .12, { on: 'ac' }),
      N('pizz', 'b . . f b . f .', 38, .46), N('reed', '. . c . . . c .', 55, .08, { on: 'bc', len: .5 }), N('str', 'c - - -', 55, .08, { on: 'bc' }), N('celli', 'b - - -', 36, .16, { on: 'c' }),
      D('tap', 'o..go.o.', .12), D('brush', '.o.o', .13, { on: 'bc' }), D('wood', ['........', '.....o.g'], .08, { on: 'ac' }) ] },

  tent0: { bpm: 126, beats: 4, key: 60, sec: {
    A: ['Cm | Cm/Eb | G7/D | Cm | Fm | Cm/G | D7 | G7', 'g4:1 ab4:.5 g4 eb5:1 d5 | c5:1 eb5:.5 c5 g4:2 | g4:1 ab4:.5 g4 f5:1 d5 | eb5:1 d5:.5 b4 c5:2 | c5:1 db5:.5 c5 ab5:1 f5 | g5:1 f5:.5 eb5 c5:2 | d5:1 f#5 a5 c6 | b5:1 g5:.5 f5 d5:1 r'],
    E: ['Cm | Cm/Eb | G7/D | Cm | Ab | Db | G7 | Cm', 'g4:1 ab4:.5 g4 eb5:1 d5 | c5:1 eb5:.5 c5 g4:2 | g4:1 ab4:.5 g4 f5:1 d5 | eb5:1 d5:.5 b4 c5:2 | c5:1 eb5:.5 c5 ab5:2 | f5:1 ab5:.5 f5 db5:2 | b4:1 d5 g5 f5 | eb5:.5 d5 c5 d5 c5:2'],
    B: ['Eb | Eb | Bb7/F | Bb7 | Bb7 | Bb7/D | Eb | G7', 'bb4:.5 c5 bb4:1 g5:1.5 f5:.5 | eb5:1 g5 bb5:2 | ab5:1.5 g5:.5 f5:1 d5 | bb4:1 d5 f5:2 | bb4:.5 c5 bb4:1 ab5:1.5 g5:.5 | f5:1 d5 ab5 f5 | g5:1.5 f5:.5 eb5:2 | d5:1 f5:.5 d5 b4:2'],
    C: ['Cm | Bb | Ab | G | Cm | Bbm | Ab7 | G7', 'c5:.5 eb5 d5 c5 g5:1 eb5 | bb4:.5 d5 c5 bb4 f5:1 d5 | ab4:.5 c5 bb4 ab4 eb5:1 c5 | g4:.5 b4 a4 g4 d5:1 b4 | c5:.5 eb5 d5 c5 g5:1 c6 | bb5:1 f5 db5 f5 | gb5:1 eb5 c5 eb5 | d5:1 f5 b4:2'],
    D: ['Cm | Cm | Db | Cm | Fm | Fm | Db | G7', 'r:1 g5:.5 ab5 g5:1 r | r:1 eb5:.5 f5 eb5:1 r | r:1 f5:.5 gb5 f5:1 db5 | eb5:2 r | r:1 c5:.5 db5 c5:1 ab4 | c5:2 r | f5:1 db5 ab4 f4 | g4:1 b4 d5 f5'] },
    form: 'Aa Ea Bb Bc Cd De Ac Ed', parts: [
      N('flute', 'm', 0, .27, { on: 'abce' }), N('str', 'm', 0, .26, { on: 'd' }), N('organ', 'm', 0, .26, { at: .3, on: 'acd' }), N('organ', 'h', 0, .15, { at: .55, on: 'bcd' }), N('box', 'm', 12, .2, { on: 'be' }), N('xyl', '0 1 2 3 2 1 2 1', 72, .13, { at: .4, on: 'bcd' }), N('xyl', '. 2 . 1 . 3 . 1', 67, .14, { on: 'e' }),
      N('tuba', 'b . f .', 31, .4, { len: .7 }), N('reed', '. c . c', 55, .15, { len: .45 }), N('pizz', 'b . f .', 43, .3, { on: 'abe' }), N('celli', 'b b b b b f b f', 36, .3, { at: .48, len: .7 }), N('str', 'c - - -', 58, .12, { at: .36 }), N('choir', 'c - - -', 55, .17, { at: .74 }), N('brass', ['c . . c . . . .', 'c . . . . . c c'], 50, .15, { at: .66, len: .7 }),
      D('gran', 'x.o.', .36, { at: .12 }), D('brush', '.o.o', .14, { to: .5 }), D('snare', ['g.xg.gx.', 'g.xg.gxg', 'g.xg.gx.', 'g.xgggxx'], .17, { at: .34 }), D('hat', 'x.o.x.o.', .07, { at: .5 }), D('taiko', ['x..x..x.', 'x..x..xo'], .3, { at: .66 }), D('crash', ['x...', '....', '....', '....', '....', '....', '....', '....'], .16, { at: .5 }), D('timp', ['....', '....', '....', '....', '....', '....', '....', 'o.xx'], .3, { at: .3, pitch: 1 }) ] },

  tent1: { bpm: 112, beats: 4, key: 64, sec: {
    A: ['Em | Em | C | B7 | Em | G/D | C | B7', 'b4:1.5 c5:.5 b4:2 | g5:2 f#5:1 e5 | e5:1.5 g5:.5 e5:2 | d#5:3 r:1 | b4:1.5 c5:.5 b4:2 | b5:2 a5:1 g5 | g5:1 e5 c5 e5 | f#5:2 d#5'],
    B: ['Am | Em/G | F#m7b5 | B7 | Am | C | F | B7', 'c5:1 e5 a5:2 | g5:1.5 f#5:.5 e5:2 | a4:1 c5 e5:2 | d#5:1 f#5 a5:2 | c5:1 e5 a5 c6 | g5:1.5 e5:.5 c5:2 | a5:1.5 g5:.5 f5:1 c5 | b4:2 d#5:1 f#5'],
    C: ['Em | Cm | Em | Cm | Am | Fm | B7 | B7', 'e5:.5 g5 b5 g5 e5:1 r | eb5:.5 g5 c6 g5 eb5:1 r | e5:.5 g5 b5 g5 e6:1 b5 | eb5:.5 g5 c6 g5 g5:2 | c6:1 a5 e5:2 | c6:1 ab5 f5:2 | b5:1 a5 f#5 d#5 | b4:4'] },
    form: 'Aa Ab Bb Cc Ad Bd Ce', parts: [
      N('reed', 'm', 0, .24, { on: 'ab' }), N('brass', 'm', 0, .22, { at: .34, on: 'bd' }), N('organ', 'm', 0, .24, { on: 'd' }), N('cel', 'm', 12, .24, { on: 'ce' }), N('xyl', 'm', 12, .13, { at: .4, on: 'cde' }), N('organ', 'h', 0, .14, { at: .56, on: 'bd' }),
      N('pizz', ['b . 1 b . 1 b .', 'b . 1 b . 2 . 1'], 40, .36), N('celli', ['b b . b b . b b', 'b b . b f . b f'], 36, .28, { at: .22, len: .75 }), N('tuba', 'b - . b', 28, .32, { at: .42 }), N('str', 'c - - -', 55, .11, { at: .12 }), N('str', '2 3 2 1 2 3 2 1 2 3 2 1 2 3 2 1', 64, .1, { at: .6, len: .8 }), N('choir', 'c - - -', 52, .17, { at: .72 }), N('brass', ['c . . . . . c .', 'c . . c . . c .'], 48, .14, { at: .66, len: .6 }), N('cel', '0 . . 2 . . 1 .', 76, .1, { to: .6, on: 'abde' }),
      D('tock', 'x.g.o.g.x.g.o.g.', .06), D('anvil', ['....x...', '....x..o'], .09, { at: .16 }), D('clank', ['..o.....', '..o....g', '..o.....', '..o..g.g'], .13, { at: .3 }), D('gran', 'x..o', .34, { at: .2 }), D('taiko', ['x..x..x.', 'x..x..x.', 'x..x..x.', 'x.oxx.xo'], .3, { at: .5 }), D('snare', '..x...x.', .16, { at: .56 }), D('chain', ['x...', '....'], .08, { at: .1 }), D('hat', 'ogxgogxgogxgogxg', .05, { at: .62 }), D('crash', ['x...', '....', '....', '....', '....', '....', '....', '....'], .15, { at: .56 }) ] },

  tent2: { bpm: 184, beats: 6, key: 66, sec: {
    A: ['F#m | D | Bm | C#7 | F#m | D | G | C#7', 'c#5:2 d5:1 c#5:3 | a5:3 f#5 | b4:2 c#5:1 d5:3 | c#5:3 f5 | c#5:2 d5:1 c#5:3 | d5:1 f#5 a5 d6:3 | b5:2 a5:1 g5:3 | g#5:3 f5'],
    B: ['A | E/G# | F#m | C# | D | Bm | Em/G | C#7', 'e5:2 f#5:1 e5:3 | b5:3 g#5 | a5:2 g#5:1 f#5:3 | f5:3 c#5 | d5:2 e5:1 f#5:3 | d5:2 c#5:1 b4:3 | b4:1 e5 g5 b5:3 | g#5:2 f5:1 c#5:3'],
    C: ['F#m | Dm | F#m | Dm | Bm | Gm | C#7 | C#7', 'a5:3 c#5 | a5:3 d5 | c#6:3 a5 | d6:3 a5 | b5:2 f#5:1 d5:3 | bb5:2 g5:1 d5:3 | g#5:3 b5 | f5:6'] },
    form: 'Aa Ab Bb Cc Bd Ad Ce', parts: [
      N('saw', 'm', 0, .26, { on: 'ae' }), N('choir', 'm', 0, .28, { on: 'bd' }), N('cel', 'm', 12, .2, { on: 'bc' }), N('str', 'm', 0, .26, { on: 'cd' }), N('organ', 'm', 0, .2, { at: .5, on: 'bcd' }), N('organ', 'h', 0, .12, { at: .62, on: 'cd' }),
      N('box', ['0 . 2 . 1 .', '0 . 2 1 . 3'], 76, .13), N('pizz', 'b . . f . .', 40, .4), N('celli', 'b - - - - -', 33, .22, { at: .1 }), N('celli', 'b . b b . b', 36, .3, { at: .42, len: .8 }), N('tuba', 'b . . . . .', 30, .32, { at: .3 }), N('choir', 'c - - - - -', 53, .13), N('str', '0 1 2 3 2 1', 60, .14, { at: .36, len: .9 }), N('str', 'c - - - - -', 60, .1, { at: .58 }), N('brass', 'c . . . . c', 47, .15, { at: .7, len: .8 }), N('chime', ['b - - - - -', '. . . . . .', '. . . . . .', '. . . . . .'], 57, .13),
      D('brush', '..o..o', .11, { to: .6 }), D('gran', ['x.....', 'x..o..'], .36, { at: .22 }), D('taiko', ['x..o.o', 'x..xoo'], .3, { at: .46 }), D('snare', ['...x..', '...x.g'], .16, { at: .6 }), D('tap', 'xgoxgo', .09, { at: .34 }), D('chain', ['x.....', '......', '......', '......'], .08), D('crash', ['x.....', '......', '......', '......', '......', '......', '......', '......'], .14, { at: .54 }) ] },

  boss: { bpm: 174, beats: 3, key: 62, sec: {
    A: ['Dm | Dm | Bb | Bb | Gm | Gm | A7 | A7 | Dm | Dm | F | F | Eb | Eb | A7 | A7', 'a4:1 bb4 a4 | f5:3 | d5:1 f5 bb5 | bb5:2 a5:1 | g5:1 a5 g5 | d5:3 | e5:1 g5 c#5 | e5:3 | d5:1 e5 f5 | a5:3 | c6:1 a5 f5 | c6:2 a5:1 | bb5:1 g5 eb5 | g5:2 bb5:1 | a5:1 g5 e5 | c#5:3'],
    B: ['Gm | Gm/Bb | Dm/A | Dm | Em7b5 | A7 | Dm | D7 | Gm | C7 | F | Bb | Em7b5 | A7 | Dm | A7', 'd5:2 g5:1 | bb5:2 g5:1 | a5:2 f5:1 | d5:3 | bb4:1 d5 e5 | g5:1 e5 c#5 | f5:2 e5:1 | d5:1 f#5 a5 | bb5:2 a5:1 | g5:1 e5 c5 | a5:2 g5:1 | f5:1 d5 bb4 | g5:2 e5:1 | c#5:1 e5 g5 | f5:1 e5 d5 | a4:1 c#5 e5'],
    C: ['Dm | Dm | Fm | Fm | Abm | Abm | A7 | A7 | Dm | Dm | Fm | Fm | Db | Db | Em7b5 | A7', 'd5:1 f5 d5 | a5:3 | f5:1 ab5 f5 | c6:3 | ab5:1 b5 ab5 | eb6:3 | c#6:1 a5 e5 | g5:3 | f5:1 d5 a4 | d5:3 | ab5:1 f5 c5 | f5:3 | ab5:1 f5 db5 | ab4:3 | bb4:1 d5 g5 | e5:1 c#5 a4'] },
    form: 'Aa Ba Ab Cc Bd Ad', parts: [
      N('organ', 'm', 0, .3, { on: 'abd' }), N('brass', 'm', 0, .24, { on: 'c' }), N('brass', 'm', 0, .18, { at: .6, on: 'bd' }), N('organ', 'h', 0, .16, { on: 'bd' }), N('organ', 'm', 12, .12, { at: .78 }), N('xyl', 'm', 12, .14, { on: 'bc' }), N('str', 'm', 0, .2, { on: 'cd' }),
      N('celli', ['b b f b b f', 'b b f b 1 f'], 38, .33, { len: .75 }), N('tuba', 'b . .', 31, .42), N('reed', '. c c', 57, .13, { len: .5 }), N('str', 'c - -', 57, .12, { at: .4 }), N('str', '0 1 2 3 2 1', 67, .12, { at: .66, len: .9 }), N('choir', 'c - -', 55, .22, { at: .62 }), N('brass', ['c . .', '. . .', 'c . .', '. c c'], 48, .16, { at: .5, len: .6 }), N('chime', ['b - -', '. . .', '. . .', '. . .', '. . .', '. . .', '. . .', '. . .'], 57, .16),
      D('gran', 'x..', .4), D('timp', ['x..', '...', 'x..', '.oo'], .34, { pitch: 1 }), D('snare', ['.gg.gg', '.gg.gg', '.gg.gg', '.gxxxx'], .16, { at: .46 }), D('taiko', ['x..x..', 'x..x.x', 'x..x..', 'x.xxxx'], .3, { at: .6 }), D('hat', '.oo', .08), D('crash', ['x..', '...', '...', '...', '...', '...', '...', '...'], .17, { at: .4 }), D('anvil', ['..x', '...'], .07, { at: .8 }) ] },

  hunter: { bpm: 138, beats: 4, key: 62, sec: {
    A: ['Dm | Dm | Ebm/D | Ebm/D | Dm | Dm | Abm/D | A7', 'a4:3 bb4:1 | a4:2 f4 | bb4:3 c5:1 | bb4:2 gb4 | d5:3 eb5:1 | d5:2 a4 | eb5:2 b4 | c#5:2 e5'],
    B: ['Dm | Fm | Abm | Bm | Dm | Bbm | Gb | A7', 'f5:2 d5 | ab5:2 f5 | b5:2 ab5 | d6:2 b5 | d6:2 a5 | db6:2 bb5 | bb5:2 gb5 | a5:1 g5 e5 c#5'],
    C: ['Dm | Dm | Bbm | Bbm | Gm | Ebm | A7 | A7', 'a5:.5 bb5 a5:1 f6:2 | d6:1 a5 f5:2 | bb5:.5 b5 bb5:1 f6:2 | db6:1 bb5 f5:2 | d6:.5 eb6 d6:1 bb5:2 | gb5:1 bb5 eb6:2 | c#6:1 a5 g5 e5 | a5:4'] },
    form: 'Aa Bb Ab Cc Bb', parts: [
      N('brass', 'm', -12, .26, { on: 'ab' }), N('str', 'm', 0, .26, { on: 'ab' }), N('box', 'm', 12, .3, { on: 'c' }), N('saw', 'm', 0, .16, { on: 'c' }), N('choir', 'm', 0, .22, { on: 'b' }),
      N('celli', ['b b . b b . b .', 'b b . b b . b b'], 38, .36, { len: .75 }), N('tuba', 'b - - .', 26, .4), N('str', 'c c c c c c c c c c c c c c c c', 62, .07, { len: .8 }), N('choir', 'c - - -', 50, .17), N('organ', 'c - - -', 50, .1, { at: .6 }), N('chime', ['b - - -', '. . . .'], 57, .18),
      D('gran', 'xo..xo..', .44), D('taiko', ['x.......', 'x...x.xx'], .34), D('tock', 'x.x.x.x.', .07), D('chain', ['..x.', '....'], .12), D('snare', ['........', '....ggxx'], .18, { at: .5 }), D('crash', ['x...', '....', '....', '....', '....', '....', '....', '....'], .16) ] },

  encore: { bpm: 160, beats: 4, key: 64, sec: {
    A: ['Em | C | Am | B7 | Em | G | F | B7', 'b4:.5 c5 b4:1 g5:2 | g5:1 e5:.5 g5 c6:2 | c6:1 b5:.5 a5 e5:2 | d#5:1 f#5 a5 f#5 | b4:.5 c5 b4:1 b5:2 | d6:1 b5:.5 g5 d5:2 | c6:1 a5:.5 f5 c6:2 | b5:1 a5 f#5 d#5'],
    B: ['Em | D | C | B | Am | Em/B | F#m7b5 | B7', 'e5:1.5 f#5:.5 g5:1 b5 | a5:1.5 f#5:.5 d5:2 | e5:1.5 g5:.5 c6:2 | b5:1 f#5 d#5:2 | c6:1 a5:.5 c6 e6:2 | b5:1 g5:.5 b5 e5:2 | a5:1 c6 a5 f#5 | d#5:1 f#5 b5:2'],
    C: ['E | G#m | A | Am | E/B | C | F | B7', 'b4:.5 c#5 b4:1 g#5:2 | b5:1.5 g#5:.5 d#5:2 | c#5:.5 e5 a5:1 c#6:2 | c6:1.5 b5:.5 a5:2 | b5:1 g#5 e5 g#5 | g5:1 e5 c5 e5 | f5:1 a5 c6:2 | b5:1 a5 f#5 d#5'] },
    form: 'Aa Ba Cb Ac Bc Cd', parts: [
      N('organ', 'm', 0, .32), N('brass', 'm', 0, .2, { on: 'acd' }), N('organ', 'h', 0, .18, { on: 'bcd' }), N('choir', 'm', 0, .22, { on: 'cd' }), N('str', 'm', 12, .12, { at: .5, on: 'acd' }), N('xyl', '0 1 2 3 2 1 2 1 0 1 2 3 2 1 2 1', 72, .1, { on: 'bd' }),
      N('celli', 'b b b b f b b b', 36, .34, { len: .75 }), N('tuba', 'b . f .', 31, .4, { len: .8 }), N('reed', '. c . c', 57, .14, { len: .5 }), N('choir', 'c - - -', 54, .2, { at: .35 }), N('str', 'c - - -', 57, .11), N('brass', ['c . . c . . c .', 'c . . c . . c c'], 48, .16, { at: .55, len: .6 }), N('chime', ['b - - -', '. . . .', '. . . .', '. . . .'], 57, .17), N('box', '. 3 . 2 . 3 . 1', 79, .12, { on: 'b' }),
      D('gran', 'x.x.', .4), D('snare', ['g.xg.gx.', 'g.xg.gxg', 'g.xg.gx.', 'g.xxgxxx'], .18), D('taiko', ['x..x..x.', 'x..x..xx'], .3, { at: .4 }), D('hat', 'x.o.x.o.', .08), D('timp', ['x...', '..o.', 'x...', '..xx'], .3, { pitch: 1 }), D('crash', ['x...', '....', '....', '....'], .16) ] },

  // side shows: a bright galop
  side: { bpm: 150, beats: 4, key: 67, sec: {
    A: ['G | D7/A | D7 | G | Em | A7 | D7 | D7', 'd5:.5 e5 d5:1 b5 g5 | a5:.5 b5 a5:1 f#5 d5 | c5:1 a5 f#5 c5 | b4:1 d5 g5:2 | e5:.5 f#5 g5:1 b5 g5 | c#6:1 a5 g5 e5 | f#5:1 a5 d6:2 | c6:1 a5 f#5 d5'],
    B: ['C | Cm | G/B | E7 | Am | D7 | G | D7', 'e5:1 g5 c6:2 | eb5:1 g5 c6:2 | b5:1 g5:.5 b5 d6:2 | b5:1 g#5 e5:2 | c6:1 b5:.5 a5 e5:2 | f#5:1 a5 c6:2 | b5:1 g5:.5 d5 g5:2 | a5:1 c6 a5 f#5'] },
    form: 'Aa Ab Bb Ac Bc', parts: [
      N('flute', 'm', 0, .28, { on: 'ab' }), N('xyl', 'm', 12, .16, { on: 'bc' }), N('organ', 'm', 0, .24, { on: 'c' }), N('organ', 'h', 0, .14, { on: 'c' }), N('box', '. 2 . 1 . 3 . 1', 74, .1, { on: 'ab' }),
      N('tuba', 'b . f .', 31, .4, { len: .6 }), N('reed', '. c . c', 57, .14, { len: .4 }), N('pizz', 'b . f .', 43, .3), N('str', 'c - - -', 57, .1, { on: 'bc' }), D('gran', 'x.o.', .28), D('snare', ['..x...x.', '..x...xg'], .13, { on: 'bc' }), D('brush', '.o.o', .13), D('tri', 'x...', .07), D('wood', ['......x.', '....x.xx'], .09) ] },

  win: { bpm: 112, beats: 3, key: 62, back: 1, sec: {
    A: ['D | D | G | G | Bb | C | D | D', 'a4:1 b4 a4 | f#5:2 a5:1 | g5:1 b5 d6 | b5:2 g5:1 | d6:1 bb5 f5 | e5:1 g5 c6 | d6:3 | d6:3'],
    C: ['D | D/F# | G | A7 | F#m | Bm | Em7 | A7', 'a4:1 b4 a4 | f#5:2 e5:1 | d5:1 b4 d5 | c#5:3 | c#5:1 d5 c#5 | f#5:2 d5:1 | b4:1 e5 d5 | c#5:2 a4:1'],
    D: ['D | B7/D# | Em | Gm/Bb | D/A | Em7 | A7 | D', 'a4:1 b4 a4 | f#5:1 d#5 f#5 | g5:2 f#5:1 | d5:2 bb4:1 | d5:1 f#5 a5 | g5:2 e5:1 | c#5:1 e5 g5 | f#5:2 d5:1'] },
    form: 'Aa Cb Db Cc Dc', parts: [
      N('organ', 'm', 0, .32, { on: 'a' }), N('brass', 'm', 0, .26, { on: 'a' }), N('organ', 'h', 0, .2, { on: 'a' }), N('choir', 'c - -', 55, .22, { on: 'a' }), N('box', 'm', 12, .36, { on: 'b' }), N('cel', '0 2 1', 62, .14, { on: 'bc' }), N('str', 'm', 0, .24, { on: 'c' }), N('flute', 'h', 0, .14, { on: 'c' }),
      N('tuba', 'b . .', 31, .36, { on: 'ac' }), N('celli', 'b - -', 38, .26, { on: 'ac' }), N('pizz', 'b . .', 38, .38, { on: 'bc' }), N('reed', '. c c', 57, .12, { on: 'ac', len: .5 }), N('str', 'c - -', 57, .1),
      D('gran', 'x..', .38, { on: 'a' }), D('timp', ['x..', 'x..', 'x..', 'x..', 'x..', 'xxx', 'x..', 'x..'], .34, { on: 'a', pitch: 1 }), D('snare', ['.oo', '.oo', '.oo', 'oxx', '.oo', 'xxxxxx', 'x..', '...'], .16, { on: 'a' }), D('crash', ['x..', '...', 'x..', '...', 'x..', '...', 'x..', '...'], .18, { on: 'a' }), D('brush', '.oo', .11, { on: 'c' }), D('tri', ['x..', '...', '...', '...'], .13, { on: 'bc' }) ] },

  lose: { bpm: 66, beats: 3, key: 62, back: 1, sec: {
    A: ['Dm | Gm | A7 | Dm', 'a4:1 bb4 a4 | g4:2 bb4:1 | a4:1 g4 e4 | d4:3'],
    B: ['Dm | Dm/F | A7/E | Dm | Gm | Eb | A7 | Dm', 'a4:1 bb4 a4 | f5:2 e5:1 | c#5:2 e5:1 | d5:3 | d5:1 eb5 d5 | bb4:2 g4:1 | a4:1 g4 e4 | d4:3'],
    C: ['Bb | F/A | Gm | Dm/F | Eb | Gm/D | A7 | A7', 'd5:1 f5 d5 | c5:2 a4:1 | bb4:1 a4 g4 | a4:3 | g4:1 bb4 g4 | d5:2 bb4:1 | a4:1 c#5 e5 | a4:3'] },
    form: 'Aa Bb Cc Bc Cb', parts: [
      N('box', 'm', 12, .42), N('choir', 'c - -', 50, .2, { on: 'ac' }), N('celli', 'b - -', 33, .3, { on: 'ac' }), N('str', 'c - -', 55, .1, { on: 'bc' }), N('saw', 'm', 0, .16, { on: 'c' }), N('pizz', 'b . .', 38, .3, { on: 'bc' }), N('chime', ['b - -', '. . .', '. . .', '. . .'], 55, .16),
      D('gran', ['x..', '...'], .3, { on: 'a' }), D('timp', ['g..', '...', '...', '...'], .3, { on: 'bc', pitch: 1 }) ] },
};
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, pc = s => (PC[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10] };
const chord = s => { const [a, b] = s.split('/'), m = /^([A-G][b#]?)(.*)$/.exec(a), r = pc(m[1]); return { name: s, tones: QUAL[m[2]].map(q => (q + r) % 12), root: r, bass: b ? pc(b) : r }; };
const tune = s => { let last = 1; return s.split('|').map(bar => { let t = 0; return bar.trim().split(/\s+/).map(w => { const [n, l] = w.split(':'); if (l) last = +l; const o = { t, d: last, m: n === 'r' ? null : pc(n) + 12 * (+n.slice(-1) + 1) }; t += last; return o; }); }); };
const above = (p, lo) => lo + ((p - lo) % 12 + 12) % 12;
// open a theme once: read its text into bars
function read(T) {
  if (T.bars) return T; const S = {}; for (const k in T.sec) S[k] = { ch: T.sec[k][0].split('|').map(s => chord(s.trim())), mel: tune(T.sec[k][1]) };
  T.bars = []; const f = T.form.split(' '); f.forEach((w, i) => { if (i === (T.back || 0)) T.loop = T.bars.length; S[w[0]].ch.forEach((c, k) => T.bars.push({ c, mel: S[w[0]].mel[k], k, scene: w[1], n: S[w[0]].ch.length })); });
  for (const p of T.parts) { const l = Array.isArray(p.w) ? p.w : [p.w]; if (p.i ? p.w !== 'm' && p.w !== 'h' : 1) p.steps = l.map(x => p.i ? x.split(' ') : [...x]); } return T;
}
// one bar of music at a danger from 0 to 1: a list of notes in beats
function play(T, n, danger, out = []) {
  const b = T.bars[n], c = b.c, set = c.tones;
  for (const p of T.parts) {
    if (p.on && !p.on.includes(b.scene)) continue; let lv = p.at ? clamp((danger - p.at) / .14, 0, 1) : 1; if (p.to) lv *= clamp((p.to + .14 - danger) / .14, 0, 1); if (lv < .08) continue; const v = p.v * lv;
    if (p.w === 'm' || p.w === 'h') { for (const q of b.mel) if (q.m !== null) { let m = q.m; if (p.w === 'h') { m -= 3; while (!set.includes(m % 12)) m--; } out.push({ t: q.t, d: q.d * .96, i: p.i, m: m + p.lo, v: v * (q.t ? .92 : 1), lead: p.w === 'm' }); } continue; }
    const st = p.steps[b.k % p.steps.length], len = T.beats / st.length;
    if (p.d) { st.forEach((s, k) => { if (s !== '.') out.push({ t: k * len, d: 0, dr: p.d, m: p.pitch ? above(c.root, 38) : 0, v: v * (s === 'x' ? 1 : s === 'o' ? .62 : .34) }); }); continue; }
    st.forEach((s, k) => { if (s === '.' || s === '-') return; let hold = 1; while (st[k + hold] === '-') hold++; const o = { t: k * len, d: (hold - 1 + (hold > 1 ? .97 : p.len || .92)) * len, i: p.i, v: v * (k ? .88 : 1) };
      if (s === 'b') out.push({ ...o, m: above(c.bass, p.lo) }); else if (s === 'f') out.push({ ...o, m: above(c.bass === c.root ? set[2] : c.root, p.lo) }); else if (s === 'c') for (const q of set) out.push({ ...o, m: above(q, p.lo), v: o.v * (set.length > 3 ? .64 : .74) }); else { const l = set.map(q => above(q, p.lo)).sort((x, y) => x - y), d = +s; out.push({ ...o, m: l[d % l.length] + 12 * Math.floor(d / l.length) }); } });
  }
  return out;
}

/* ================= 3. the engine ================= */
// how each instrument sits in the room: level, left-right, how much hall
// families of effects against each other: common ones stay under rare ones
const CLASS = [[/^a_/, .6], [/^h_/, .62], [/^k_/, .78], [/^[vm]_/, .8], [/^(boom|land|down|mad|hunt|ouch|show|fall|cannon)/, 1.12], [/^(coin|hop|zap|pin|cork|born|puff)/, .7]], share = n => { for (const [re, v] of CLASS) if (re.test(n)) return v; return .9; };
const SEAT = { organ: [1.55, .08, .3], flute: [1.15, -.3, .42], reed: [1.6, .32, .2], str: [0.66, 0, .5], celli: [0.78, .12, .22], choir: [0.5, 0, .65], tuba: [1.15, -.1, .16], brass: [1.9, .26, .36], saw: [1, .2, .6], box: [1.7, -.2, .45], cel: [1.8, .36, .45], xyl: [2, -.4, .3], pizz: [1.2, -.14, .32], chime: [1.9, .3, .6], drum: [1.45, 0, .2], drumL: [1.45, -.32, .28], drumR: [1.45, .34, .28] };
const DRSEAT = { gran: 'drum', timp: 'drumR', snare: 'drum', taiko: 'drumL', brush: 'drum', hat: 'drumR', crash: 'drumL', tri: 'drumR', wood: 'drumL', tock: 'drumR', anvil: 'drumL', clank: 'drumR', chain: 'drumL', tap: 'drum' };
const HITS = { snare: 1.7, hat: 2.6, brush: 1.4, tap: 1.7, anvil: 2, clank: 2.3, chain: 1.8, tock: 2, crash: 1.2, timp: 1.4, wood: 1.6 };
const MUSIC = 1.3, EFFECT = .66, VOICES = 30, LOOK = .28;

function engine(ac, bank, info) {
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, now = () => ac.currentTime, curve = f => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) c[i] = f(i / 1024 - 1); return c; };
  // out: glue, limiter, then a ceiling that cannot be passed
  const ceil = ac.createWaveShaper(); ceil.curve = curve(x => { const v = x * 2, a = Math.abs(v); return Math.sign(v) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); }); ceil.connect(ac.destination); const half = G(.5, ceil);
  const comp = (t, r, a, rel, k, to) => { const c = ac.createDynamicsCompressor(); c.threshold.value = t; c.ratio.value = r; c.attack.value = a; c.release.value = rel; c.knee.value = k; c.connect(to); return c; };
  const lim = comp(-5, 20, .001, .09, 2, half), trim = G(.86, lim), master = comp(-15, 2.2, .012, .24, 10, trim);
  const hall = ac.createConvolver(); hall.normalize = false; const wet = G(.5, master); hall.connect(wet);
  // music: instruments, warmth, tone, dip, volume. The hall send follows the same dips
  const mVol = G(1, master), mDip = G(1, mVol), mTone = ac.createBiquadFilter(); mTone.type = 'lowpass'; mTone.frequency.value = 17000; mTone.Q.value = .4; mTone.connect(mDip); const air = ac.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 2600; air.gain.value = 5; air.connect(mTone); const warm = ac.createWaveShaper(); warm.curve = curve(x => Math.tanh(x * 1.35) / 1.3); warm.connect(air); const mIn = G(.5 * MUSIC, warm), sVol = G(1, hall), sDip = G(1, sVol), mSend = G(MUSIC * .8, sDip);
  const seat = {}; for (const k in SEAT) { const [v, pan, send] = SEAT[k], p = ac.createStereoPanner(); p.pan.value = pan; const g = G(v, p); p.connect(mIn); const s = G(send); p.connect(s); s.connect(mSend); seat[k] = g; }
  // effects: close, far (more hall) and interface (dry, keeps playing in the pause menu)
  const eVol = G(1, master), eSend = G(1, hall), game = G(1, eVol), gameS = G(1, eSend), near = G(EFFECT), far = G(EFFECT), ui = G(EFFECT, eVol); near.connect(game); far.connect(game); const s1 = G(.16, gameS), s2 = G(.55, gameS); near.connect(s1); far.connect(s2);

  const M = { T: null, name: '', bar: 0, at: 0, spb: .5, danger: 0, want: 0, lift: 0, up: 0, q: [], next: null, notes: [] }, voices = [], last = {}, seen = {};
  let rnd = 7; const R = () => { rnd = Math.imul(rnd ^ rnd >>> 15, 1 | rnd) + 0x6D2B79F5 | 0; return (rnd >>> 0) / 4294967296; };
  function sample(i, m) { const [lo, hi, st] = info.tones[i], n = clamp(Math.round((m - lo) / st), 0, Math.floor((hi - lo) / st)); for (const k of [n, n - 1, n + 1]) { const b = bank(i + ':' + (lo + k * st)); if (b) return [b, Math.pow(2, (m - lo - k * st) / 12)]; } return null; }
  // start one note at time t. Two nodes, freed when it ends
  function note(e, t) {
    let b, rate = 1, out; if (e.dr === 'timp') { const s = sample('timp', e.m); if (!s) return; [b, rate] = s; out = seat.drumR; } else if (e.dr) { const n = info.drums[e.dr]; let v = Math.floor(R() * n); if (n > 1 && v === last['~' + e.dr]) v = (v + 1) % n; last['~' + e.dr] = v; b = bank('~' + e.dr + ':' + v); rate = .98 + R() * .04; out = seat[DRSEAT[e.dr]]; } else { const s = sample(e.i, e.m); if (!s) return; [b, rate] = s; out = seat[e.i]; }
    if (!b) return; const n = ac.createBufferSource(), g = ac.createGain(), v = Math.min(1.2, e.v * (HITS[e.dr] || 1) * (.92 + R() * .16)); n.buffer = b.buf; n.playbackRate.value = rate; n.connect(g); g.connect(out); g.gain.setValueAtTime(v, t); n.start(t); let end;
    if (b.loop) { n.loop = true; n.loopStart = b.loop[0]; n.loopEnd = b.loop[1]; const r = e.i === 'choir' || e.i === 'str' ? .13 : e.i === 'celli' || e.i === 'brass' ? .06 : .035; end = t + Math.max(.05, e.s); if (e.lead && e.s > .8) { g.gain.setValueAtTime(v * .86, t); g.gain.linearRampToValueAtTime(v * 1.08, t + e.s * .55); g.gain.linearRampToValueAtTime(v * .9, end); } else g.gain.setValueAtTime(v, end); g.gain.setTargetAtTime(0, end, r); end += r * 7; n.stop(end); } else end = t + b.buf.duration / rate;
    const o = { g, n, end }; M.notes.push(o); n.onended = () => { g.disconnect(); const k = M.notes.indexOf(o); if (k >= 0) M.notes.splice(k, 1); };
  }
  const enter = (name, t) => { M.T = name && name !== 'off' ? read(SCORE[name]) : null; M.name = name; M.bar = 0; M.at = t; M.next = null; M.up = M.lift = 0; if (M.T) M.spb = 60 / M.T.bpm; };
  // change of theme. soft: at the next bar. hard: at the next beat, cutting what rings
  function theme(name, hard) {
    if (name === (M.next ? M.next.name : M.name)) return; const t = now(); if (!M.T) return enter(name, t + .08);
    if (!hard) { M.next = { name }; return; } const start = M.at0 ?? t, beat = M.spb; let cut = start + Math.ceil((t + .04 - start) / beat) * beat; if (!(cut > t) || cut > t + 1.2) cut = t + .08;
    M.q = M.q.filter(e => e.at < cut); for (const o of M.notes) if (o.end > cut) { o.g.gain.cancelScheduledValues(cut); o.g.gain.setTargetAtTime(0, cut, .09); try { o.n.stop(cut + .7); } catch { /* already over */ } } enter(name, cut); }
  // write bars into the queue and start what is due before `until`
  function pump(until) {
    const t = now(); for (let guard = 0; M.T && M.at < until && guard < 400; guard++) {
      if (M.at < t - .3) M.at = t + .05; // the page slept: pick up from here, do not rush
      if (M.next) { enter(M.next.name, M.at); if (!M.T) break; }
      const up = M.want - M.danger; M.danger += clamp(up, -.16, .34); M.lift = M.up; const T = M.T; M.spb = 60 / T.bpm / (1 + .06 * M.lift); const ev = play(T, M.bar, M.danger); M.at0 = M.at;
      for (const e of ev) M.q.push({ ...e, m: e.dr && e.dr !== 'timp' ? 0 : e.m + 2 * M.lift, s: e.d * M.spb, at: M.at + e.t * M.spb + (e.t ? (R() - .5) * .008 : 0) });
      const b = T.bars[M.bar]; M.root = (b.c.root + 2 * M.lift) % 12; if (b.k === b.n - 2 && M.danger > .3) M.q.push({ dr: 'swell', at: M.at + 2 * T.beats * M.spb - 2.1, v: .1 + .1 * M.danger, m: 0, s: 0 });
      M.at += T.beats * M.spb; M.bar++; if (M.bar >= T.bars.length) M.bar = T.loop || 0; M.q.sort((a, c) => a.at - c.at);
    }
    while (M.q.length && M.q[0].at < until) { const e = M.q.shift(); if (e.at > t - .06) note(e, Math.max(t, e.at)); }
  }
  DRSEAT.swell = 'drumL';
  function dip(to, hold, back) { const t = now(); for (const p of [mDip.gain, sDip.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(to, t, .025); p.setTargetAtTime(1, t + hold, back); } }
  /* one effect. v level, x place 0..1200, p pitch, pri 0..3, bus, at delay, lp lowpass, gap least seconds between two */
  function sfx(name, { v = 1, x, p = 1, pri = 1, bus = 'near', at = 0, gap = .04, tuned, lp } = {}) {
    const f = info.fx[name], t0 = now(), t = t0 + at; if (!f || v < .02) return null; const s = seen[name] || (seen[name] = { t: -9, n: 0 }); if (Math.abs(t - s.t) < gap) return null; s.n = Math.max(0, s.n - (t - s.t) * 4); const thick = 1 / (1 + .3 * s.n); s.n++; s.t = t;
    for (let i = voices.length; i--;) if (voices[i].end < t0) voices.splice(i, 1);
    if (voices.length >= VOICES) { let w = null; for (const o of voices) if (o.pri <= pri && (!w || o.pri < w.pri || o.pri === w.pri && o.end < w.end)) w = o; if (!w) return null; stop(w, .015); voices.splice(voices.indexOf(w), 1); }
    let k = Math.floor(R() * f[0]); if (f[0] > 1 && k === last[name]) k = (k + 1 + Math.floor(R() * (f[0] - 1))) % f[0]; last[name] = k; const b = bank('!' + name + ':' + k); if (!b) return null;
    // sounds with a clear note are painted in D and follow the harmony of the music
    if (tuned && M.root !== undefined) { let d = (M.root - 2 + 12) % 12; if (d > 6) d -= 12; p *= Math.pow(2, d / 12); } else if (bus !== 'ui') p *= .955 + R() * .09;
    const n = ac.createBufferSource(), g = ac.createGain(), pan = ac.createStereoPanner(); n.buffer = b.buf; n.playbackRate.value = p; g.gain.value = Math.min(1.7, f[1] / .3 * (f[2] ??= share(name)) * v * thick * (.9 + R() * .2)); pan.pan.value = x === undefined ? 0 : clamp((x - 600) / 720, -.85, .85); let h = n; if (lp) { h = ac.createBiquadFilter(); h.type = 'lowpass'; h.frequency.value = lp; n.connect(h); } h.connect(g); g.connect(pan); pan.connect(bus === 'far' ? far : bus === 'ui' ? ui : near); n.start(t);
    const o = { n, g, pan, pri, bus, end: t + b.buf.duration / p }; voices.push(o); n.onended = () => pan.disconnect(); return o;
  }
  const stop = (o, r) => { const t = now(); o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, r); try { o.n.stop(t + r * 6); } catch { /* already over */ } };
  const ramp = (ps, v, k = .06) => ps.forEach(p => { p.cancelScheduledValues(now()); p.setTargetAtTime(v, now(), k); });
  return { M, voices, theme, pump, sfx, dip, stop, seat, ready: () => { const h = bank('hall'); if (h && !hall.buffer) hall.buffer = h.buf; }, setMusic: v => ramp([mVol.gain, sVol.gain], v * v), setFx: v => ramp([eVol.gain, eSend.gain], v * v), muffle: (hz, k) => ramp([mTone.frequency], hz, k || .2), hush: on => { ramp([game.gain, gameS.gain], on ? 0 : 1, .05); }, out: ceil };
}

/* ================= 4. the public face ================= */
let ac = null, E = null, asked = 'off', auto = '', paused = false, vol = { music: .8, sfx: .9 }, bufs = {}, total = 0, done = 0, info = null, failed = false;
const store = (key, o, rate) => { const b = ac.createBuffer(o.ch.length, o.ch[0].length, o.rate || rate); o.ch.forEach((c, i) => b.copyToChannel ? b.copyToChannel(c, i) : b.getChannelData(i).set(c)); bufs[key] = { buf: b, loop: o.loop }; done++; if (key === 'hall') E.ready(); };
function paint(K) {
  const rate = ac.sampleRate; total = K.jobs.length; let i = 0, worker = null, dead = false;
  const slices = () => { if (dead) return; dead = true; const go = () => { const t = performance.now(); while (i < total && performance.now() - t < 7) { const [k, fn] = K.jobs[i++]; if (!bufs[k]) store(k, fn(), rate); } if (i < total) setTimeout(go, 14); }; go(); };
  try {
    const url = URL.createObjectURL(new Blob(['const kit=' + kit.toString() + ';const K=kit(' + rate + ');for(const [k,fn] of K.jobs){const o=fn();postMessage([k,o],o.ch.map(c=>c.buffer))}close()'], { type: 'text/javascript' }));
    worker = new Worker(url); const watch = setTimeout(() => { if (!done) { worker.terminate(); slices(); } }, 2500); worker.onmessage = m => { if (!dead) store(m.data[0], m.data[1], rate); if (done === total) { clearTimeout(watch); URL.revokeObjectURL(url); } }; worker.onerror = e => { e.preventDefault && e.preventDefault(); worker.terminate(); slices(); };
  } catch { slices(); }
}
const themeOf = (mode, act) => mode === 'tent' ? 'tent' + clamp(act | 0, 0, 2) : SCORE[mode] ? mode : 'off', HARD = { win: 1, lose: 1, hunter: 1, boss: 1, encore: 1 };
// a theme starts once the instruments of its first page are painted; the rest join when they are ready
const canPlay = n => { if (n === 'off' || done === total) return true; const T = SCORE[n]; return T.parts.filter(p => !p.at && (!p.on || p.on.includes(T.form[1]))).every(p => p.d ? p.d === 'timp' ? bufs['timp:36'] : bufs['~' + p.d + ':0'] : bufs[p.i + ':' + (info.tones[p.i][0] + info.tones[p.i][2] * Math.floor((info.tones[p.i][1] - info.tones[p.i][0]) / info.tones[p.i][2]))]); };
function tick() { if (!E || ac.state !== 'running') return; const want = auto || (/tent/.test(asked) && room && !room.over && room.S && room.S.kind === 'side' ? 'side' : asked); if (want !== (E.M.next ? E.M.next.name : E.M.name || 'off') && canPlay(want)) E.theme(want, HARD[want] || auto === 'off'); if (room && !paused && !room.over && room.t !== seenT) watch(room); E.pump(ac.currentTime + LOOK); }
const say = (n, o) => E && ac.state === 'running' && (!paused || o && o.bus === 'ui') ? E.sfx(n, o) : null;

/* ---- reading the room ---- */
let room = null, was = null, mood = 0, beatAt = 0, streak = { n: 0, t: 0 }, picks = { n: 0, t: 0 }, crowdAt = -9, warnAt = 0, hurtAt = -9, seenT = -1; const zones = new Set();
const audience = (n, v, at = 0, force) => { const t = ac.currentTime; if (!force && t - crowdAt < 2.4) return; crowdAt = t + at; say(n, { v, bus: 'far', at, pri: 2, gap: .3 }); };
const HIT = { bruno: 'h_fist', pilar: 'h_knife', cinder: 'h_burn', odessa: 'h_magic', tango: 'h_ball', mara: 'h_whip' }, COAT = { bruno: 'x_ground', cinder: 'x_fire', odessa: 'x_card', tango: 'x_slip', mara: 'x_fire' };
const GONE = { grin: 'k_grin', pins: 'k_wood', stilt: 'k_wood', popper: 'k_pop', seal: 'k_seal', tin: 'k_tin', horse: 'k_horse', drum: 'k_drum', jack: 'k_jack', bumper: 'k_car', moth: 'k_moth', usher: 'k_usher', wax: 'k_wax', tongue: 'k_tongue', glass: 'k_glass', thief: 'coin' };
const MOVE = { spokes: 'm_gears', horses: 'm_neigh', ripple: 'm_wave', ripple2: 'm_wave', swing: 'm_rope', rope: 'm_rope', rain: 'warnBig', punch: 'm_spring', leap: 'm_leap', gifts: 'crank', hammer: 'm_heave', grab: 'm_motor', dump: 'm_motor', squeeze: 'm_gears', rails: 'm_whistle', coal: 'm_chug', steam: 'm_steam', waltz: 'm_cluster', pipes: 'm_cluster', chorus: 'm_ghost', melt: 'm_melt', candles: 'm_ignite', court: 'm_ghost', shards: 'm_ring', flip: 'm_warp', double: 'm_warp', wheels: 'm_roll', cycle: 'm_bell', spot: 'm_switch', box: 'm_crate', cane: 'm_leap', carousel: 'm_gears', jumprope: 'm_rope', shell: 'm_crate', clock: 'm_clock', bell: 'm_heave', belt: 'm_motor', timetable: 'm_whistle', keys: 'm_cluster', guests: 'm_ghost', bounce: 'm_ring', guest: 'v_owner' };
const LANDING = { hammer: 's_wood', leap: 'x_ground', bang: 'k_pop', glove: 'm_spring', claw: 'k_tin', prize: 's_wood', gift: 'k_pop', bag: 'x_ground', candle: 'x_fire', ray: 'k_glass', arm: 'm_gears', bell: 's_mark', chute: 's_wood', rail: 'm_chug', key: 'm_cluster', wax: 'k_wax', spark: 'x_fire', hook: 'k_tin' };
const on = {
  hit: (g, [x, , i]) => { const [n, v] = who(g, i); say('a_' + n, { x, v, gap: .06 }); },
  dmg: (g, [x, , n, i, big]) => { if (i < 0) return; const [h, v] = who(g, i); if (big) say('crit', { x, v: v * .9, gap: .07, pri: 2 }); else say(HIT[h] || 'h_magic', { x, v: v * clamp(.45 + n / 220, .45, 1.1), gap: .045, pri: 0 }); },
  cast: (g, [x, , i, k]) => { const [n, v] = who(g, i); say('c_' + n + k, { x, v: v * 1.05, pri: 2, tuned: n === 'odessa' && k === 0 }) || info.fx['c_' + n + k] || say('dash', { x, v }); },
  ult: (g, [x, , i]) => { const [n, v] = who(g, i); say('u_' + n, { x, v, pri: v === 1 ? 3 : 1, at: v === 1 ? .12 : 0, tuned: n === 'odessa' }); if (v < 1) return audience('clapS', .5, .3); E.dip(.3, 1.1, .5); say('show', { v: .9, pri: 3, bus: 'far', tuned: 1 }); audience('cheer', .8, .35, 1); },
  boom: (g, [x, , r, i]) => { const [n, v] = who(g, i); say(r < 95 ? 'boomS' : r < 185 ? 'boomM' : 'boomL', { x, v: v * (n === 'odessa' ? .5 : .9), pri: 2, gap: .05 }); if (COAT[n]) say(COAT[n], { x, v: v * .9, gap: .05 }); if (r > 185) E.dip(.55, .25, .3); },
  cone: (g, [x, , , , , i, k]) => { const [n, v] = who(g, i); if (k === 'pull') say('m_rope', { x, v: v * .5 }); else say('x_fire', { x, v: v * .8, gap: .1 }); },
  rush: (g, [x, , bx, , i]) => { const [n, v] = who(g, i); say('dash', { x: (x + bx) / 2, v, p: n === 'bruno' ? .75 : 1.1 }); }, hop: (g, [, , x, , i]) => { const [n, v] = who(g, i); say(n === 'tango' ? 'hop' : 'zap', { x, v, p: 1 + (E.hopN = ((E.hopN || 0) + 1) % 6) * .06, gap: .03 }); },
  dash: (g, [x, , i]) => { const [n, v] = who(g, i); say('dash', { x, v, p: n === 'bruno' ? .84 : n === 'pilar' || n === 'tango' ? 1.1 : 1 }); },
  perfect: (g, [x, , i]) => { const [, v] = who(g, i); say('perfect', { x, v, pri: 3, tuned: 1 }); if (v === 1) { E.dip(.45, .3, .25); audience('ooh', .8, .08); } },
  ouch: (g, [x, , n, i]) => { const [, v] = who(g, i), h = g.heroes[i], big = h && n > h.max * .16; if (h && h.sh > 0) say('block', { x, v }); say(big ? 'ouchL' : 'ouchS', { x, v: v * (big ? 1 : .85), pri: v === 1 ? 3 : 1, gap: .09 }); if (v < 1) return; if (big) { say('grunt', { x, at: .03, gap: .4 }); E.dip(.5, .15, .25); } if (h && h.hp > 0 && h.hp < h.max * .25 && ac.currentTime - hurtAt > 7) { hurtAt = ac.currentTime; audience('gasp', 1, .1, 1); } },
  fall: (g, [x, , i]) => { const [, v] = who(g, i); say('fall', { x, v, pri: 3, tuned: 1 }); audience('gasp', v, .15, 1); if (v === 1) E.dip(.2, 1.3, .7); }, up: (g, [x, , i]) => { say('up', { x, v: who(g, i)[1], pri: 2, tuned: 1 }); }, return: (g, [x]) => { say('return', { x, pri: 3, tuned: 1 }); audience('cheer', .8, .3); }, heal: (g, [x]) => say('heal', { x, v: .8, gap: .2, tuned: 1 }),
  smash: (g, [x, , k]) => { if (k === 'balloon') say('k_pop', { x }); else if (k === 'mark') say('s_mark', { x }); else if (k === 'cage') { say('s_cage', { x, pri: 2 }); say('c_mara1', { x, v: .5, at: .25 }); } else if (k === 'machine') { say('s_machine', { x, pri: 3 }); audience('clapS', .8, .4); } else { say('s_wood', { x, pri: 2 }); if (k === 'booth') audience('aww', 1, .3, 1); } },
  kill: (g, [x, , k, cu]) => { say(GONE[k] || 'k_flesh', { x, v: .95, pri: 1, gap: .05 }); say('k_flesh', { x, v: .5, gap: .08, pri: 0 }); if (cu) say('zap', { x, v: .7, p: .6 }); const t = ac.currentTime; streak.n = t - streak.t < 1.6 ? streak.n + 1 : 1; streak.t = t; if (k !== 'thief') say('coin', { x, v: .5, at: .12, gap: .14, pri: 0 }); if (streak.n === 6) audience('clapS', .8, .2); if (streak.n === 12) audience('cheer', .9, .2, 1); if (g.S && g.S.obj === 'star' && g.prog >= 1 && !g.big) { g.big = 1; say('k_elite', { x, pri: 3 }); E.dip(.3, .9, .6); } },
  born: (g, [x]) => say('born', { x, gap: .16, pri: 0, bus: 'far' }), puff: (g, [x]) => say('puff', { x, gap: .06 }), bonus: () => { say('bonus', { pri: 2, tuned: 1 }); audience('clapS', .7, .3); }, pickup: (g, [x, , i]) => { const t = ac.currentTime; picks.n = t - picks.t < 2 ? Math.min(9, picks.n + 1) : 0; picks.t = t; say('pickup', { x, v: who(g, i)[1], p: Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][picks.n] / 12), pri: 2, tuned: 1, gap: .02 }); },
  toss: (g, [x, y]) => { if (g.S && g.S.obj === 'gallery') return say('a_tango', { x, v: .8 }); const f = near(g, x, y), k = f && f.k; say(k === 'tin' ? 'cork' : k === 'seal' ? 'ball' : k === 'bumper' ? 'honk' : 'pin', { x, v: .75, gap: .08 }); }, drum: (g, [x]) => say('drum', { x, gap: .3 }), thief: () => { say('thief', { pri: 2 }); audience('laugh', .8, .5); },
  land: (g, [x, y, r]) => { if (g.S && g.S.obj === 'cannon') { say('landL', { x, v: .9, pri: 3 }); return audience(r >= 2 ? 'cheer' : r ? 'clapS' : 'aww', .9, .3, 1); } let z = null; for (const q of zones) if (Math.abs(q.x - x) < 2 && Math.abs(q.y - y) < 2) { z = q; break; } say(!r ? 'landLine' : r < 70 ? 'landS' : r < 125 ? 'landM' : 'landL', { x, v: r > 125 ? 1.05 : .8, pri: r > 125 ? 3 : 1, gap: .06 }); if (z && LANDING[z.kind]) say(LANDING[z.kind], { x, v: .6, gap: .07 }); if (r > 125) E.dip(.55, .2, .3); },
  move: (g, [m, x]) => { const id = g.boss && (g.boss.boss || g.boss.k); say('v_' + id, { x, v: .75, pri: 2, bus: 'far', gap: 3, tuned: id === 'organ' }); say(MOVE[m] || 'v_any', { x, v: .9, pri: 2, gap: .3, at: .05 }); },
  mad: (g, [x]) => { say('mad', { x, pri: 3 }); audience('gasp', 1, .5, 1); E.dip(.25, 1.4, .5); }, bossdown: (g, [x]) => { say('down', { x: 600 + (x - 600) * .5, pri: 3 }); E.dip(.08, 3, 1.4); auto = 'off'; audience('clapL', 1.1, 1.3, 1); say('cheer', { bus: 'far', at: 1.5, pri: 3, v: 1.1 }); }, fake: () => { say('down', { v: .6, pri: 3, p: .9 }); E.dip(.03, 2.7, .3); say('clapS', { bus: 'far', at: .7, v: .6, pri: 3 }); say('v_owner', { at: 1.9, pri: 3, bus: 'far', v: .9 }); }, encore: () => { say('show', { pri: 3, bus: 'far', tuned: 1 }); say('mad', { pri: 3, at: .15, v: .7 }); audience('gasp', 1, .4, 1); if (/boss/.test(asked)) auto = 'encore'; },
  surge: g => { say('gong', { x: 600, pri: 3, tuned: 1 }); audience('gasp', .8, .2, 1); }, tired: (g, [x]) => { say('tired', { x, pri: 3, gap: .5 }); audience('ooh', .9, .3, 1); }, rang: (g, [x]) => { say('gong', { x, pri: 3, tuned: 1 }); E.dip(.35, .8, .6); audience('cheer', .9, .25, 1); }, feed: (g, [x]) => say('gulp', { x, pri: 2 }), guests: (g, [x]) => { say('v_wax', { x, bus: 'far', pri: 2 }); audience('gasp', .7, .3); }, guest: (g, [id, x]) => { say('v_' + id, { x, bus: 'far', pri: 3, at: .15 }); audience('ooh', .8, .4); }, group: (g, [, x]) => say('puff', { x, v: .5, bus: 'far', p: .7, gap: .5 }),
  flip: () => say('m_warp', { pri: 3 }), roll: (g, [s]) => say('m_roll', { x: s === 0 ? 100 : s === 1 ? 1100 : 600, pri: 2, gap: .2 }), boxed: (g, [x]) => { say('m_crate', { x, pri: 3 }); audience('gasp', .9, .2); },
  open: g => { say('doors', { pri: 3, tuned: 1 }); E.dip(.4, .7, .8); audience('clapL', .8, .3, 1); if (!g.fell) say('cheer', { bus: 'far', v: .7, at: .5, pri: 2 }); }, hunter: () => { say('hunt', { pri: 3, tuned: 1 }); E.dip(.3, 1.2, .5); audience('gasp', .8, .4, 1); if (/tent/.test(asked)) auto = 'hunter'; },
  gate: (g, [x]) => { const t = ac.currentTime; picks.n = t - picks.t < 5 ? (picks.n + 1) % 8 : 0; picks.t = t; say('gate', { x, p: Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][picks.n] / 12), tuned: 1 }); }, finish: (g, [i, place]) => { say(place === 1 ? 'yes' : 'bonus', { v: who(g, i)[1], pri: 2, tuned: 1 }); audience(place === 1 ? 'cheer' : 'clapS', .9, .2); }, swap: () => say('swap', {}), reveal: (g, [x, , ok]) => { say(ok ? 'yes' : 'no', { x, pri: 3, tuned: 1 }); audience(ok ? 'cheer' : 'aww', .9, .25, 1); }, click: () => say('click', {}), bang: (g, [x]) => { say('cannon', { x, pri: 3 }); E.dip(.3, .5, .5); audience('ooh', .9, .4, 1); }, 
};
const who = (g, i) => { const h = g.heroes && g.heroes[i], n = h ? h.id : 'bruno', mine = i < ((g.run && g.run.humans) || 1); return [n, mine ? 1 : .42]; };
const near = (g, x, y) => { let b = null, m = 60; for (const f of g.foes || []) { const d = Math.hypot(f.x - x, f.y - y); if (d < m) { m = d; b = f; } } return b; };
function watch(g) {
  const t = ac.currentTime, people = (g.run && g.run.humans) || 1; if (g !== room) { room = g; zones.clear(); auto = ''; E.M.up = 0; streak.n = 0; if (g.boss) { say('v_' + g.boss.boss, { pri: 3, bus: 'far', at: .5 }) || say('v_any', { pri: 3, at: .5 }); audience('gasp', .8, 1.1, 1); } }
  // warnings: every new danger mark on the floor sounds once, closer to you is louder, a long wait is deeper
  const me = g.heroes && g.heroes[0]; let fresh = 0; for (const z of g.zones || []) if (z.foe && z.t > .15 && !zones.has(z)) { zones.add(z); if (fresh++ < 2 && t > warnAt) { let d = 300; if (me) if (z.shape === 'l') d = Math.abs(-(me.x - z.x) * Math.sin(z.a) + (me.y - z.y) * Math.cos(z.a)); else d = Math.max(0, Math.hypot(me.x - z.x, me.y - z.y) - (z.r || 0)); const v = clamp(1.05 - d / 420, .35, 1); say(z.shape === 'l' ? 'warnL' : z.shape === 'ring' ? 'warnR' : z.kind === 'leap' || z.r > 150 ? 'warnBig' : 'warnC', { x: z.shape === 'l' && me ? me.x : z.x, v, p: clamp(.95 / Math.max(.55, z.t), .72, 1.35), pri: v > .8 ? 3 : 1, gap: .1 }); warnAt = t + .07; } }
  if (zones.size > 60 || !(g.zones || []).length) for (const z of zones) if (!(g.zones || []).includes(z)) zones.delete(z);
  seenT = g.t; let low = 0; for (const h of g.heroes || []) { const mine = h.i < people; if (h.dead || h.out) { h.sndAt = h.at; continue; } if (h.st && !h.st.melee && h.at > (h.sndAt ?? h.at) + .12) say('a_' + h.id, { x: h.x, v: mine ? 1 : .35, gap: .05, pri: mine ? 1 : 0 }); h.sndAt = h.at; if (mine) { if (h.hp < h.max * .3) low = Math.max(low, 1 - h.hp / (h.max * .3) * .6); const v = Math.hypot(h.vx || 0, h.vy || 0); if (h.sndX !== undefined) { const m = Math.hypot(h.x - h.sndX, h.y - h.sndY); if (m > 46 && m < 200) { say('step', { x: h.x, gap: .16, pri: 0, p: h.id === 'bruno' ? .75 : 1 }); h.sndX = h.x; h.sndY = h.y; } else if (m >= 200) { h.sndX = h.x; h.sndY = h.y; } } else { h.sndX = h.x; h.sndY = h.y; } } }
  if (low && !g.over && t > beatAt) { say('heart', { v: .55 + .5 * low, pri: 3 }); beatAt = t + 1.05 - .35 * low; }
  if (g.over && auto !== 'off') auto = '';
  // how dangerous is it now
  let n = 0, elite = 0; for (const f of g.foes || []) if (!f.gone && !f.prop && !f.boss) { n++; if (f.elite) elite = 1; } const b = g.boss && !g.boss.gone ? g.boss : null; if (b) { E.M.up = b.mad ? 1 : 0; mood = clamp((b.mad ? .78 : .36) + n * .02 + low * .15 + (1 - b.hp / b.max) * .2, 0, 1); } else mood = g.open || g.over ? .05 : clamp(.08 + n * .062 + elite * .34 + low * .3 + (g.limit - g.t < 15 ? .2 : 0), 0, 1); E.M.want = mood;
  const mf = low > .5 ? 4200 : 17000; if (mf !== was) { was = mf; if (!paused) E.muffle(mf, .5); }
}
const wakeUp = () => { if (ac && !document.hidden && ac.state !== 'running') ac.resume().catch(() => 0); };
const Sound = {
  /* call on the first click, tap or key. Calling again is free and revives a sleeping page */
  wake() {
    if (failed) return; if (ac) return wakeUp(); const C = root.AudioContext || root.webkitAudioContext; if (!C) { failed = true; return; }
    let K; try { try { ac = new C({ sampleRate: 44100, latencyHint: 'interactive' }); } catch { ac = new C(); } K = kit(ac.sampleRate); info = K.info; E = engine(ac, k => bufs[k], info); } catch { failed = true; ac = null; return; }
    E.setMusic(vol.music); E.setFx(vol.sfx); paint(K); setInterval(tick, 50); document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend().catch(() => 0); else wakeUp(); }); wakeUp();
  },
  /* attacks, warnings, steps and danger are read from the room itself, so an empty list is fine too */
  events(list, g) { if (!E || ac.state !== 'running' || paused || !g) return; watch(g); for (const [n, ...a] of list) { const f = on[n]; if (f) try { f(g, a); } catch (e) { if (Sound.debug) throw e; } } },
  music(mode, act) { const n = mode === 'tent' && room && room.S && act === undefined ? themeOf(mode, room.S.act) : themeOf(mode, act); if (n !== asked) auto = ''; asked = n; if (!/tent|boss|encore|hunter/.test(n) && E) { E.M.want = .3; E.M.up = 0; E.muffle(17000); was = 17000; } if (!/tent|boss|encore|hunter|off/.test(n)) { room = null; zones.clear(); } },
  ui(kind) { say(info && info.fx[kind] ? kind : 'click', { bus: 'ui', pri: 2, gap: kind === 'hover' ? .05 : .03, tuned: kind === 'prize' }); },
  volume(v) { vol = { ...vol, ...v }; if (E) { E.setMusic(clamp(vol.music, 0, 1)); E.setFx(clamp(vol.sfx, 0, 1)); } },
  /* pause menu: the fight goes silent, the music steps into the next room, interface sounds stay */
  pause(p) { paused = !!p; if (!E) return; E.hush(paused); E.muffle(paused ? 520 : 17000, .12); was = null; if (paused) for (const o of E.voices) if (o.bus !== 'ui') E.stop(o, .05); },
  get state() { return { ready: total ? done / total : 0, theme: E ? E.M.name : '', asked, bar: E ? E.M.bar : 0, danger: E ? E.M.danger : 0, voices: E ? E.voices.length : 0, notes: E ? E.M.notes.length : 0 }; },
  lab: { attach(a, e, i) { ac = a; E = e; info = i; total = done = 1; room = null; asked = 'off'; auto = ''; beatAt = warnAt = 0; crowdAt = hurtAt = -9; }, tick, kit, engine, SCORE, read, play, on, themeOf },
};
root.Sound = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
