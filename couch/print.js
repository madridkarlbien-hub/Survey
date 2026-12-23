// Share or Steal: hands and props are 3D shapes, printed in two inks like a risograph poster.
// Author: Karl Bien Madrid
(function () {
'use strict';
const BLUE = '#1257d6', RED = '#ff4b4f', PAPER = '#f5efdf', DARK = '#17144a';
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float; uniform vec2 R; uniform vec4 V; uniform vec4 C; uniform vec4 P; float M;
// V: view x, y, height, pitch | C: finger curls | P: kind, thumb, roll, spread
float bx(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cp(vec3 p, vec3 a, vec3 b, float r, float s){ vec3 q=p-a,d=b-a; float h=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*h)-mix(r,s,h); }
float cy(vec3 p, float r, float h, float e){ vec2 d=vec2(length(p.xz)-r+e,abs(p.y)-h+e); return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float sm(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec2 rt(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
bool is(float a){ return abs(P.x-a)<.5; } void add(inout float d,float e,float m){ if(e<d){ d=e; M=m; } }
float hand(vec3 p){ p.yz=rt(p.yz,P.z); float d=bx(p-vec3(.02,0.,0.),vec3(.44,.15,.4),.14); d=sm(d,cp(p,vec3(-.35,0.,0.),vec3(-.9,0.,0.),.23,.2),.14); d=sm(d,cp(p,vec3(-.2,-.05,.2),vec3(.05,-.07,.34),.17,.15),.1);
  for(int i=0;i<4;i++){ float f=float(i),z=.29-f*.2,c=i==0?C.x:i==1?C.y:i==2?C.z:C.w,l=i==1||i==2?1.08:i==3?.82:.98; vec3 a=vec3(.42,.02,z); float g=c*.95,y=(1.5-f)*P.w; vec3 b=a+vec3(cos(g),-sin(g),y)*.33*l; g+=c*1.25; vec3 e=b+vec3(cos(g),-sin(g),y)*.23*l; g+=c*.9; vec3 h=e+vec3(cos(g),-sin(g),y)*.17*l;
    float k=min(cp(p,a,b,.105,.095),min(cp(p,b,e,.097,.088),cp(p,e,h,.088,.074))); d=sm(d,k,.035); }
  float t=P.y; vec3 a=vec3(.0,-.05,.36), b=a+mix(vec3(.2,.02,.3),vec3(.26,-.12,.02),t), e=b+mix(vec3(.24,.04,.13),vec3(.22,-.06,-.2),t); d=sm(d,min(cp(p,a,b,.125,.1),cp(p,b,e,.1,.082)),.07); M=1.;
  add(d,cp(p,vec3(-1.05,0.,0.),vec3(-4.6,0.,0.),.31,.42),2.); add(d,cp(p,vec3(-.98,0.,0.),vec3(-1.2,0.,0.),.33,.33),3.); return d; }
float map(vec3 p){ float d=9.; M=1.; if(P.x<.5) return hand(p);
  if(is(1.)){ vec3 q=p; q.xy=rt(q.xy,1.5708); d=cy(q,.17,.62,.08)+.012*sin(q.y*26.+q.x*9.); M=5.; }
  if(is(2.)){ d=max(abs(length(p-vec3(0.,1.75,0.))-1.9)-.03,p.y-.02); M=1.; add(d,cy(p-vec3(0.,-.14,0.),.42,.05,.02),6.); }
  if(is(3.)){ add(d,bx(p-vec3(0.,-.25,0.),vec3(.62,.42,.5),.02),5.); vec3 q=p-vec3(0.,.42,0.); float r=max(dot(vec2(abs(q.x),q.y),vec2(.62,.785))-.27,max(-q.y-.28,abs(q.z)-.66)); add(d,r-.01,2.); add(d,bx(p-vec3(.2,-.35,.5),vec3(.14,.32,.03),.01),4.); add(d,bx(p-vec3(-.26,-.2,.5),vec3(.17,.15,.03),.01),3.); add(d,bx(p-vec3(-.3,.62,-.1),vec3(.1,.28,.1),.01),4.); }
  if(is(4.)){ vec3 q=p; float a=atan(q.x,q.y),r=length(q.xy),s=mod(a+.6283,1.2566)-.6283; vec2 k=vec2(abs(sin(s)),cos(s))*r; float e=dot(k-vec2(0.,.82),normalize(vec2(.62,.42))); d=max(e*.8,abs(q.z)-.22+r*.2); M=2.; }
  if(is(5.)){ d=cy(p,.2,.62,.03); M=2.; add(d,cy(p-vec3(0.,.3,0.),.215,.05,.01),3.); add(d,cy(p-vec3(0.,-.3,0.),.215,.05,.01),3.); add(d,cp(p,vec3(0.,.6,0.),vec3(.12,.95,0.),.035,.03),4.); }
  if(is(6.)){ float r=.5+p.y*.18; d=max(abs(length(p.xz)-r)-.03,abs(p.y)-.55)*.9; M=3.; add(d,cy(p-vec3(0.,.33,0.),.52,.02,.01),6.); add(d,max(abs(length(p.xy-vec2(0.,.5))-.58)-.02,max(abs(p.z)-.02,.5-p.y)),4.); }
  if(is(7.)){ d=cy(p-vec3(0.,-.15,0.),.95,.3,.05); M=5.; float a=atan(p.x,p.z); add(d,cy(p-vec3(0.,.17,0.),.98,.07+.05*sin(a*9.),.05),1.); for(int i=0;i<8;i++){ float f=float(i)*.7854; add(d,length(p-vec3(sin(f)*.72,.3,cos(f)*.72))-.1,2.); } }
  if(is(8.)){ add(d,max(bx(p-vec3(0.,.35,0.),vec3(.13,.75,.02),.01),p.x*.75+p.y*.3-.34),6.); add(d,bx(p-vec3(0.,-.68,0.),vec3(.1,.32,.07),.05),4.); }
  if(is(9.)||is(10.)){ d=bx(p,vec3(.78,.22,.4),.04); M=is(9.)?5.:2.; add(d,bx(p-vec3(0.,0.,.39),vec3(.5,.09,.03),.02),is(9.)?6.:3.); }
  if(is(11.)){ d=cy(p.xzy,.5,.07,.03); M=5.; add(d,cy(p.xzy-vec3(0.,.06,0.),.36,.03,.01),2.); }
  if(is(12.)){ float r=.24+.42*smoothstep(.35,-.5,p.y)*smoothstep(-.6,-.2,-abs(p.y+.1)+.3); d=max(abs(length(p.xz)-(.22+.4*pow(clamp(.5-p.y,0.,1.),2.2)))-.04,abs(p.y)-.5)*.7; M=2.; d=min(d,max(length(p-vec3(0.,.42,0.))-.27,-p.y+.35)); add(d,length(p-vec3(0.,.72,0.))-.1,3.); add(d,length(p-vec3(0.,-.55,0.))-.13,4.); }
  if(is(13.)){ d=cy(p-vec3(0.,-.1,0.),.2,.62,.04)+.012*sin(atan(p.x,p.z)*5.+p.y*4.); M=5.; add(d,cp(p,vec3(0.,.5,0.),vec3(.02,.66,0.),.022,.018),4.); add(d,cy(p-vec3(0.,-.74,0.),.5,.05,.03),3.); }
  if(is(14.)){ float r=.2+.3*pow(abs(sin((p.y+.75)*2.1)),1.4); d=(length(p.xz)-r)*.6; d=max(d,abs(p.y)-.75); M=3.; add(d,(abs(length(p.xz)-r-.0)-.03)*.6+step(.1,abs(p.y-.05)),2.); }
  if(is(15.)){ d=cp(p,vec3(0.,.1,0.),vec3(0.,-.85,0.),.12,.08); M=4.; add(d,length(p-vec3(0.,.36,0.))-.28,2.); add(d,cy(p-vec3(0.,.15,0.),.2,.05,.02),3.); }
  if(is(16.)){ d=bx(p,vec3(.5,.42,.5),.03); M=2.; add(d,bx(p-vec3(0.,.38,0.),vec3(.55,.12,.55),.03),2.); add(d,bx(p,vec3(.1,.52,.565),.01),3.); add(d,min(cp(p,vec3(0.,.52,0.),vec3(.3,.74,0.),.05,.13),cp(p,vec3(0.,.52,0.),vec3(-.3,.74,0.),.05,.13)),3.); }
  return d; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y*V.z+V.xy; vec3 ro=vec3(uv,3.), rd=vec3(0.,0.,-1.); ro.yz=rt(ro.yz,V.w); rd.yz=rt(rd.yz,V.w); if(P.x>.5&&P.w>0.){ ro.xz=rt(ro.xz,P.w); rd.xz=rt(rd.xz,P.w); }
  float t=0.; bool hit=false; vec3 p; for(int i=0;i<110;i++){ p=ro+rd*t; float d=map(p); if(d<.003){ hit=true; break; } t+=d*.85; if(t>6.5) break; } if(!hit){ gl_FragColor=vec4(0.); return; }
  float m=M; vec2 e=vec2(.004,0.); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); vec3 l=normalize(vec3(-.35,.75,.65)); l.yz=rt(l.yz,V.w*.5); float s=dot(n,l)*.62+.38; float k=.05,o=1.; for(int i=0;i<16;i++){ float d=map(p+n*.015+l*k); o=min(o,7.*d/k); if(o<.01) break; k+=max(d,.03); if(k>1.4) break; } s*=mix(.45,1.,clamp(o,0.,1.));
  gl_FragColor=vec4(m/8.,clamp(s,0.,1.),clamp((6.5-t)/6.5,0.,1.),1.); }`;
let gl, cv, U = {}, ok; const cache = new Map();
function init() { if (gl) return ok; cv = document.createElement('canvas'); gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false }); if (!gl) { gl = {}; return ok = false; } const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(o)); return ok = false; } gl.attachShader(pr, o); }
  gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); for (const k of 'RVCP') U[k] = gl.getUniformLocation(pr, k); return ok = true; }
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), I = { b: rgb(BLUE), r: rgb(RED), p: rgb(PAPER) }, mul = (a, b) => a.map((v, i) => v * b[i] / 255), BOTH = mul(I.b, I.r);
// How dark each material prints on the [red, blue] plates.
const MAT = [null, [.04, .06], [.95, .12], [.12, .95], [.95, .95], [.42, .05], [.05, .38]];
const POSE = { flat: [[.12, .08, .1, .18], .25, 0, .1], palm: [[.18, .14, .16, .25], .05, 3.14, .12], grab: [[.75, .72, .74, .8], .7, 0, .03], fist: [[1.35, 1.35, 1.35, 1.35], 1, .2, 0], point: [[.02, 1.3, 1.35, 1.35], .0, -1.2, 0], stop: [[.06, .02, .05, .1], .1, -1.45, .13], hold: [[1, 1, 1, 1], .85, -1.3, 0], pinch: [[.8, .95, 1.1, 1.2], .8, -.5, 0] };
function shoot(w, h, v, c, p) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h); gl.uniform2f(U.R, w, h); gl.uniform4f(U.V, ...v); gl.uniform4f(U.C, ...c); gl.uniform4f(U.P, ...p); gl.drawArrays(gl.TRIANGLES, 0, 3); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; }
const dot = (i, j, a, g) => { const c = Math.cos(a), s = Math.sin(a), u = (((i * c + j * s) / g) % 1 + 1) % 1 - .5, v = (((j * c - i * s) / g) % 1 + 1) % 1 - .5; return Math.sqrt(u * u + v * v); };
function plate(w, h, b, fn) { const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'), im = x.createImageData(w, h), D = im.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, q = ((h - 1 - j) * w + i) * 4; let edge = false; const inn = b[k + 3] > 0, m = Math.round(b[k] / 255 * 8); for (const [u, v] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const a = i + u, c = j + v; if (a < 0 || c < 0 || a >= w || c >= h) continue; const z = (c * w + a) * 4; if (inn !== b[z + 3] > 0 || inn && (b[k + 2] - b[z + 2] > 5 || Math.round(b[z] / 255 * 8) !== m && u + v > 0)) { edge = true; break; } } const c = fn(i, h - 1 - j, inn, m, b[k + 1] / 255, edge); if (c) { D[q] = c[0]; D[q + 1] = c[1]; D[q + 2] = c[2]; D[q + 3] = 255; } } x.putImageData(im, 0, 0); return o; }
const HW = 760, HH = 330, HV = 2.5; // hand frame: 1 unit = 132 px, wrist to the left
function hand(pose, who) { const id = 'h' + pose + who; if (cache.has(id)) return cache.get(id); let o = { ink: document.createElement('canvas'), mask: document.createElement('canvas') }; if (init()) { const [c, th, roll, sp] = POSE[pose], b = shoot(HW, HH, [-1.6, 0, HV, pose === 'point' || pose === 'stop' || pose === 'hold' ? -.35 : -.85], c, [0, th, roll, sp]), ink = who ? I.r : I.b, ang = who ? 1.25 : .3;
    o = { ink: plate(HW, HH, b, (i, j, n, m, s, e) => { if (e) return ink; if (!n) return null; const t = m === 2 ? (who ? ((i + 4000) % 34 < 15 ? .95 : .3) : .9) : m === 3 ? .2 : Math.max(0, (.86 - s) * 1.45) + .1; return dot(i, j, ang, 6.4) < Math.sqrt(t / 3.1416) * 1.13 ? ink : null; }), mask: plate(HW, HH, b, (i, j, n) => n ? I.p : null) }; } cache.set(id, o); return o; }
const TILT = { 2: -.55, 3: -.3, 4: -.1, 6: -.4, 7: -.7, 9: -.4, 10: -.4, 16: -.45, 13: -.25, 1: -.6, 14: -.2 }, TURN = { 3: .5, 4: .25, 9: .35, 10: .35, 16: .6 };
function prop(k) { const id = 'p' + k; if (cache.has(id)) return cache.get(id); let o = document.createElement('canvas'); if (init()) { const b = shoot(340, 340, [0, 0, 2.6, TILT[k] || 0], [0, 0, 0, 0], [k, 0, 0, TURN[k] || 0]); o = plate(340, 340, b, (i, j, n, m, s, e) => { if (e) return BOTH; if (!n) return null; const [r, u] = MAT[m] || MAT[1], d = Math.max(0, .8 - s), a = dot(i, j, 1.25, 6.4) < Math.sqrt(Math.min(1, r + d * .5) / 3.1416) * 1.13, c = dot(i, j, .3, 6.4) < Math.sqrt(Math.min(1, u + d * 1.15) / 3.1416) * 1.13; return a && c ? BOTH : a ? I.r : c ? I.b : I.p; }); } cache.set(id, o); return o; }
let grain; const noise = () => { if (grain) return grain; grain = document.createElement('canvas'); grain.width = grain.height = 256; const x = grain.getContext('2d'), im = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const r = Math.random(); im.data.set([245, 239, 223, r > .93 ? 150 : r > .8 ? 38 : 0], i * 4); } x.putImageData(im, 0, 0); return grain; };
window.Ink2 = { init, hand, prop, noise, BLUE, RED, PAPER, DARK, POSE, count: () => cache.size };
})();
