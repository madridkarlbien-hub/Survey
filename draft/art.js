// Tournament Arc: fighters drawn in ink, with one spot colour for their element. Author: Karl Bien Madrid
(function () {
'use strict';
const K = '#121212', W = '#fff', A = window.Arc;
const p = (d, f = W, w = 3) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const l = (d, w = 3, c = K) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const tone = d => `<path d="${d}" fill="url(#dot)"/>`;
const HAIR = { // [behind the head, in front]
  spike: h => ['', p('M42 58L30 50 39 44 24 32 40 30 32 12 50 20 54 2 66 14 80-2 84 14 102 6 98 24 116 26 102 38 112 50 98 56 94 44 84 50 80 36 68 48 62 36 52 50 48 42Z', h)],
  sweep: h => ['', p('M42 60Q34 40 44 24 56 8 78 12 104 16 100 58L94 46Q90 34 78 32 72 46 50 54L54 44Z', h)],
  long: h => [p('M40 50Q26 96 34 132L48 126 52 136 88 136 92 126 106 132Q114 96 100 50Z', h), p('M42 62Q34 14 70 14 106 14 98 62L92 40 82 50 76 34 62 50 58 38 48 48Z', h)],
  pony: h => [p('M88 22Q128 14 124 60 126 92 108 118 112 78 96 48Z', h), p('M42 60Q36 14 70 14 104 14 98 60L90 40 72 34 56 44Z', h) + p('M84 16l14-4 4 14-12 4z', W)],
  tails: h => [p('M44 34Q14 22 14 62 10 84 24 98 28 76 44 56ZM96 34Q126 22 126 62 130 84 116 98 112 76 96 56Z', h), p('M42 60Q36 14 70 14 104 14 98 60L92 42 80 48 70 34 58 48 48 42Z', h)],
  bob: h => [p('M38 44Q30 80 42 94L98 94Q110 80 102 44Z', h), p('M40 66Q32 14 70 14 108 14 100 66L94 46H78L70 40 62 46H48Z', h)],
  bun: h => [p('M54 12a16 14 0 1 1 32 0a16 14 0 1 1-32 0Z', h), p('M42 54Q40 16 70 16 100 16 98 54 90 32 70 32 50 32 42 54Z', h)],
  mane: h => [p('M38 40L18 40 28 56 12 70 28 78 18 98 40 96 50 108 90 108 100 96 122 98 112 78 128 70 112 56 122 40 102 40Z', h), p('M42 56L36 34 50 28 54 12 68 20 82 10 88 26 104 34 98 56 88 40 70 44 54 40Z', h)],
  mohawk: h => ['', p('M58 32L52 8 64 14 70-4 78 14 90 8 82 32 70 28Z', h) + tone('M46 44Q50 26 58 28L56 34ZM94 44Q90 26 82 28L84 34Z')],
  bald: () => ['', l('M56 34Q62 29 70 29', 2.5)],
};
function eyes(k, c) {
  const big = x => `<ellipse cx="${x}" cy="62" rx="6.5" ry="9" fill="${c}" stroke="${K}" stroke-width="2.5"/><circle cx="${x}" cy="64" r="3.4" fill="${K}"/><circle cx="${x - 2}" cy="58" r="2.6" fill="#fff"/>` + l(`M${x - 9} 55Q${x} 49 ${x + 9} 55`, 4);
  return { big: () => big(57) + big(83) + l('M49 45l14 2M91 45l-14 2', 3.5), wink: () => big(57) + l('M76 58l12 5-12 5', 3.5) + l('M49 44q8-4 14 0M77 46q8-4 14 0'),
    sharp: () => p('M48 57L66 62 62 69 52 67Z', W, 2.5) + p('M92 57L74 62 78 69 88 67Z', W, 2.5) + `<circle cx="59" cy="64" r="3.6" fill="${c}" stroke="${K}" stroke-width="2"/><circle cx="81" cy="64" r="3.6" fill="${c}" stroke="${K}" stroke-width="2"/>` + l('M46 50L65 58M94 50L75 58', 4),
    calm: () => l('M49 63q8 6 15 0M76 63q8 6 15 0', 3.5) + l('M48 50q8-4 15 1M92 50q-8-4-15 1', 3.5), small: () => `<circle cx="58" cy="63" r="3.5" fill="${K}"/><circle cx="82" cy="63" r="3.5" fill="${K}"/>` + l('M47 53l17 4M93 53l-17 4', 6),
    half: () => p('M49 61H65Q64 71 57 71 50 71 49 61Z', W, 2.5) + p('M75 61H91Q90 71 83 71 76 71 75 61Z', W, 2.5) + `<circle cx="57" cy="65" r="3.6" fill="${c}"/><circle cx="83" cy="65" r="3.6" fill="${c}"/>` + l('M47 61H66M74 61H93', 4.5),
    glass: () => p('M46 56H67V70H49ZM73 56H94L91 70H73Z', W, 3) + l('M67 60h6', 3) + tone('M48 58h8l-6 11z') + l('M48 48l16 3M92 48l-16 3', 3.5), glow: () => p('M46 58L66 64 60 70 50 68Z', c, 2) + p('M94 58L74 64 80 70 90 68Z', c, 2) + l('M44 50L66 60M96 50L74 60', 5) }[k]();
}
const TOP = {
  gi: c => p('M48 96L70 108 92 96 104 104 98 148H42L36 104Z', W) + p('M48 96L70 122 92 96 86 93 70 108 54 93Z', c) + p('M42 138H98V148H42Z', K) + l('M62 148l-5 16M68 148l1 14', 5),
  coat: c => p('M46 96L28 176 58 172 70 128 82 172 112 176 94 96Z', c) + tone('M94 96L112 176 82 172 78 140Z') + p('M56 94L70 132 84 94 70 104Z', W) + p('M44 98L52 88 66 104 56 114ZM96 98L88 88 74 104 84 114Z', c),
  robe: c => p('M48 96L26 180H114L92 96Z', c) + tone('M92 96L114 180H84L78 104Z') + p('M52 94L72 130 66 136 44 100ZM88 94L62 134 70 140 96 100Z', W) + p('M38 134H102L105 146H35Z', K),
  armor: c => p('M46 96H94L100 150H40Z', K) + p('M50 98H90L86 128 70 138 54 128Z', c) + tone('M70 98H90L86 128 70 138Z') + p('M48 92Q20 90 20 118L44 122Z', c) + p('M92 92Q120 90 120 118L96 122Z', c) + p('M40 142H100V152H40Z', W),
  sport: c => p('M48 96H92L100 146H40Z', c) + p('M62 96H78L76 146H64Z', W) + l('M70 98V146', 2.5) + tone('M78 96H92L100 146H76Z') + l('M44 122l18 2M96 122l-18 2', 4, W),
  hood: c => p('M44 88Q70 116 96 88L104 104 100 150H40L36 104Z', K) + l('M60 106v18M80 106v18', 3.5, c) + p('M52 128H88L84 146H56Z', c),
  suit: c => p('M48 96H92L100 154H40Z', K) + p('M58 94L70 124 82 94Z', W) + p('M66 100H74L77 122 70 130 63 122Z', c) + l('M58 95L70 126 82 95', 3, W),
};
const EXTRA = { // [behind, in front]
  band: c => ['', p('M43 40Q70 28 97 40L97 48Q70 37 43 48Z', c) + p('M97 42L120 34 114 46 124 54 97 49Z', c)], scar: () => ['', l('M86 68l8 12M84 76l10-4', 2.5)],
  pipe: c => ['', l('M76 82L98 90', 4) + p('M96 84h9v10h-9z', c) + l('M101 80q8-8 0-16t4-16', 2.5)], horns: () => [p('M44 34Q22 24 26 0 42 6 56 22ZM96 34Q118 24 114 0 98 6 84 22Z', W), ''],
  goggles: c => ['', p('M44 30Q70 18 96 30L95 42Q70 30 45 42Z', K) + p('M50 28h16v12H50zM74 28h16v12H74z', c)], patch: () => ['', p('M74 56H94L88 71H78Z', K) + l('M94 56L98 50M74 57L46 38', 3)],
  bolt: c => ['', p('M84 18L96 6 92 18 104 16 88 34 91 23Z', c)], beard: () => ['', p('M50 74Q48 104 70 122 92 104 90 74 80 84 70 80 60 84 50 74Z', W) + l('M62 84q8 5 16 0', 2.5)],
  shell: c => ['', p('M62 104a8 8 0 1 1 16 0L70 116Z', c)], moon: () => ['', p('M70 18a11 11 0 1 0 9 16 9 9 0 1 1-9-16Z', W, 2.5)], plaster: () => ['', p('M61 73L79 70 80 76 62 79Z', W, 2.5)],
  umbrella: c => [p('M104 40Q126 6 138 50Q121 42 104 40Z', c) + l('M121 44L106 150', 4), ''], scarf: c => [p('M50 92L10 104 20 112 8 124 54 108Z', c), p('M46 88Q70 104 94 88L96 100Q70 116 44 100Z', c)],
  mask: () => ['', p('M47 72Q70 66 93 72L86 87 70 95 54 87Z', K) + l('M70 72V92', 1.5, W)], beads: c => ['', [46, 54, 63, 72, 81, 89].map((x, i) => `<circle cx="${x + 2}" cy="${[100, 110, 116, 117, 112, 102][i]}" r="5.5" fill="${c}" stroke="${K}" stroke-width="2.5"/>`).join('')],
  feather: c => ['', p('M96 34Q122 22 120-2 100 4 92 28Z', c) + l('M95 32L114 6', 2)], book: c => ['', p('M84 118L112 112 116 142 88 148Z', c) + l('M89 124l20-4M90 131l20-4', 2.5, W)],
  flame: c => [p('M20 60Q8 46 20 28 22 40 32 44 34 60 20 60ZM112 46Q102 32 114 14 116 26 126 30 128 46 112 46Z', c), ''],
};
function fighter(id, o = {}) {
  const f = A.byId[id], k = f.look, c = A.ELEMENTS[f.el].color, hc = { bida: c, karibal: K, sensei: W, kalasag: K, pilyo: c }[f.tr], [hb, hf] = HAIR[k.hair](hc), [xb, xf] = EXTRA[k.extra](c), wide = f.tr === 'kalasag';
  const face = p('M44 46Q42 72 56 85L70 93 84 85Q98 72 96 46 92 22 70 22 48 22 44 46Z', W) + tone('M90 38Q96 50 94 64 90 78 80 87L84 74Q92 60 90 38Z') + (k.eye === 'glow' ? tone('M45 44H95L92 70H48Z') : '');
  const legs = p('M48 146H69L66 184H46Z', f.tr === 'karibal' ? K : W) + p('M71 146H92L94 184H74Z', f.tr === 'karibal' ? K : W) + p('M42 182H67V194H38ZM73 182H98L102 194H73Z', K);
  const arms = p('M40 102L24 138 34 144 50 118Z', { gi: W, coat: c, robe: c, sport: c, hood: K, suit: K, armor: W }[k.top]) + p('M100 102L116 138 106 144 90 118Z', { gi: W, coat: c, robe: c, sport: c, hood: K, suit: K, armor: W }[k.top]) + `<circle cx="28" cy="144" r="7.5" fill="#fff" stroke="${K}" stroke-width="3"/><circle cx="112" cy="144" r="7.5" fill="#fff" stroke="${K}" stroke-width="3"/>`;
  const mouth = k.extra === 'beard' || k.extra === 'mask' ? '' : { bida: p('M62 76H78Q76 86 70 86 64 86 62 76Z', K, 2), pilyo: l('M61 77q9 7 18-2', 3), karibal: l('M64 80h12', 3), sensei: l('M63 79q7 4 14 0', 3), kalasag: l('M61 81q9-5 18 0', 3.5) }[f.tr];
  const body = wide ? `<g transform="translate(-14 0) scale(1.2 1)">` : '<g>';
  return `<svg viewBox="${o.bust ? '14 -8 112 112' : '0 -8 140 206'}" aria-hidden="true"${o.cls ? ` class="${o.cls}"` : ''}>${xb}${hb}${body}${legs}${arms}${TOP[k.top](c)}</g>${face}${eyes(k.eye, c)}${mouth}${k.eye === 'glow' ? '' : l('M69 71l2 3', 2)}${hf}${xf}</svg>`;
}
function lines(c = K, n = 44) { let s = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.sin(i * 7.3) * .05, w = .012 + (i * 37 % 11) / 420, r = 170 + (i * 53 % 70); s += `M${400 + Math.cos(a) * r * 1.5} ${225 + Math.sin(a) * r}L${400 + Math.cos(a - w) * 900} ${225 + Math.sin(a - w) * 900}L${400 + Math.cos(a + w) * 900} ${225 + Math.sin(a + w) * 900}Z`; } return `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${s}" fill="${c}"/></svg>`; }
window.Ink = { fighter, lines };
})();
