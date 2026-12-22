// Aswang sa Baryo: all drawings, as SVG strings. Author: Karl Bien Madrid
(function () {
'use strict';
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const dark = (c, t = .35) => mix(c, '#0a1a18', t);

const palm = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-5 0Q4-70-6-140l9-1Q14-68 7 0Z"/>${[-160, -125, -80, -40, -10, 25].map(a => `<path transform="translate(-2 -140) rotate(${a})" d="M0 0Q38-26 80 6Q42-6 0 7Z"/>`).join('')}<circle cx="-7" cy="-132" r="6"/><circle cx="6" cy="-131" r="6"/></g>`;
const hut = (x, y, s, wall, roof, lit) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path fill="${dark(wall, .6)}" d="M-44 0h6v-26h-6zM38 0h6v-26h-6zM-3 0h6v-26h-6z"/><path fill="${wall}" d="M-50-74H50V-24H-50Z"/><path fill="${dark(wall)}" d="M8-74H50V-24H8Z"/>
  <path fill="${lit}" d="M-32-62h26v24h-26z"/><path stroke="${dark(wall, .7)}" stroke-width="3" d="M-19-62v24M-32-50h26"/><path fill="${dark(wall, .7)}" d="M18-60h20v36H18z"/>
  <path fill="${roof}" d="M-66-68Q-34-88-20-124H20Q34-88 66-68Q0-78-66-68Z"/><path fill="${dark(roof)}" d="M4-124H20Q34-88 66-68Q36-74 12-74Z"/></g>`;

function scene(p) {
  const e = Math.max(0, (p - .55) / .45), top = mix('#081f1e', '#3f6472', e), mid = mix('#14433b', '#d98876', e), low = mix('#3b7a5c', '#f6cda4', e);
  const far = mix('#0f3631', '#5a6b68', e), hill = mix('#0b2a26', '#3d5a50', e), land = mix('#12352b', '#4a6b48', e), front = mix('#0a211c', '#2b4634', e);
  const wall = mix('#6e5236', '#a07a50', e), roof = mix('#4a3f2a', '#7d6a42', e), lit = '#ffd98a', mx = 120 + p * 560, my = 118 - Math.sin(p * Math.PI) * 58;
  const stars = [[40, 40], [95, 90], [170, 28], [230, 84], [290, 40], [350, 100], [415, 26], [480, 78], [545, 38], [600, 96], [668, 30], [735, 70], [770, 120], [20, 130], [385, 60], [520, 118]];
  return `<svg viewBox="0 0 800 460" aria-hidden="true"><defs><linearGradient id="sk" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".55" stop-color="${mid}"/><stop offset=".78" stop-color="${low}"/></linearGradient>
  <radialGradient id="hl"><stop stop-color="#fff4cf" stop-opacity=".5"/><stop offset="1" stop-color="#fff4cf" stop-opacity="0"/></radialGradient><radialGradient id="lp"><stop stop-color="#ffcf73" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf73" stop-opacity="0"/></radialGradient>
  <linearGradient id="rv" x2="0" y2="1"><stop stop-color="${mix('#4f9a86', '#f3b99c', e)}"/><stop offset="1" stop-color="${mix('#12403c', '#5f8790', e)}"/></linearGradient></defs>
  <path fill="url(#sk)" d="M0 0h800v460H0z"/><g fill="#eef6e4" opacity="${1 - e}">${stars.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1 + i % 3 * .6}"/>`).join('')}</g>
  <circle cx="${mx}" cy="${my}" r="110" fill="url(#hl)"/><circle cx="${mx}" cy="${my}" r="40" fill="#f7f0d2"/><path fill="#ddd5b0" d="M${mx - 14} ${my - 16}a9 9 0 1 0 .1 0M${mx + 12} ${my + 6}a12 12 0 1 0 .1 0M${mx + 14} ${my - 24}a5 5 0 1 0 .1 0"/>
  <path fill="${far}" d="M0 236Q90 150 190 214Q280 130 400 218Q520 160 610 222Q700 170 800 226V460H0Z"/><path fill="${hill}" d="M0 262Q160 214 330 256Q520 222 800 258V460H0Z"/>
  ${palm(38, 288, .95, front)}${palm(248, 276, .7, hill)}${palm(560, 270, .75, hill)}
  <path fill="${land}" d="M0 286Q220 258 440 280Q640 262 800 276V460H0Z"/>
  <g stroke="${mix('#5f9a62', '#c5c27a', e)}" stroke-width="2.5" fill="none">${Array.from({ length: 5 }, (_, r) => Array.from({ length: 15 - r }, (_, i) => `<path d="M${586 + i * 15 - r * 5} ${294 + r * 13}q-2-9-5-12m5 12q1-10 4-13"/>`).join('')).join('')}</g>
  <path fill="url(#rv)" d="M470 460Q560 396 660 392Q740 388 800 366V460Z"/><path stroke="#dff3e2" stroke-opacity=".45" stroke-width="2.5" d="M590 432h54M660 414h38M712 436h50M560 450h30"/>
  <path fill="${mix('#c9bfa2', '#efe0bf', e)}" d="M76 296V200h64v96z"/><path fill="${mix('#8f8a78', '#cdb998', e)}" d="M118 296V200h22v96z"/><path fill="${roof}" d="M66 202l42-36 42 36z"/><path fill="${mix('#c9bfa2', '#efe0bf', e)}" d="M140 296V236h54v60z"/><path fill="${dark(roof, .2)}" d="M136 238l14-22h40l14 22z"/><path fill="${front}" d="M96 296v-28a12 12 0 0 1 24 0v28z"/><circle cx="108" cy="220" r="8" fill="${lit}"/><path stroke="${mix('#c9bfa2', '#efe0bf', e)}" stroke-width="4" d="M108 168v-26M99 151h18"/><path fill="${lit}" d="M158 256h16v18h-16z"/>
  <circle cx="318" cy="314" r="96" fill="url(#lp)"/>${hut(312, 362, 1.05, wall, roof, lit)}<path fill="${mix('#a33f35', '#c85a48', e)}" d="M256 300h52l8 16h-68z"/><path fill="${mix('#d8cfae', '#ffffff', e)}" d="M269 300h13l2 16h-15zM295 300h13l8 16h-16z"/>
  <g transform="translate(458 352)"><path fill="${dark(wall, .4)}" d="M-30-58h6V0h-6zM24-58h6V0h-6z"/><path fill="${roof}" d="M-42-54L0-80L42-54Z"/><path stroke="#cbb98c" stroke-width="2" d="M0-60v28"/><path fill="${dark(wall, .2)}" d="M-8-34H8l-2 13H-6z"/><path fill="${mix('#6f7d72', '#b0ac98', e)}" d="M-34-20h68L29 10h-58z"/><ellipse cy="-20" rx="34" ry="8" fill="#071412"/><path stroke="${mix('#4b574f', '#8c8a78', e)}" stroke-width="2" d="M-31-6h62M-14-6V8M12-6V8M-22-18v11M0-13v7M22-18v11"/></g>
  <path fill="${front}" d="M0 412Q90 380 190 420Q330 446 470 440Q440 452 430 460H0Z"/>${palm(770, 330, 1.25, front)}</svg>`;
}

function figure(p, turned) {
  const h = p.old ? '#c9c6ba' : '#1c1513', H = dark(h, p.old ? .2 : .5), s = p.skin, S = dark(s, .28), c = p.cloth, C = dark(c, .28), l = p.low, L = dark(l, .3), long = p.hair === 'long', f = p.sex === 'f';
  const foot = x => p.feet === 'yapak' ? `<path fill="${s}" d="M${x - 8} 172q8-8 17 0v3h-17z"/>` : p.feet === 'bakya'
    ? `<path fill="${s}" d="M${x - 6} 168q7-6 13 0v3h-13z"/><path fill="#c79a5b" d="M${x - 10} 171h20v4h-3v4h-5v-4h-5v4h-6z"/><path stroke="#a8323c" stroke-width="4" d="M${x - 5} 169h11"/>`
    : `<path fill="${s}" d="M${x - 7} 170q8-7 15 0v3h-15z"/><path fill="#2f77a8" d="M${x - 10} 173h20v4h-20z"/><path stroke="#2f77a8" stroke-width="2.5" d="M${x - 4} 173l4-5 4 5" fill="none"/>`;
  const legs = f ? `<path fill="${l}" d="M31 104h38l11 62H20z"/><path fill="${L}" d="M54 104h15l11 62H58z"/>` : `<path fill="${l}" d="M31 104h38l-3 60H53l-3-40-3 40H34z"/><path fill="${L}" d="M54 104h15l-3 60H54z"/>`;
  const eyes = turned ? '<path fill="#e3261f" d="M39 41h8v4h-8zM53 41h8v4h-8z"/>' : '<circle cx="43" cy="43" r="2.3" fill="#1b1210"/><circle cx="57" cy="43" r="2.3" fill="#1b1210"/>';
  const prop = { tabako: `<path fill="#6b4022" d="M56 54l20 5-1 5-20-6z"/><circle cx="76" cy="62" r="3" fill="#ff8a3c"/><path stroke="#dfe7df" stroke-opacity=".7" stroke-width="2.5" fill="none" d="M79 56q8-8 2-16t4-16"/>`,
    sampagita: `<path stroke="#6f9a58" stroke-width="2" fill="none" d="M37 66q13 38 26 0"/>${[[37, 68], [40, 76], [45, 83], [51, 86], [57, 82], [61, 75], [63, 67]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fffdf2"/>`).join('')}`,
    luya: `<path fill="#a9793f" d="M66 98h28l-5 22H71z"/><path stroke="#7c5427" stroke-width="2" fill="none" d="M67 105h26M69 112h22M68 98q12-20 24 0"/><path fill="#e8c07a" d="M70 98q2-9 8-6 3-8 8-2 7-1 5 8z"/>` }[p.scent];
  return `<svg viewBox="0 0 100 182" aria-hidden="true"><ellipse cx="50" cy="176" rx="36" ry="5" fill="#04100e" opacity=".45"/>
  ${long ? `<path fill="${H}" d="M29 34Q24 78 31 100Q50 108 69 100Q76 78 71 34Z"/>` : ''}${foot(41)}${foot(60)}${legs}
  <path fill="${S}" d="M24 72l-7 36 8 2 8-28zM76 72l7 34-8 2-8-26z"/><circle cx="21" cy="111" r="5" fill="${s}"/><circle cx="79" cy="109" r="5" fill="${s}"/>
  <path fill="${c}" d="M42 60h16l16 6 5 24-10 3-2 17H33l-2-17-10-3 5-24z"/><path fill="${C}" d="M56 60h2l16 6 5 24-10 3-2 17H57z"/>${f ? `<path fill="${dark(c, .12)}" d="M36 62l14 17 14-17 5 3-19 24-19-24z"/>` : `<path stroke="${C}" stroke-width="2" d="M50 64v44"/>`}
  <path fill="${S}" d="M44 52h12v11q-6 6-12 0z"/><ellipse cx="50" cy="40" rx="17" ry="19" fill="${s}"/><path fill="${S}" d="M58 24q9 5 9 16t-10 18q5-17 1-34z" opacity=".6"/>
  <path fill="${h}" d="${long ? 'M31 46Q26 16 50 17Q74 16 69 46Q66 32 52 28Q38 32 31 46Z' : 'M32 38Q29 16 50 17Q71 16 68 38Q64 29 50 28Q37 29 32 38Z'}"/>${eyes}
  <path stroke="${H}" stroke-width="2" fill="none" d="M39 37q4-3 8 0M53 37q4-3 8 0"/>${turned ? '<path fill="#2a0c0c" d="M41 50h18q-9 11-18 0z"/><path fill="#fff" d="M43 50l2 5 2-5zM53 50l2 5 2-5z"/>' : `<path stroke="${dark(s, .55)}" stroke-width="2" fill="none" d="M45 51q5 3 10 0"/>`}
  ${p.old ? `<path stroke="${S}" stroke-width="1.5" fill="none" d="M38 47l-3 4M62 47l3 4"/>` : ''}${p.hat ? '<path fill="#d9bd78" d="M18 30Q50-14 82 30Q50 20 18 30Z"/><path fill="#b0924f" d="M50 8Q70 12 82 30Q66 24 50 23Z"/>' : ''}${prop}</svg>`;
}

const wing = (c, d) => `<path fill="${c}" d="M0 0Q34-66 118-74Q104-58 108-38Q88-44 80-20Q62-34 52-6Q36-20 22 14Z"/><path stroke="${d}" stroke-width="2.5" fill="none" d="M2 0Q46-44 118-74M20-14Q60-34 108-38M14-6Q44-20 80-20"/>`;
const eyes2 = (x, y, g = 9) => `<circle cx="${x - g}" cy="${y}" r="4" fill="#ff3b2e"/><circle cx="${x + g}" cy="${y}" r="4" fill="#ff3b2e"/>`;
const BEAST = {
  manananggal: `<g transform="translate(200 150)"><g transform="translate(18 -10)">${wing('#16211f', '#3a4a45')}</g><g transform="translate(-18 -10) scale(-1 1)">${wing('#16211f', '#3a4a45')}</g><path fill="#0c1412" d="M-24-60Q-34 0-26 26H26Q34 0 24-60Z"/><path fill="#8f1d22" d="M-22 24H22L16 40 12 34 8 62 2 38-4 70-9 38-15 54z"/><path fill="#7a4a33" d="M-20-14H20L22 26H-22Z"/><path fill="#7a4a33" d="M-20-12L-50 26-62 20-56 34-66 38-44 40-12 6zM20-12L50 26 62 20 56 34 66 38 44 40 12 6z"/><ellipse cy="-36" rx="17" ry="20" fill="#7a4a33"/><path fill="#0c1412" d="M-19-30Q-22-60 0-60T19-30Q14-48 0-48T-19-30Z"/>${eyes2(0, -36, 7)}<path fill="#2a0c0c" d="M-9-26H9Q0-12-9-26z"/><path stroke="#c2303a" stroke-width="3" fill="none" d="M0-22Q4 0-6 20"/></g>`,
  wakwak: `<g transform="translate(200 142)"><g transform="translate(14 0) scale(1.15)">${wing('#1c1a26', '#4a4560')}</g><g transform="translate(-14 0) scale(-1.15 1.15)">${wing('#1c1a26', '#4a4560')}</g><path fill="#14121d" d="M-26-20Q0-44 26-20Q30 30 0 74Q-30 30-26-20Z"/><path fill="#14121d" d="M-10 60L-22 96 0 80 22 96 10 60z"/><path fill="#c99a4a" d="M-14 58l-4 18-6-4m6 4l0 8m0-8l7 4M14 58l4 18 6-4m-6 4l0 8m0-8l-7 4" stroke="#c99a4a" stroke-width="3"/><path fill="#14121d" d="M-24-26Q-26-66 0-68T24-26Q0-6-24-26Z"/>${eyes2(0, -42, 9)}<path fill="#c99a4a" d="M-7-36H7L0-14z"/></g>`,
  sigbin: `<g transform="translate(200 180)"><path stroke="#241c18" stroke-width="9" fill="none" d="M84-34Q150-60 134-108Q128-128 112-118" stroke-linecap="round"/><path fill="#241c18" d="M-70-20Q-60-78 10-74Q86-74 92-22L98 52H80L72 6Q20 18-22 6L-34 52H-52L-50 4Z"/><path fill="#17110e" d="M-50 4L-56 52H-72L-68-14zM72 6L62 52H48L56-2z"/><path fill="#241c18" d="M-34-6Q-62 6-58 34Q-40 52-20 34Q-14 8-34-6Z"/><path fill="#3a2d26" d="M-54 16L-98-2Q-84 34-54 30zM-20 16L18 6Q8 38-22 32z"/>${eyes2(-38, 20, 8)}<path fill="#f3ead2" d="M-48 32l3 8 3-8 3 8 3-8 3 8 3-8z"/></g>`,
  balbal: `<g transform="translate(200 150)"><path fill="#20302a" d="M-34 78Q-66 0-30-34Q0-56 34-32Q62 0 36 78H16L6 34-10 78Z"/><path fill="#17231e" d="M10-40Q62 0 36 78H16L6 34Z"/><path fill="#5f7a62" d="M-36-14Q-78 22-70 62L-84 88-72 80-70 98-62 80-52 92-56 62Q-52 30-24 14zM38-14Q80 22 72 62L86 88 74 80 72 98 64 80 54 92 58 62Q54 30 26 14z"/><ellipse cx="-4" cy="-42" rx="23" ry="21" fill="#5f7a62"/><path fill="#0f1713" d="M-28-40Q-34-70-4-66Q24-68 20-38Q12-54-4-52Q-20-54-28-40Z"/>${eyes2(-4, -42, 9)}<path fill="#1a0d0d" d="M-18-32H10Q-4-16-18-32z"/><path stroke="#b5343f" stroke-width="6" fill="none" stroke-linecap="round" d="M-4-26Q-10 4 6 20T0 50"/></g>`,
};
const beast = k => `<svg viewBox="0 0 400 260" role="img" aria-label="${k}"><path fill="#0c2a26" d="M0 0h400v260H0z"/><circle cx="200" cy="124" r="112" fill="#f2ebca"/><path fill="#ddd4ac" d="M140 70a20 20 0 1 0 .1 0M266 140a26 26 0 1 0 .1 0M240 52a10 10 0 1 0 .1 0"/>${BEAST[k]}<path fill="#061613" d="M0 236Q100 216 200 232T400 226V260H0Z"/></svg>`;
window.Art = { scene, figure, beast };
})();
