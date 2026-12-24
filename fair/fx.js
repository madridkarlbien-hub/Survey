// Closing Night: every flash, spark, warning and damage number. Author: Karl Bien Madrid
/* Rules of this file, in order of importance:
   1. Danger is always the same hot red-orange with a bright leading edge. The fill reaches the border exactly when the hit lands.
   2. Friends use the performer's own colours, thinner and quieter. Nothing friendly is red-orange.
   3. Every effect is short: fast start, bright peak, soft end. Big moments get size and light, small ones do not.
   Everything is drawn by two instanced meshes (flat shapes, particles) and one instanced mesh per flying object. */
(function () {
'use strict';
const T = window.THREE, PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, abs, floor, sqrt, random: rnd, hypot: hyp } = Math;
const U = 50, X = x => (x - 600) / U, Z = y => (y - 430) / U, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, rr = (a, b) => a + rnd() * (b - a), one = (a) => a[floor(rnd() * a.length)];
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const C = (h, k = 1) => { const c = new T.Color(h); return [c.r * k, c.g * k, c.b * k]; };
/* ---- colour ---- */
const HOT = C('#ff2408', 1), LEAD = C('#ff9a3c', 1.35), INK = C('#0b0608'), WHITE = C('#fff6e4', 1.25), GOLD = C('#ffcb52', 1.3), DUST = C('#a88f76', .8), SMOKE = C('#3a3034', .8), WOOD = C('#8a5a34'), PAPER = ['#f3e6c8', '#c8303a', '#e8a92e', '#17867c', '#f3e6c8', '#3a6fb8'].map(h => C(h)), HEALC = C('#8df0a0', 1.1), HEAL2 = C('#2fae6a');
// main, deep, spark
const PAL = [['#ffc766', '#a35c14', '#ffe9b4'], ['#7fe0ff', '#0d6d9c', '#dcf8ff'], ['#8deeb0', '#1b7a55', '#f2ffe2'], ['#4fe8cc', '#0a756c', '#ffdf86'], ['#ffe01f', '#0f8a7c', '#fff7a0'], ['#7cc2ff', '#0f54c8', '#ffe9c0']].map(p => [C(p[0], 1.1), C(p[1]), C(p[2], 1.3)]);
const IDS = ['bruno', 'pilar', 'cinder', 'odessa', 'tango', 'mara'], CURSE = { split: C('#e8d9ff'), pool: C('#8fc443'), shell: C('#9fc4d8'), swift: C('#f0d060'), leech: C('#d04a78'), spark: C('#ffe9a0'), rally: C('#e8a94a') }, TOYS = ['#ff5f7e', '#ffd84a', '#4ad0a0', '#58a8ff', '#ff9ad0', '#f6f0dc'].map(h => C(h, 1.2));

/* ---- how much is allowed, by level 0, 1, 2 ---- */
const CAP = { parts: [450, 1100, 2200], quads: [380, 400, 520], timed: [60, 110, 170], much: [.38, .7, 1], lights: [0, 2, 3], nums: [10, 16, 20] }, RESERVE = 90;
let lv = 2, root = null, now = 0, frame = 0, cur = null, quads, parts, lights = [], room0 = null;

/* ================= flat shapes ================= */
const TY = { circle: 0, line: 1, ring: 2, pool: 3, field: 4, mine: 5, wave: 6, scorch: 7, slash: 8, cone: 9, trail: 10, glow: 11, range: 12, area: 13, fan: 14, arrow: 15, click: 16, bubble: 17, beam: 18, flare: 19, sigil: 20, crack: 21, shade: 22, chain: 23, claws: 24, burst: 25, safe: 26, spiral: 27, blast: 28, belt: 29, numeral: 30, tie: 31 };
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.3)*.29+vn(p*4.3+1.7)*.16;}
float bell(float x,float w){x/=w;return exp(-x*x);}`;
const END = `
  if(cov<.004)discard; gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*cov,cov*(1.-add));`;
const QV = `
attribute vec4 iA,iB,iC,iD,iE,iF; varying vec2 vU,vW; flat varying vec4 vB,vC,vD,vE; flat varying vec2 vF; uniform float uT;
void main(){ vU=position.xy; vB=iB; vC=iC; vD=iD; vE=iE; vF=iF.xy; vec2 w=position.xy*iB.xy; vW=w; vec3 p; float md=iF.z;
  vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),P=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),N=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  float c=cos(iA.w),s=sin(iA.w);
  if(md<.5){ p=iA.xyz+vec3(c*w.x-s*w.y*cos(iB.z),w.y*sin(iB.z),s*w.x+c*w.y*cos(iB.z)); }
  else if(md<1.5){ p=iA.xyz+R*w.x+vec3(0,1,0)*(w.y+iB.y); }
  else { vec2 q=vec2(c*w.x-s*w.y,s*w.x+c*w.y); p=iA.xyz+R*q.x+P*q.y+N*iB.z; }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
/* vU -1..1, vW world units from the middle, vB.w type, vC colour and strength, vD numbers, vE second colour and added light, vF more numbers */
const QF = `
varying vec2 vU,vW; flat varying vec4 vB,vC,vD,vE; flat varying vec2 vF; uniform float uT;
#ifdef GLYPHS
uniform sampler2D uN;
#endif
${NOISE}
const vec3 HOT=vec3(.82,.022,.004), RIM=vec3(1.25,.085,.008), LEAD=vec3(1.7,.62,.12), DARK=vec3(.03,.003,.003);
void over(inout vec3 c,inout float a,vec3 c2,float a2){ a2=clamp(a2,0.,1.); float o=a2+a*(1.-a2); c=o>0.?(c2*a2+c*a*(1.-a2))/o:c2; a=o; }
void main(){ int ty=int(vB.w+.5); vec3 col=vC.rgb,c2=vE.rgb; float cov=0.,add=vE.w,k=vD.x,r=length(vW),u=length(vU),ang=atan(vW.y,vW.x),sd=vD.w; vec2 dir=vW/max(r,.0001);
  if(ty==0){ // danger, round. k time gone, y radius, z style
    float R=vD.y,d=r-R,aa=fwidth(r)+.008; if(d>.7)discard; float in_=smoothstep(aa,-aa,d),f=R*k,hot=smoothstep(.8,1.,k);
    if(vD.z>2.5){ over(col,cov,DARK,in_*.3); over(col,cov,HOT,in_*.09); over(col,cov,HOT,step(r,f)*in_*(.13+.2*smoothstep(3.,0.,f-r)+.2*hot)); over(col,cov,LEAD,bell(r-f,.1)*in_); over(col,cov,RIM,bell(r-f,.4)*in_*.6); } else { float wed=smoothstep(-.12,.12,sin(ang*(vD.z>.5?8.:12.)+uT*.5)); float n=fbm(vW*1.6+uT*vec2(.25,.4));
    over(col,cov,DARK,in_*.58); float fil=in_*smoothstep(f+aa,f-aa,r); over(col,cov,HOT*(.62+.38*wed+.25*n+hot*.35),fil*(.46+.2*r/max(R,.1)+.22*hot));
    over(col,cov,LEAD,in_*(bell(r-f,.055)+.32*smoothstep(.55,0.,f-r)*step(r,f))*smoothstep(0.,.06,k));
    float seg=vD.z>1.5?smoothstep(.0,.1,abs(sin(ang*9.+uT*1.4))-.22):1.; over(col,cov,vec3(.03,.0,.0),smoothstep(.13+aa,.05,abs(d-.02))*.75); over(col,cov,mix(RIM,LEAD,.12+hot*.55),smoothstep(.055+aa,.055-aa,abs(d+.045))*seg);
    over(col,cov,RIM,.4*exp(-max(d,0.)*7.)*(1.-in_)*(.55+.45*hot)); } cov*=vC.w; add=.12; }
  else if(ty==1){ // danger, lane. y length, z width, style in F.x
    float L=vD.y,W=vD.z*.5,x=vW.x+L*.5,y=abs(vW.y),aa=fwidth(vW.y)+.008,hot=smoothstep(.8,1.,k); float d=max(y-W,max(-x,x-L)); if(d>.5)discard; float in_=smoothstep(aa,-aa,d),f=L*k; bool ray=vF.x>.5&&vF.x<1.5;
    float ch=smoothstep(-.15,.15,sin((x+y*.9)*4.2-uT*7.)); over(col,cov,DARK,in_*.64); float fil=ray?smoothstep(W*k+aa,W*k-aa,y)*in_:in_*smoothstep(f+aa,f-aa,x);
    over(col,cov,HOT*(.62+.42*ch+hot*.35),fil*(.55+.16*y/W+.2*hot)); over(col,cov,RIM,in_*(1.-fil)*ch*.12);
    over(col,cov,LEAD,in_*smoothstep(0.,.05,k)*(ray?bell(y-W*k,.03)+bell(y,.03)*.8:bell(x-f,.07)+.4*smoothstep(.9,0.,f-x)*step(x,f)));
    if(vF.x>3.5){ float n=fbm(vec2(vW.x*1.1-uT*3.4,vW.y*2.2)); over(col,cov,HOT*(1.+n),in_*.5); over(col,cov,LEAD,in_*(smoothstep(.55,.82,n)*.55+bell(y,W*.16)*.7)); }
    else if(vF.x>1.5){ float tie=smoothstep(.09,.05,abs(fract(x*.9)-.5)*1.1)*smoothstep(W*.62,W*.6,y); over(col,cov,vec3(.16,.02,.01),tie*in_*.7); over(col,cov,RIM*1.1,smoothstep(.06,.04,abs(y-W*.46))*in_*.9); }
    over(col,cov,vec3(.03,0.,0.),smoothstep(.12+aa,.05,abs(d-.02))*.7); over(col,cov,mix(RIM,LEAD,.1+hot*.55),smoothstep(.045+aa,.045-aa,abs(d+.04))); over(col,cov,RIM,.35*exp(-max(d,0.)*9.)*(1.-in_)); cov*=vC.w; add=.12; }
  else if(ty==2){ // danger, spreading ring. y radius, z half width, F.x last radius, k wind-up (1 = moving)
    float R=vD.y,H=vD.z,aa=fwidth(r)+.01; if(k<1.){ float q=.55+k*.5,d=r-q; over(col,cov,DARK,smoothstep(aa,-aa,d)*.6); over(col,cov,HOT*1.3,smoothstep(q*k+aa,q*k-aa,r)*.7); over(col,cov,LEAD,bell(r-q*k,.05)); over(col,cov,RIM,smoothstep(.05+aa,.05-aa,abs(d)));
        float g=fract(uT*.9),lim=min(vF.x,4.5); over(col,cov,RIM,bell(r-mix(q,lim,g),.05)*(1.-g)*.7); over(col,cov,RIM,smoothstep(.3,.5,sin(ang*16.))*bell(r-q-.35,.09)*.8); }
    else { float d=r-R; if(d>H+.6||d<-2.6)discard; float n=fbm(dir*4.+vec2(r*1.2-uT*3.)); float b=smoothstep(H+aa,H-aa,abs(d)); over(col,cov,HOT*.8,smoothstep(-2.4,-.1,d)*step(d,0.)*(.14+.4*n*n)); over(col,cov,DARK,b*.45); over(col,cov,HOT*(1.1+n*.7),b*(.5+.3*smoothstep(-H,H,d)));
        over(col,cov,vec3(.03,0.,0.),smoothstep(.1,.03,abs(d-H-.06))*.7); over(col,cov,LEAD,smoothstep(.06+aa,.06-aa,abs(d-H+.06))); over(col,cov,RIM,smoothstep(.04+aa,.04-aa,abs(d+H-.03))*.8); over(col,cov,RIM,.4*exp(-max(d-H,0.)*6.)*step(H,d)); } cov*=vC.w; add=.15; }
  else if(ty==3){ // danger that stays: poison 0, steam 1, wax 2, fire 3. y radius, z style, k arrival
    float n=fbm(vW*1.5+sd),n2=fbm(vW*2.4+vec2(uT*.35,-uT*.22)+sd*3.),R=vD.y*(.965+.07*(fbm(dir*1.5+sd)-.5)),d=r-R,aa=fwidth(r)+.01; if(d>.4)discard; float in_=smoothstep(aa,-aa,d);
    if(k<1.){ over(col,cov,DARK,in_*.45); over(col,cov,HOT,in_*smoothstep(R*k+aa,R*k-aa,r)*.35); over(col,cov,LEAD,in_*bell(r-R*k,.05)); over(col,cov,RIM,smoothstep(.05+aa,.05-aa,abs(d+.04))*step(0.,sin(ang*14.+uT*2.))); }
    else { vec3 a=vC.rgb,b=c2; float bub=smoothstep(.62,.7,vn(vW*3.2+vec2(sd,uT*.5)))*smoothstep(.05,.3,R-r); over(col,cov,mix(b,a,smoothstep(.3,.75,n2)),in_*(.62+.2*n)); over(col,cov,a*1.7+.06,in_*bub*.55); over(col,cov,a*1.5,in_*smoothstep(.09,.0,abs(n2-.5))*.3);
      over(col,cov,HOT*.9,in_*smoothstep(R*.62,R,r)*.35); over(col,cov,vec3(.03,0.,0.),smoothstep(.12,.04,abs(d-.02))*.6); over(col,cov,RIM*(.9+.2*sin(uT*5.+sd)),smoothstep(.05+aa,.05-aa,abs(d+.035))); } cov*=vC.w; add=.05; }
  else if(ty==4){ // a friend's burning or cursed ground. y radius, z style 0 fire 1 omen 2 hoop
    float R=vD.y,d=r-R,aa=fwidth(r)+.01; if(d>.45)discard; float in_=smoothstep(aa,-aa,d); vec2 q=vW; float n=fbm(dir*3.+sd+uT*.8),m=fbm(q*1.7+vec2(sd,-uT*.7));
    if(vD.z<.5){ vec2 wq=q*1.15+vec2(fbm(q*1.3+uT*.35+sd),fbm(q*1.3-uT*.3+5.))*1.5; float rg=1.-abs(2.*vn(wq*1.5+vec2(0.,uT*.25))-1.),rg2=1.-abs(2.*vn(wq*3.1-vec2(uT*.4,0.))-1.); float fl=pow(rg,5.)+.45*pow(rg2,6.); over(col,cov,c2*.1,in_*.45); over(col,cov,mix(vec3(.75,.16,.01),vC.rgb,smoothstep(.15,.7,fl)),in_*smoothstep(.05,.6,fl)*.72); over(col,cov,c2*1.25,smoothstep(.13,.0,abs(d+.1+n*.14))*.7); over(col,cov,vC.rgb,smoothstep(.025+aa,.025-aa,abs(d+.02))*.75); }
    else if(vD.z<1.5){ over(col,cov,c2*.18,in_*.42); float a2=ang+uT*.25; float eye=smoothstep(.03+aa,.0,abs(length(vec2(vW.x*.55,abs(vW.y)+R*.32))-R*.62))*step(abs(vW.x),R*.98); float iris=smoothstep(.035+aa,0.,abs(r-R*.22))+smoothstep(R*.1+aa,R*.1-aa,r);
      over(col,cov,vC.rgb*.9,(eye*.6+iris*.7)*in_); over(col,cov,vC.rgb*.8,in_*smoothstep(.86,.95,sin(a2*22.))*step(R*.84,r)*step(r,R*.93)*.7); over(col,cov,vC.rgb,(smoothstep(.022+aa,.0,abs(r-R*.82))*.55+smoothstep(.03+aa,.03-aa,abs(d+.03))*.85)); over(col,cov,c2*1.2,in_*smoothstep(.55,.8,m)*.25); }
    else { over(col,cov,c2*.16,in_*.3); float tg=smoothstep(.55,.0,abs(r-R*.93)-n*.42); float tn=fbm(vW*2.4+sd-dir*uT*1.7); over(col,cov,c2,tg*(.25+.6*tn)); over(col,cov,vC.rgb,smoothstep(.34,.05,abs(r-R*.93)-tn*.2)*smoothstep(.3,.62,tn)*.8); over(col,cov,vC.rgb,smoothstep(.035,.012,abs(r-R*.93))*.8); over(col,cov,c2,in_*smoothstep(.55,.8,m)*.22); }
    cov*=vC.w; add=.14; }
  else if(ty==5){ // a friend's blast about to land. y radius
    float R=vD.y,d=r-R,aa=fwidth(r)+.01; if(d>.3)discard; float in_=smoothstep(aa,-aa,d),f=R*k; over(col,cov,c2*.5,in_*.16+in_*smoothstep(f,f-.02,r)*.16); over(col,cov,vC.rgb,bell(r-f,.04)*.6*in_); over(col,cov,vC.rgb,smoothstep(.028+aa,.028-aa,abs(d+.03))*.8*smoothstep(-.1,.1,sin(ang*10.+uT*3.)+.55)); cov*=vC.w; add=.2; }
  else if(ty==6){ // shock ring. k life, y thickness 0..1, z rough edge
    float n=fbm(dir*3.4+sd+k*2.),q=u+(n-.5)*.16*vD.z,e=.96-u*.0,th=mix(vD.y,.03,k); float b=smoothstep(e,e-.03,q)*smoothstep(e-th-.02,e-.02,q); float st=.55+.45*vn(dir*13.+sd); cov=(b*b*mix(1.,st,vD.z)+.22*smoothstep(e-th*3.,e,q)*step(q,e))*vC.w; col=mix(c2,vC.rgb*1.1,smoothstep(.0,.8,b)); }
  else if(ty==7){ // burnt floor. y heat left
    float n=fbm(vW*1.3+sd),n2=vn(vW*3.4+sd*5.),q=u+(n-.5)*.55; float b=smoothstep(.98,.45,q); col=vec3(.018,.012,.012); cov=b*(.55+.35*n)*vC.w; float vein=smoothstep(.09,.0,abs(n-.47))*smoothstep(.85,.2,u); col=mix(col,vC.rgb*1.6,clamp(vein*vD.y*(.5+n2),0.,1.)); add=vein*vD.y*.6; }
  else if(ty==8){ // blade arc. k life, y inner radius 0..1, z angle
    float a=ang/max(vD.z*.5,.05),sw=mix(-1.25,1.5,1.-(1.-k)*(1.-k)); if(abs(a)>1.||u>1.)discard; float tail=smoothstep(sw-1.7,sw,a)*step(a,sw); float in_=vD.y+.34*abs(a)*(1.-vD.y); float b=smoothstep(in_,in_+(1.-in_)*.75,u)*smoothstep(1.,.97,u); float n=vn(vec2(u*26.,a*2.+sd)); float body=pow(b,1.4)*tail*(.62+.38*n)*smoothstep(1.,.75,abs(a));
    cov=body*vC.w*smoothstep(1.,.55,k); col=mix(c2,vC.rgb,smoothstep(.2,.65,b)); col=mix(col,vec3(1.7),smoothstep(.86,.97,b)*tail*.75); }
  else if(ty==9){ // breath or whip. k life, y angle, z style 0 fire 1 whip
    float hv=vD.y*.5,a=abs(ang)/max(hv,.01); if(u>1.||(a>1.&&hv<3.1))discard; float side=hv>3.?1.:smoothstep(1.,.72,a+(vn(vec2(u*7.,uT*9.))-.5)*.35);
    if(vD.z<.5){ float e=1.-pow(1.-min(1.,k*2.1),2.),n=fbm(dir*(3.2+u*2.)-dir*uT*5.+sd),n2=vn(dir*(8.+u*5.)-dir*uT*9.+sd),fr=smoothstep(e,e-.28,u+(n-.5)*.22),die=smoothstep(.45,1.,k); float b=fr*side*smoothstep(die*1.15-.2,die*1.15+.15,u+n*.25)*smoothstep(.02,.1,u); float heat=clamp(b*(1.25-u*.75)+n*.35-die*.5,0.,1.4);
      float tng=1.-abs(2.*vn(dir*7.*(1.+u*.6)-dir*uT*7.+sd*2.)-1.); heat=heat*.62+tng*.42*b; col=mix(c2,vC.rgb*.85,smoothstep(.2,.48,heat)); col=mix(col,vec3(1.5,1.02,.3),smoothstep(.62,.98,heat)); cov=b*(.4+.6*smoothstep(.15,.6,heat))*vC.w; }
    else { float w=mix(1.05,.2,1.-pow(1.-k,3.)),b=bell(u-w,.035+.03*k); float n=vn(vec2(ang*30.,2.)); float lash=smoothstep(.5,.95,sin(ang*5.+u*14.-k*22.))*smoothstep(1.,.1,abs(u-w-.18)*3.); float pull=smoothstep(.72,1.,vn(vec2(ang*26.+sd,u*2.5+k*7.)))*step(w,u); cov=(b+lash*.4+pull*.55)*side*smoothstep(1.,.5,k)*vC.w; col=mix(c2,vC.rgb,b+pull*.6); } }
  else if(ty==10){ // tail behind something that flies. head at +1
    float x=vU.x*.5+.5,w=mix(.12,1.,x*x); float b=smoothstep(w,0.,abs(vU.y)); float n=vn(vec2(vW.x*3.-uT*(vD.z>.5?0.:9.),vU.y*2.+sd)); cov=b*b*x*x*smoothstep(1.,.93,x)*(.6+.55*n)*vC.w; col=mix(c2,vC.rgb,smoothstep(.25,.9,b*x)); }
  else if(ty==11){ cov=pow(max(0.,1.-u),2.2)*vC.w; }
  else if(ty==12){ float R=vD.y,aa=fwidth(r)+.006; if(r>R+.2)discard; cov=(smoothstep(.022+aa,.022-aa,abs(r-R+.03))*.75+smoothstep(R-1.1,R,r)*step(r,R)*.09)*vC.w; }
  else if(ty==13){ float R=vD.y,d=r-R,aa=fwidth(r)+.008; if(d>.2)discard; float in_=smoothstep(aa,-aa,d); over(col,cov,c2*.7,in_*(.2+.22*smoothstep(R*.4,R,r))); over(col,cov,vC.rgb,smoothstep(.032+aa,.032-aa,abs(d+.035))); over(col,cov,vC.rgb,smoothstep(.09,.05,abs(r-R*.12))*0.+smoothstep(.09+aa,.09-aa,r)*.8); over(col,cov,vC.rgb,in_*smoothstep(.16,.1,abs(sin(ang*2.))*r)*step(R*.8,r)*.8); cov*=vC.w; }
  else if(ty==14){ // guide: fan. y angle, z radius
    float hv=vD.y*.5,R=vD.z,aa=fwidth(r)+.008; if(r>R+.1)discard; float da=(hv-abs(ang))*r,in_=hv>3.1?1.:smoothstep(-aa,aa,da); in_*=smoothstep(R+aa,R-aa,r); over(col,cov,c2*.7,in_*(.16+.24*r/R)); float e=smoothstep(.032+aa,.032-aa,abs(r-R+.03))*step(abs(ang),hv); if(hv<3.1)e=max(e,smoothstep(.028+aa,.028-aa,abs(da-.03))*step(.35,r)); over(col,cov,vC.rgb,e*in_); over(col,cov,vC.rgb,in_*smoothstep(.5,.9,sin(r*5.-uT*6.))*.1); cov*=vC.w; }
  else if(ty==15){ // guide: arrow. y length, z half width
    float L=vD.y,W=vD.z,x=vW.x+L*.5,y=abs(vW.y),aa=.02,hd=min(.7,L*.4); float body=max(y-W,max(-x,x-(L-hd*.75))),head=max(y-(L-x)*(W+.28)/hd,(L-hd)-x); float d=min(body,head); float in_=smoothstep(aa,-aa,d); over(col,cov,c2*.7,in_*(.14+.3*x/L)); over(col,cov,vC.rgb,smoothstep(.055,.03,abs(d+.03))); over(col,cov,vC.rgb,in_*smoothstep(.2,.7,sin((x+y*.8)*5.-uT*9.))*.16); cov*=vC.w; }
  else if(ty==16){ // order click. z 0 move 1 attack
    float q=1.-pow(1.-k,2.5); if(vD.z<.5){ float a4=mod(ang+PI_/4.+.0,PI_*.5)-PI_/4.; vec2 p=vec2(cos(a4),sin(a4))*u; float R=mix(.92,.3,q); float t=max(abs(p.y)*1.25-(p.x-R)*.8,p.x-R-.34); cov=smoothstep(.03,-.03,t)*step(R,p.x)+smoothstep(.05,.0,abs(u-R*.55))*.8+smoothstep(.12,.06,u)*q; }
    else { float R=mix(1.,.5,q); cov=smoothstep(.07,.03,abs(u-R))*step(.2,abs(sin(ang*2.+.785*2.)))+smoothstep(.06,.02,min(abs(vU.x),abs(vU.y)))*step(R-.18,u)*step(u,R+.12); } cov*=vC.w*smoothstep(1.,.6,k); }
  else if(ty==17){ // shield bubble. k strength, y hit flash
    if(u>1.)discard; float f=pow(u,3.2),z=sqrt(max(0.,1.-u*u)); vec2 g=vU/(z*.6+.4)*3.4+vec2(0.,uT*.12); vec2 q=abs(fract(vec2(g.x+g.y,g.x-g.y)*.5)-.5); float dia=smoothstep(.06,.015,min(q.x,q.y)); float sweep=bell(vU.y-1.6+mod(uT*.7+sd,3.2),.16); cov=(f*.62+dia*(.07+.3*sweep+.45*vD.y)*(.35+f)+smoothstep(.05,.0,abs(u-.965))*.7+vD.y*.25)*smoothstep(1.,.97,u)*vC.w*(.55+.45*k); col=mix(c2,vC.rgb,f+dia*.5); col+=.8*smoothstep(.2,.0,length(vU-vec2(-.42,.5)))*.5; }
  else if(ty==18){ // pillar of light, standing up
    float x=abs(vU.x),y=vU.y*.5+.5; float n=vn(vec2(vU.x*7.+sd,y*3.-uT*2.4)); float w=mix(1.,.72,y); float b=smoothstep(w,0.,x); cov=(b*b*.5+smoothstep(.22,.0,x)*.5)*pow(1.-y,.9)*(.65+.5*n)*smoothstep(0.,.03,y)*vC.w; col=mix(c2,vC.rgb,b); }
  else if(ty==19){ // hit flare
    float s=abs(vU.x*vU.y); float a=smoothstep(.055*(1.-u),.0,s)*pow(max(0.,1.-u),1.3); float dg=abs((vU.x*vU.x-vU.y*vU.y)); a+=smoothstep(.05*(1.-u*1.6),.0,dg*.6)*pow(max(0.,1.-u*1.6),1.2)*.8; cov=clamp(a+pow(max(0.,1.-u*1.7),2.)*1.2,0.,1.)*vC.w; col=mix(c2,vC.rgb*1.2,smoothstep(.1,.8,cov)); cov*=.85; }
  else if(ty==20){ // the fortune wheel on the floor. k life, y turn
    if(u>1.)discard; float a=ang+vD.y,aa=fwidth(u)+.002,e=min(1.,k*3.2); float l=0.; l+=smoothstep(.006+aa,.0,abs(u-.97))+smoothstep(.004+aa,.0,abs(u-.8))+smoothstep(.004+aa,.0,abs(u-.42)); float s=TAU_/12.,q=mod(a,s)-s*.5; l+=smoothstep(.004+aa,.0,abs(q)*u)*step(.8,u)*step(u,.97); vec2 p=vec2(cos(q),sin(q))*u-vec2(.885,0.); float id=floor(a/s); float dm=abs(p.x)*1.+abs(p.y)*1.4; float pip=mod(id,2.)<.5?smoothstep(.05+aa,.05-aa,dm):smoothstep(.034+aa,.034-aa,length(p)); l+=pip*.9;
      float b=a*-1.7-uT*.0,s2=TAU_/7.,q2=abs(mod(b,s2)-s2*.5); l+=smoothstep(.006+aa,.0,abs(u*cos(q2-s2*.5+.0)-.42*cos(s2*.5)))*step(u,.42); l+=smoothstep(.72,.8,u)*0.; float ray=smoothstep(.0,.5,sin(a*24.))*smoothstep(.8,.42,u)*step(.42,u)*.16; cov=(l+ray+.1*(1.-u))*step(u,e)*vC.w; cov+=bell(u-e,.03)*vC.w*step(e,.995); col=mix(vC.rgb,c2,clamp(ray*2.,0.,1.)); }
  else if(ty==21){ // broken floor. k life
    float cr=0.; float s=TAU_/9.; for(int i=0;i<2;i++){ float o=float(i)*.37+sd; float a=ang+o+(vn(vec2(u*5.+o*9.,sd*7.))-.5)*.75*u; float id=floor(a/s),q=(fract(a/s)-.5)*s*u; float len=.45+.55*h21(vec2(id,sd*13.+float(i))); cr=max(cr,smoothstep(.028*(1.-u/len),.0,abs(q))*step(u,len)); } float dst=smoothstep(.8,.0,u); col=mix(vec3(.02,.012,.01),vC.rgb*1.5,cr*vD.y*smoothstep(.6,.0,u)); cov=max(cr*.95,dst*.28)*vC.w; add=cr*vD.y*.5; }
  else if(ty==22){ col=vec3(.01,.004,.004); cov=smoothstep(1.,.35,u)*vC.w; add=0.; }
  else if(ty==23){ // chain
    float x=fract(vW.x*3.2),y=abs(vU.y); float a=smoothstep(.16,.05,abs(length(vec2((x-.5)*1.7,vU.y*.95))-.62)); float b=smoothstep(.3,.18,y)*step(.38,abs(x-.5)); cov=max(a,b)*vC.w; col=mix(c2,vC.rgb,smoothstep(.8,-.4,vU.y)); }
  else if(ty==24){ // three claws
    float c=0.; for(int i=-1;i<2;i++){ float o=float(i)*.42; float y=vU.y-o-(vU.x*vU.x)*.22; float L=1.-abs(float(i))*.16,x=vU.x/L; float w=.12*(1.-x*x); float e=smoothstep(-1.1,-.9,-x+k*7.-1.+.0*o); c=max(c,smoothstep(w,w*.2,abs(y))*step(abs(x),1.)*e); } cov=c*vC.w*smoothstep(1.,.45,k); col=mix(c2,vec3(1.5,1.4,1.2),smoothstep(.35,1.,c)); }
  else if(ty==25){ // painted sun rays on the floor. y count, z turn
    if(u>1.)discard; float s=smoothstep(-.1,.1,sin((ang+vD.z)*vD.y)); float e=1.-pow(1.-min(1.,k*1.8),3.); cov=smoothstep(e+.001,e-.16,u)*smoothstep(1.,.5,u)*(.35+.65*s)*vC.w*smoothstep(1.,.55,k); col=mix(c2,vC.rgb,s); }
  else if(ty==26){ float R=vD.y,d=r-R; cov=(bell(d,.05)+.3*smoothstep(-.9,0.,d)*step(d,0.))*vC.w; }
  else if(ty==27){ if(u>1.)discard; float sa=u*2.4-uT*2.,cs=cos(sa),sn=sin(sa); float n=fbm(mat2(cs,sn,-sn,cs)*vU*4.+sd),s=.5+.5*sin(ang*3.+u*9.-uT*9.); cov=smoothstep(.5,.95,n*.8+s*.45)*smoothstep(1.,.6,u)*smoothstep(.05,.25,u)*vC.w; col=mix(c2,vC.rgb,smoothstep(.55,.85,n*.7+s*.4)); }
  else if(ty==28){ // a whole lane lights up at once. y length, z width
    float n=fbm(vec2(vW.x*1.4+sd,vW.y*3.)+k*3.),y=abs(vU.y); float e=smoothstep(1.,.86,y+(n-.5)*.35*k)*smoothstep(1.,.97,abs(vU.x)); cov=e*(smoothstep(k*1.3-.3,k*1.3+.1,n+.12)*(.55+.45*y)+.6*smoothstep(.1,0.,abs(y-.88)))*vC.w; col=mix(c2,vC.rgb,smoothstep(.55,1.,n+(1.-k)*.75)); }
  else if(ty==29){ // a floor that carries you along +x
    float y=abs(vU.y),e=smoothstep(1.,.97,y); float t=abs(fract(vW.y*.3)-.5); float c=smoothstep(.72,.86,sin((vW.x+t*3.2)*1.9-uT*vD.x*1.9))*smoothstep(.25,.23,t); cov=(c*.24+.035+smoothstep(.012,.004,abs(y-.985))*.6)*e*vC.w; }
  else if(ty==30){ // the order in which lanes fire, painted on the floor. y number
    #ifdef GLYPHS
    vec2 g=texture2D(uN,vec2((vD.y-.5+vU.x*.5)/9.,.5-vU.y*.5)).rg; cov=max(g.r,g.g)*vC.w; col=mix(DARK*.4,vC.rgb,g.r); add=0.;
    #endif
  }
  else if(ty==31){ // from a hero to the reflection: beads that run outward. y length
    float x=vW.x+vD.y*.5,y=vW.y; float b=length(vec2((fract(x*1.6-uT*1.3)-.5)/1.6,y)); float ends=smoothstep(.7,1.3,x)*smoothstep(.7,1.3,vD.y-x); cov=(smoothstep(.13,.07,b)+.3*smoothstep(.05,.015,abs(y)))*ends*vC.w; }
${END} }`.replace(/PI_/g, '3.14159265').replace(/TAU_/g, '6.2831853');

let IA; // three's instanced attribute, taken from an instanced mesh because the bundle does not export it
function instanced(names, cap, vs, fs, order) {
  const g = new T.PlaneGeometry(2, 2), o = {}; g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.isInstancedBufferGeometry = true; g.instanceCount = 0;
  for (const n of names) { const a = new IA(new Float32Array(cap * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); o[n] = a; }
  const m = new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, premultipliedAlpha: true, side: T.DoubleSide, blending: T.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.castShadow = mesh.receiveShadow = false; return { mesh, g, m, o, names, n: 0, cap };
}
// digits 1 to 9 in one picture: red is the figure, green its dark edge
function glyphs() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1152; c.height = 128; const tx = new T.CanvasTexture(c); tx.anisotropy = 4;
  const draw = () => { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, 1152, 128); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.font = '900 136px "Alegreya Sans","Gill Sans","Trebuchet MS",sans-serif'; for (let i = 0; i < 9; i++) { const x = i * 128 + 64, m = g.measureText(i + 1), y = 64 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; g.lineWidth = 22; g.strokeStyle = g.fillStyle = '#0f0'; g.strokeText(i + 1, x, y); g.fillStyle = '#f00'; g.fillText(i + 1, x, y); } tx.needsUpdate = true; };
  draw(); if (document.fonts && document.fonts.load) document.fonts.load('900 136px "Alegreya Sans"', '123456789').then(draw, () => {}); return tx;
}
function flush(s) { s.g.instanceCount = s.n; s.mesh.visible = s.n > 0; s.m.uniforms.uT.value = now % 600; if (s.n) for (const n of s.names) { const a = s.o[n]; a.clearUpdateRanges(); a.addUpdateRange(0, s.n * 4); a.needsUpdate = true; } }
let digits, A_, B_, C_, D_, E_, F_, qLimit = 0;
// one flat shape for this frame. mode 0 on the floor, 1 standing, 2 facing the camera
// mute: how loud the thing being drawn may be. 1 for danger and for you, MATE for what the other performers do.
const MATE = .5; let mute = 1, friend = false; const loud = i => cur && cur.heroes[i] && i >= cur.run.humans ? MATE : 1;
function quad(ty, x, y, z, rot, hx, hz, c, a, c2, add, d0 = 0, d1 = 0, d2 = 0, seed = 0, mode = 0, tilt = 0, f0 = 0) {
  a *= mute;   if (quads.n >= qLimit || a <= .003) return; const i = quads.n++ * 4;
  A_[i] = x; A_[i + 1] = y; A_[i + 2] = z; A_[i + 3] = rot; B_[i] = hx; B_[i + 1] = hz; B_[i + 2] = tilt; B_[i + 3] = ty; C_[i] = c[0]; C_[i + 1] = c[1]; C_[i + 2] = c[2]; C_[i + 3] = a; D_[i] = d0; D_[i + 1] = d1; D_[i + 2] = d2; D_[i + 3] = seed; E_[i] = c2[0]; E_[i + 1] = c2[1]; E_[i + 2] = c2[2]; E_[i + 3] = add; F_[i] = f0; F_[i + 1] = 0; F_[i + 2] = mode; F_[i + 3] = 0;
}
/* ---- shapes that live for a moment ---- */
const timed = [];
// o: {x,y(height),z, rot, s0,s1 size, asp, c,c2,a,add, T, d1,d2, mode, tilt, layer 0 floor 1 air, hold, spin, ease, wait}
function show(ty, T_, o) {
  let q = null; for (const p of timed) if (!p.on) { q = p; break; } if (!q) { if (timed.length < CAP.timed[lv]) timed.push(q = {}); else { let m = -1; for (const p of timed) if (p.age / p.T > m && !p.keep) { m = p.age / p.T; q = p; } if (!q) return null; } }
  q.on = 1; q.ty = ty; q.T = T_; q.age = -(o.wait || 0); q.x = o.x; q.y = o.y ?? .05; q.z = o.z; q.rot = o.rot || 0; q.s0 = o.s0 ?? 1; q.s1 = o.s1 ?? q.s0; q.asp = o.asp ?? 1; q.c = o.c || WHITE; q.c2 = o.c2 || q.c; q.a = (o.a ?? 1) * mute * (friend && ty >= 0 && underBoss(o.x, o.z, max(q.s0, q.s1) * .8) ? .6 : 1); q.add = o.add ?? .8; q.d1 = o.d1 ?? 0; q.d2 = o.d2 ?? 0; q.mode = o.mode || 0; q.tilt = o.tilt || 0; q.layer = o.layer ?? (q.mode || q.y > .3 ? 1 : 0); q.hold = o.hold ?? .15; q.spin = o.spin || 0; q.seed = rnd() * 9; q.cool = o.cool || 0; q.own = o.own || 0; q.at = o.at || null; q.keep = o.keep || 0; return q;
}
function drawTimed(layer) {
  for (const q of timed) { if (!q.on || q.layer !== layer || q.age < 0) continue; const k = q.age / q.T, e = 1 - (1 - k) ** 3, s = lerp(q.s0, q.s1, e), fade = q.own ? 1 : k < q.hold ? 1 : 1 - (k - q.hold) / (1 - q.hold); let x = q.x, z = q.z; if (q.at) { x = X(q.at.x); z = Z(q.at.y); }
    let d1 = q.d1, d2 = q.d2; if (q.cool) d1 = max(0, 1 - k * q.cool); if (q.ty === TY.sigil) d1 = q.age * q.spin; if (q.ty === TY.burst) d2 = q.age * q.spin; quad(q.ty, x, q.y, z, q.rot + (q.ty === TY.sigil || q.ty === TY.burst ? 0 : q.spin * q.age), s, s * q.asp, q.c, q.a * fade, q.c2, q.add, k, d1, d2, q.seed, q.mode, q.tilt); }
}

/* ================= particles ================= */
const PT = { glow: 0, streak: 1, smoke: 2, paper: 3, star: 4, chunk: 5, ring: 6, flame: 7, coin: 8, badge: 9, plus: 10, bill: 11 };
const PV = `
attribute vec4 iA,iB,iC,iD; varying vec2 vU; flat varying vec4 vC,vD; flat varying float vS;
void main(){ vU=position.xy; vC=iC; vD=iD; vS=1.; float ty=iD.x; vec4 mv=viewMatrix*vec4(iA.xyz,1.); vec2 q=position.xy*iA.w; float r=iB.w;
  if(ty>.5&&ty<1.5){ vec3 v=(viewMatrix*vec4(iB.xyz,0.)).xyz; float l=length(v.xy)+1e-4; vec2 d=v.xy/l; float L=iA.w+min(l*.045,1.3); mv.xy+=d*position.x*L+vec2(-d.y,d.x)*position.y*iA.w; }
  else { float c=cos(r),s=sin(r); if((ty>2.5&&ty<3.5)||(ty>7.5&&ty<8.5)||ty>10.5){ float f=cos(r*2.3+iD.z*6.); vS=.55+.45*abs(f); q.y*=.25+.75*abs(f); if(ty<3.5)q.x*=.62; if(ty>10.5)q.x*=1.9; } else if(ty>6.5&&ty<7.5){ c=1.;s=0.; q.y*=1.55; q.y+=iA.w*.4; } mv.xy+=vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
  mv.z+=.12+iA.w*.3; gl_Position=projectionMatrix*mv; }`;
const PF = `
varying vec2 vU; flat varying vec4 vC,vD; flat varying float vS; ${NOISE}
void main(){ int ty=int(vD.x+.5); vec3 col=vC.rgb; float u=length(vU),cov=0.,add=vD.w,k=vD.y;
  if(ty==0)cov=pow(max(0.,1.-u),2.);
  else if(ty==1){ float x=vU.x*.5+.5; cov=smoothstep(1.,0.,abs(vU.y)/max(.05,x))*x*smoothstep(1.,.9,x); col*=1.+.8*smoothstep(.55,1.,x); }
  else if(ty==2){ float n=fbm(vU*1.7+vD.z*17.); float d=u+(n-.5)*.9; cov=smoothstep(.95,.25,d)*smoothstep(k*.9-.15,k*.9+.35,n+.12); col*=.62+.55*smoothstep(-.8,.9,vU.y+(n-.5)); }
  else if(ty==3)  { cov=1.; col*=vS*(.85+.3*step(0.,vU.x)); }
  else if(ty==4){ float s=abs(vU.x*vU.y); cov=clamp(smoothstep(.05*(1.-u),0.,s)*max(0.,1.-u)*1.4+pow(max(0.,1.-u*1.8),2.),0.,1.); }
  else if(ty==5){ float a=atan(vU.y,vU.x),R=.62+.3*h21(vec2(floor(a*1.2+vD.z*9.),vD.z)); cov=step(u,R); col*=.55+.6*step(vU.x*.5,vU.y)+.2*vU.y; }
  else if(ty==6)cov=smoothstep(.16,.02,abs(u-.8))+.12*step(u,.8);
  else if(ty==7){ vec2 p=vU; float n=fbm(vec2(p.x*2.2+vD.z*9.,p.y*1.5-k*3.+vD.z*5.)); float w=.72*(1.-smoothstep(-.7,1.,p.y))*smoothstep(-1.,-.55,p.y)+.0001; float d=abs(p.x+(n-.5)*.5*(p.y+1.)); cov=step(p.y,.97)*smoothstep(w,w*.35,d+k*.18)*smoothstep(k*1.2-.35,k*1.2,n+.15); col*=.75+.9*smoothstep(w*.6,0.,d)*smoothstep(.6,-.7,p.y); }
  else if(ty==8){ cov=step(u,.95); col*=(.45+.9*step(u,.7)*smoothstep(-.6,.8,vU.x+vU.y))*vS+.25; }
  else if(ty==9){ float a=atan(vU.x,vU.y),s=6.2831853/5.,q=abs(mod(a+s*.5,s)-s*.5); float d=u*cos(q-.0)+u*sin(q)*1.05; cov=smoothstep(.86,.8,d); col=mix(vec3(.05,.02,.01),col,smoothstep(.74,.68,d)); }
  else if(ty==10){ float d=min(max(abs(vU.x)*2.8,abs(vU.y)),max(abs(vU.y)*2.8,abs(vU.x))); cov=smoothstep(.95,.85,d); }
  else if(ty==11){ cov=1.; vec2 q=abs(vU); col=mix(col,vec3(.55,.06,.05),step(q.x,.55)*step(q.y,.5)*.9)*(vS+.1); }
  cov*=vC.w; ${END} }`;
const ST = 22; let P = null, pn = 0; // x y z vx vy vz | life max s0 s1 | c3 c23 | a add type rot spin seed+grav drag
function spawn(ty, x, y, z, vx, vy, vz, life, s0, s1, c, c2, a, add, grav, drag) {
  let i; if (pn < CAP.parts[lv]) i = pn++; else if (rnd() < .5) i = floor(rnd() * pn); else return; i *= ST; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = vx; P[i + 4] = vy; P[i + 5] = vz; P[i + 6] = life; P[i + 7] = life; P[i + 8] = s0; P[i + 9] = s1; P[i + 10] = c[0]; P[i + 11] = c[1]; P[i + 12] = c[2]; P[i + 13] = c2[0]; P[i + 14] = c2[1]; P[i + 15] = c2[2]; P[i + 16] = mute < 1 ? a * .7 : a; P[i + 17] = add; P[i + 18] = ty; P[i + 19] = rnd() * TAU; P[i + 20] = grav; P[i + 21] = drag;
}
function simulate(dt) {
  for (let q = 0; q < pn; q++) { const i = q * ST; P[i + 6] -= dt; if (P[i + 6] <= 0) { pn--; if (q !== pn) P.copyWithin(i, pn * ST, pn * ST + ST); q--; continue; }
    const f = max(0, 1 - P[i + 21] * dt), ty = P[i + 18]; P[i + 3] *= f; P[i + 5] *= f; P[i + 4] = P[i + 4] * f - P[i + 20] * dt; P[i] += P[i + 3] * dt; P[i + 1] += P[i + 4] * dt; P[i + 2] += P[i + 5] * dt; const sp = ty === 2 ? .5 : ty === 3 || ty === 8 || ty === 11 ? 5 : ty === 5 ? 7 : 1.2; const still = P[i + 1] < .07 && P[i + 20] > 0;
    if (still) { P[i + 1] = .06; if (ty === 1) P[i + 6] = min(P[i + 6], .05); if (P[i + 4] < -1.4 && (ty === 5 || ty === 8)) P[i + 4] *= -.42; else P[i + 4] = 0; P[i + 3] *= .82; P[i + 5] *= .82; } else P[i + 19] += sp * dt * (i & 1 || q & 1 ? 1 : -1); }
}
let live = 0; const im = { a: null, b: null, c: null, d: null };
function putPart(ty, x, y, z, s, rot, r, g, b, a, add, k, seed, vx, vy, vz) { if (live >= parts.cap || a <= .004) return; const j = live++ * 4; im.a[j] = x; im.a[j + 1] = y; im.a[j + 2] = z; im.a[j + 3] = s; im.b[j] = vx; im.b[j + 1] = vy; im.b[j + 2] = vz; im.b[j + 3] = rot; im.c[j] = r; im.c[j + 1] = g; im.c[j + 2] = b; im.c[j + 3] = a; im.d[j] = ty; im.d[j + 1] = k; im.d[j + 2] = seed; im.d[j + 3] = add; }
// a particle that exists for this frame only (stun stars, glowing shots)
const now1 = []; let nowN = 0; function dot(ty, x, y, z, s, c, a, add, rot = 0) { let o = now1[nowN]; if (!o) { if (nowN > 260) return; o = now1[nowN] = new Float32Array(11); } nowN++; o[0] = ty; o[1] = x; o[2] = y; o[3] = z; o[4] = s; o[5] = c[0]; o[6] = c[1]; o[7] = c[2]; o[8] = a; o[9] = add; o[10] = rot; }
function writeParts() {
  live = 0; for (let pass = 0; pass < 2; pass++) for (let q = 0; q < pn; q++) { const i = q * ST, add = P[i + 17]; if ((add > .4) !== (pass === 1)) continue; const k = 1 - P[i + 6] / P[i + 7], ty = P[i + 18], solid = ty === 3 || ty === 5 || ty === 8 || ty === 11; const a = P[i + 16] * (solid ? min(1, (1 - k) * 5) : ty === 2 ? min(1, k * 7) * (1 - k) ** .8 : ty === 7 ? min(1, k * 9) : 1 - k * k); const e = 1 - (1 - k) * (1 - k); putPart(ty, P[i], P[i + 1], P[i + 2], P[i + 8] + (P[i + 9] - P[i + 8]) * e, P[i + 19], lerp(P[i + 10], P[i + 13], k), lerp(P[i + 11], P[i + 14], k), lerp(P[i + 12], P[i + 15], k), a, add, k, (i * .137) % 1, P[i + 3], P[i + 4], P[i + 5]); }
  for (let i = 0; i < nowN; i++) { const o = now1[i]; putPart(o[0], o[1], o[2], o[3], o[4], o[10], o[5], o[6], o[7], o[8], o[9], 0, (i * .31) % 1, 0, 0, 0); } nowN = 0; parts.n = live; flush(parts);
}
const N = n => max(1, Math.round(n * CAP.much[lv] * mute));
/* ---- small recipes, all in scene units ---- */
const sparks = (x, y, z, n, c, c2, v = 6, s = .045, a0 = 0, spread = TAU, up = .6) => { for (let i = N(n); i--;) { const a = a0 + (rnd() - .5) * spread, q = v * rr(.35, 1); spawn(PT.streak, x, y, z, cos(a) * q, rr(-.2, 1) * v * up, sin(a) * q, rr(.16, .42), s * rr(.7, 1.3), s * .3, c, c2, 1, 1, 12, 3.2); } };
const smoke = (x, y, z, n, c, s = .5, v = 1.4, a = .5, life = .8, up = .8) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = v * rr(.4, 1); spawn(PT.smoke, x + cos(q) * s * .3, y + rnd() * .2, z + sin(q) * s * .3, cos(q) * w, up * rr(.3, 1), sin(q) * w, life * rr(.7, 1.2), s * rr(.5, .8), s * rr(1.2, 1.8), c, c, a, 0, -.2, 2.6); } };
const dustRing = (x, z, r, n, c = DUST, a = .5) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = r * rr(2, 3.4); spawn(PT.smoke, x + cos(q) * r * .25, .15, z + sin(q) * r * .25, cos(q) * w, rr(.2, .8), sin(q) * w, rr(.5, .95), .22, rr(.6, 1), c, c, a, 0, 0, 4.4); } };
const chunks = (x, y, z, n, c, v = 5, s = .1) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = v * rr(.3, 1); spawn(PT.chunk, x, y, z, cos(q) * w, rr(.5, 1.2) * v, sin(q) * w, rr(.7, 1.2), s * rr(.6, 1.5), s * .5, c, c, 1, 0, 17, .6); } };
const embers = (x, y, z, n, c, c2, r = .5, up = 2, life = .9) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = r * sqrt(rnd()); spawn(PT.glow, x + cos(q) * w, y, z + sin(q) * w, rr(-.5, .5), up * rr(.5, 1.2), rr(-.5, .5), life * rr(.6, 1.2), rr(.05, .1), .015, c, c2, 1, 1, -.6, .8); } };
const flames = (x, y, z, n, c, c2, r = .5, s = .45, up = 1.6, life = .5) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = r * sqrt(rnd()); spawn(PT.flame, x + cos(q) * w, y, z + sin(q) * w, 0, up * rr(.5, 1.1), 0, life * rr(.7, 1.3), s * rr(.6, 1.1), s * .4, c, c2, .8, .3, -.4, .4); } };
const paper = (x, y, z, n, v = 5, up = 6, set = PAPER, life = 2.2, s = .085) => { for (let i = N(calm ? n * .4 : n); i--;) { const q = rnd() * TAU, w = v * rr(.15, 1), c = one(set); spawn(PT.paper, x, y, z, cos(q) * w, up * rr(.5, 1.15), sin(q) * w, life * rr(.6, 1.2), s * rr(.7, 1.3), s, c, c, 1, 0, 7, 1.7); } };
const coins = (x, y, z, n, v = 2.6) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = v * rr(.3, 1); spawn(PT.coin, x, y, z, cos(q) * w, rr(3.5, 6.5), sin(q) * w, rr(.8, 1.4), .1, .09, GOLD, GOLD, 1, 0, 14, .5); } };
const twinkle = (x, y, z, n, c, r = .6, up = 1.4, s = .16, life = .7) => { for (let i = N(n); i--;) { const q = rnd() * TAU, w = r * sqrt(rnd()); spawn(PT.star, x + cos(q) * w, y + rnd() * .5, z + sin(q) * w, 0, up * rr(.4, 1.2), 0, life * rr(.6, 1.2), s * rr(.6, 1.2), .02, c, c, 1, 1, 0, .8); } };
const wave = (x, z, r, c, c2, T_ = .4, a = .9, th = .4, rough = .6, wait = 0, y = .07) => { if (c !== HOT && c !== LEAD && c !== HUR) { T_ *= .8; a *= .55; th *= .6; } return show(TY.wave, T_, { x, y, z, s0: r * .3, s1: r * 1.06, c, c2, a, d1: th, d2: rough, add: .65, wait }); };
const flare = (x, y, z, s, c, c2 = c, T_ = .16, a = 1) => show(TY.flare, T_, { x, y, z, s0: s * .6, s1: s * 1.25, c, c2, a, add: .95, mode: 2, tilt: .8, rot: rnd() * PI, hold: .25 });
const glow = (x, y, z, s, c, T_ = .3, a = .6, own = {}) => show(TY.glow, T_, { x, y, z, s0: s, s1: s * 1.3, c, a, add: 1, mode: 2, tilt: 1, hold: .1, ...own });
const scorch = (x, z, r, heat = HOT, T_ = 5, a = .85) => show(TY.scorch, T_, { x, y: .03, z, s0: r, s1: r, c: heat, a, d1: 1, add: 0, cool: 3.2, hold: .55, rot: rnd() * TAU, layer: -1 });
const crack = (x, z, r, c, T_ = 3.5) => show(TY.crack, T_, { x, y: .035, z, s0: r, s1: r, c, a: .95, add: 0, cool: 4, hold: .6, rot: rnd() * TAU, layer: -1 });
const beam = (x, z, w, h, c, c2, T_ = .7, a = .8, wait = 0) => show(TY.beam, T_, { x, y: 0, z, s0: w * 1.2, s1: w * .5, asp: h / w, c, c2, a, add: .9, mode: 1, hold: .2, wait });
/* ---- light ---- */
function light(x, y, z, c, power, T_ = .3) { if (!lights.length) return; let b = lights[0]; for (const l of lights) { if (l.k <= 0) { b = l; break; } if (l.k * l.pw < b.k * b.pw) b = l; } b.pw = power * mute * (calm ? .25 : .42); b.k = 1; b.T = T_; b.L.color.setRGB(c[0], c[1], c[2]); b.L.position.set(x, y + 1, z); }
/* ---- later ---- */
const cues = []; const at = (t, fn, i = 0) => { cues.push({ t, fn, i, m: mute, f: friend }); };

/* ================= flying objects ================= */
const pool = {}, mats = {}; let M4, Qt, Eu, V1, V2;
const KIT = {
  hammer(M, k, S, mt) { return k.p('hip', M.CY(), mt('#7a4a26', .5), [0, 1.5, 0], [0, 0, 0], [.09, 2.2, .09]).p('hip', M.CY(1, 1, 24), mt('#c3222b', .28), [0, .42, 0], [0, 0, PI / 2], [.52, 1.35, .52]).p('hip', M.TO(.12), mt('#e0a748', .24, .95), [.62, .42, 0], [0, PI / 2, 0], .5).p('hip', M.TO(.12), mt('#e0a748', .24, .95), [-.62, .42, 0], [0, PI / 2, 0], .5).p('hip', M.TO(.1), mt('#e0a748', .24, .95), [0, .42, 0], [0, PI / 2, 0], .54); },
  glove(M, k, S, mt) { const g = mt('#c8202a', .24); k.p('hip', S(24), g, [0, 0, .2], [0, 0, 0], [.62, .56, .68]).p('hip', S(18), g, [.1, -.02, .62], [0, 0, 0], [.5, .47, .4]).p('hip', S(16), g, [.5, .16, .22], [0, .4, 0], [.2, .22, .42]).p('hip', M.CY(1, 1.12), mt('#f3e6c8', .5), [0, 0, -.42], [PI / 2, 0, 0], [.42, .3, .42]).p('hip', M.TO(.1), mt('#e0a748', .24, .95), [0, 0, -.56], [0, 0, 0], .45); return k; },
  coil(M, k, S, mt) { const p = []; for (let i = 0; i <= 132; i++) p.push([cos(i / 132 * TAU * 11) * .3, sin(i / 132 * TAU * 11) * .3, i / 132]); return k.p('hip', M.TU(p, .05, 190), mt('#cfd8dc', .2, 1)); },
  candle(M, k, S, mt) { return k.p('hip', M.LA([[.34, 0], [.36, .3], [.32, 1.5], [.34, 1.62], [.2, 1.6], [0, 1.52]]), mt('#d8c39a', .5)).p('hip', M.TO(.3), mt('#d8c39a', .5), [0, .06, 0], [PI / 2, 0, 0], [.38, .38, .3]).p('hip', S(12), mt('#ffcf6a', .5, 0, 4), [0, 1.86, 0], [0, 0, 0], [.11, .24, .11]); },
  cork(M, k, S, mt) { return k.p('hip', M.CY(.8, 1), mt('#c9925a', .6, 0, .25), [0, 0, 0], [PI / 2, 0, 0], [.13, .3, .13]).p('hip', M.TO(.2), mt('#e02a32', .2, 0, .8), [0, 0, -.1], [0, 0, 0], .13); },
  bigcard(M, k, S, mt) { k.p('hip', M.BX(.1), mt('#e9d8b0', .6), [0, 0, 0], [0, 0, 0], [1.9, .07, 2.8]).p('hip', M.BX(.1), mt('#17867c', .5, 0, .3), [0, .02, 0], [0, 0, 0], [1.6, .06, 2.5]).p('hip', M.BX(.1), mt('#e9d8b0', .6), [0, .035, 0], [0, 0, 0], [1.46, .06, 2.36]).p('hip', M.BX(.02), mt('#17867c', .5, 0, .4), [0, .06, 0], [0, PI / 4, 0], [.86, .06, .86]).p('hip', M.BX(.02), mt('#ffcf4a', .4, .3, .9), [0, .08, 0], [0, PI / 4, 0], [.52, .06, .52]); for (const [a, b] of [[.52, .95], [-.52, -.95]]) k.p('hip', M.BX(.02), mt('#17867c', .5, 0, .4), [a, .06, b], [0, PI / 4, 0], [.2, .06, .2]); return k; },
  sun(M, k, S, mt) { k.p('hip', S(20), mt('#d8ffd0', .5, 0, 1.8), [0, 0, 0], [0, 0, 0], .5); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.p('hip', M.CO(4), mt('#7fe0a4', .5, 0, 1.4), [cos(a) * .66, 0, sin(a) * .66], [PI / 2, 0, a - PI / 2], [.12, .3, .1]); } return k; },
};
const CAPS = { knife: 110, ball: 40, card: 40, shard: 90, pin: 40, cork: 60, note: 90, bag: 24, prize: 30, candle: 30, wheel: 18 };
function geoOf(k) { const M = window.Models; if (!KIT[k]) return M.kind(k === 'wheel' ? 'bigwheel' : k).geo; const q = new M.Kit({ hip: [null, 0, 0, 0] }); return (KIT[k](M, q, M.S, M.mt) || q).make(); }
function mat(foe) { if (mats[foe]) return mats[foe]; const m = window.Models.material(), u = m.userData.u; if (foe) { u.uRim.value.set('#ff5a1a'); u.uRimK.value = .8; u.uTint.value.setRGB(.05, .004, .001); } else { u.uRim.value.set('#fff0d0'); u.uRimK.value = .9; } return mats[foe] = m; }
function put(k, foe, x, y, z, rx, ry, rz, s, sy = s, sz = s) {
  const id = foe ? k + '!' : k; let p = pool[id]; if (!p) { const cap = CAPS[k] || 16, m = new T.InstancedMesh(geoOf(k), mat(foe ? 1 : 0), cap); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.count = 0; root.add(m); p = pool[id] = { m, cap, n: 0 }; }
  if (p.n >= p.cap) return; Eu.set(rx, ry, rz, 'YXZ'); Qt.setFromEuler(Eu); V1.set(x, y, z); V2.set(s, sy, sz); M4.compose(V1, Qt, V2); M4.toArray(p.m.instanceMatrix.array, p.n++ * 16);
}
function flushObjects() { for (const k in pool) { const p = pool[k]; p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.m.instanceMatrix.clearUpdateRanges(); p.m.instanceMatrix.addUpdateRange(0, p.n * 16); p.m.instanceMatrix.needsUpdate = true; } p.n = 0; } }

/* ================= warnings and ground ================= */
const seen = [];
const OBJ = { bag: 'bag', hammer: 'hammer', gift: 'gift', prize: 'prize', claw: 'clawhand', candle: 'candle' };
const POOLS = [[C('#7fae2e'), C('#1c2c10')], [C('#d8d2c8'), C('#5a5450')], [C('#f0dcb0'), C('#8a6a44')], [C('#ff6a14', 1.1), C('#3a0c04')]];
function mineOwner(z) { if (z.card) return 3; for (const h of cur.heroes) for (const s of h.sk || []) if (s.kind === 'blast' && s.r === z.r) return IDS.indexOf(h.id); return 0; }
function drawZones(room, dt) {
  for (const z of room.zones) { if (z.foe) continue; if (z.kind === 'belt') { const L = z.len / U; quad(TY.belt, X(z.x) + cos(z.a) * L / 2, .035, Z(z.y) + sin(z.a) * L / 2, z.a, L / 2, z.w / U / 2, C1.wax, min(1, z.dur * 3), C1.wax, 0, abs(z.px || 95) / U); continue; } if (z.scene || !(z.r > 0)) continue; const own = meet(z).own; mute = room.heroes.some(h => h.i < room.run.humans && h.id === IDS[own]) ? 1 : MATE; drawFriend(z, dt); mute = 1; }
}
function meet(z) { let f = z._fx; if (!f) { f = z._fx = { w: max(z.wait || 0, z.t || 0, .001), seed: rnd() * 9, own: z.kind === 'mine' ? mineOwner(z) : z.h ? IDS.indexOf(z.h.id) : 0, em: 0, r0: z.r, end: z.shape === 'ring' ? (z.r + (z.grow || 0) * (z.dur || 0)) / U : 0, f: 0, t: 0, z }; seen.push(f); } f.f = frame; f.t = z.t; f.x = z.x; f.y = z.y; return f; }
function underBoss(x, y, R) { const b = cur && cur.boss; return !!b && !b.gone && (hyp(X(b.x) - x, Z(b.y) - y) < R + b.r / U || !!b.mate && hyp(X(b.mate.x) - x, Z(b.mate.y) - y) < R + b.r / U); } // quiet friendly ground, so a boss is never hidden in rings
// Every fire a performer leaves on the floor is the same pale green ghost fire, whoever lit it. Red and orange always hurt.
const FIRE = PAL[2];
function drawFriend(z, dt) {
  const f = z._fx, fire = !(z.t > 0) && !z.omen, p = fire ? FIRE : PAL[f.own] || PAL[0], x = X(z.x), y = Z(z.y), R = z.r / U;
  if (z.t > 0) { const k = 1 - z.t / f.w, h = z.t; quad(TY.mine, x, .05, y, 0, R + .3, R + .3, p[0], .5, p[1], .2, k, R, 0, f.seed);
    if (z.card) { const q = clamp(h / .22, 0, 1); put('card', 0, x, .1 + q * 5, y, .3 * q, q * 7, 0, underBoss(x, y, R * .5) ? 1.3 : 1.7); quad(TY.trail, x, .4 + q * 4, y, 0, .8, .22, p[0], 0, p[1], 1); }
    else if (f.own === 2) { const q = h / f.w, s = .35 + (1 - q) * .6; put('sun', 0, x, .8 + q * q * 7, y, 0, now * 2, 0, s); quad(TY.glow, x, .8 + q * q * 7, y, 0, s * 2.6, s * 2.6, p[0], .75, p[1], 1, 0, 0, 0, 0, 2, .3); quad(TY.spiral, x, .06, y, 0, R, R, p[0], .5 * (1 - q), p[1], .8, 0, 0, 0, f.seed); if (z.pull) quad(TY.spiral, x, .07, y, now * -5, R * 1.5, R * 1.5, p[0], .5, p[1], .7, 0, 0, 0, f.seed + 3); if (rnd() < dt * 40) embers(x, .8 + q * 6, y, 2, p[0], p[1], .6, .5, .5); }
    else if (f.own === 0) { const q = clamp(h / .3, 0, 1); quad(TY.glow, x, .06, y, 0, R, R, p[0], (1 - q) * .3, p[1], .8); }
    else if (f.own === 4) { const q = clamp(h / f.w, 0, 1); quad(TY.glow, x, .3 + q * 4, y, 0, .5, .5, p[0], .9, p[1], .9, 0, 0, 0, 0, 2); } return; }
  const omen = z.omen, hoop = !omen && f.own === 5, a = min(1, z.dur * 2.5, (f.age = (f.age || 0) + dt) * 5); quad(TY.field, x, .045, y, 0, R + .45, R + .45, p[0], a * (underBoss(x, y, R) ? .26 : .46), p[1], .3, 0, R, omen ? 1 : hoop ? 2 : 0, f.seed); f.em -= dt; if (f.em <= 0) { f.em = (underBoss(x, y, R) ? .13 : .05) / CAP.much[lv]; const q = rnd() * TAU, w = hoop ? R * .93 : R * sqrt(rnd()) * .92, px = x + cos(q) * w, pz = y + sin(q) * w;
    if (omen) { if (rnd() < .45) spawn(PT.star, px, .1, pz, 0, rr(.5, 1.1), 0, .9, .1, .02, p[2], p[0], .8, 1, 0, 0); } else { spawn(PT.flame, px, .12, pz, 0, rr(.5, 1.2), 0, rr(.35, .6), hoop ? .5 : .42, .2, p[0], p[1], .85, .5, -.4, .4); if (rnd() < .3) spawn(PT.glow, px, .2, pz, rr(-.3, .3), rr(1, 2), rr(-.3, .3), .8, .05, .01, p[2], p[0], 1, 1, 0, .4); } }
}
function drawDanger(room, dt) {
  drawWarnings(room, dt); drawOrder(room); drawGhosts(room); for (const z of room.zones) if (z.kind === 'safe') { const x = X(z.x), y = Z(z.y), R = z.r / U, a = min(1, z.dur * 4); quad(TY.glow, x, .06, y, 0, R * 1.15, R * 1.15, HEALC, .5 * a, HEAL2, .3); quad(TY.area, x, .065, y, 0, R + .2, R + .2, HEALC, a, HEAL2, .1, 0, R); quad(TY.beam, x, 0, y, 0, R * .8, 2.6, HEALC, .4 * a, HEAL2, .9, 0, 0, 0, 1, 1); }
}
// The order, printed where the player will look: on the lane, level with the hero when it first shows.
let eye = null; const taken = [];
// where a number may sit: inside the picture, off the panels at the top, the bottom and the left
function clearSpot(x, z) { if (!eye) return true; V1.set(x, 0, z).project(eye); return abs(V1.x) < .88 && V1.y < .6 && V1.y > (abs(V1.x) < .52 ? -.36 : -.78) && !(V1.x < -.6 && V1.y > .3); }
// how much of a number at x, z stands behind a performer or the boss
function hiddenBy(room, x, y) { let c = 0; for (const h of room.heroes) if (!h.dead && abs(X(h.x) - x) < 1.4 && Z(h.y) - y > -1 && Z(h.y) - y < 2.4) c += 14; const b = room.boss; if (b && !b.gone && abs(X(b.x) - x) < 2.4 && Z(b.y) - y > -1.6 && Z(b.y) - y < 4) c += 20; return c; }
function placeNumber(z, f, room) {
  const L = z.len / U, ca = cos(z.a), sa = sin(z.a), h = room.heroes[0], hx = X(h.x), hz = Z(h.y); let best = 1e9, bx = 0, bz = 0; for (let q = 1; q <= L - 1; q += .6) { const x = X(z.x) + ca * q, y = Z(z.y) + sa * q; let c = abs(hyp(x - hx, y - hz) - 3.2); if (!clearSpot(x, y)) c += 60; c += hiddenBy(room, x, y); for (const t of taken) { const d = max(abs(t.tx - x), abs(t.tz - y) * .85); if (d < 2) c += 30 + (2 - d) * 20; } if (c < best) { best = c; bx = x; bz = y; } }
  f.tx = bx; f.tz = bz; if (f.nx === undefined) { f.nx = bx; f.nz = bz; }
}
function drawOrder(room) {
  let n1 = 99, n2 = 99; taken.length = 0; for (const z of room.zones) if (z.foe && z.n && z.shape === 'l' && z.t > 0) { if (z.t < n1) { n2 = n1; n1 = z.t; } else if (z.t < n2) n2 = z.t; if (z._fx && z._fx.tx !== undefined) taken.push(z._fx); }
  for (const z of room.zones) { if (!z.foe || !z.n || z.shape !== 'l' || !(z.t > 0) || z.n > 9) continue; const f = meet(z); if (f.tx === undefined || (f.chk = (f.chk || 0) + 1) % 20 === 0 && (!clearSpot(f.tx, f.tz) || hiddenBy(room, f.tx, f.tz))) { const i = taken.indexOf(f); if (i >= 0) taken.splice(i, 1); placeNumber(z, f, room); taken.push(f); } f.nx += (f.tx - f.nx) * .16; f.nz += (f.tz - f.nz) * .16;
    const first = z.t <= n1 + .01, near = first || z.t <= n2 + .01; f.nk = min(1, (f.nk || 0) + (first ? .12 : 0)); const s = (z.kind === 'ray' ? .8 : .98) * (first ? 1.06 + .3 * (1 - f.nk) : near ? .92 : .72); quad(TY.numeral, f.nx, .075, f.nz, 0, s, s * 1.22, near ? WHITE : C1.sand, min(1, (f.w - z.t) * 8) * (first ? 1 : near ? .86 : .34), HOT, 0, 0, z.n); }
}
const covers = (z, x, y) => { if (z.safe) return !z.safe.some(p => hyp(x - p.x, y - p.y) < p.r); if (z.shape === 'l') { const c = cos(z.a), s = sin(z.a), u = (x - z.x) * c + (y - z.y) * s, v = abs((y - z.y) * c - (x - z.x) * s); return u > -10 && u < z.len && v < z.w / 2 + 11; } return z.shape !== 'ring' && hyp(x - z.x, y - z.y) < z.r + 9; };
// What hits a reflection hurts its hero: both stand in the same glass ring, and yours is tied to you. The tie turns hot when the reflection stands in danger.
function drawGhosts(room) {
  if (!room.ghosts) return; for (const o of room.ghosts) { const h = room.heroes[o.i]; if (!h) continue; const me = h.i < room.run.humans, x = X(h.x), gx = X(o.x), y = Z(o.y), L = abs(gx - x); let hot = false; for (const z of room.zones) if (z.foe && covers(z, o.x, o.y)) { hot = true; break; } const c = hot ? HOT : C3.shl, a = me ? .95 : .4, p = hot ? 1 + .1 * sin(now * 16) : 1;
    quad(TY.wave, gx, .07, y, 0, .95 * p, .95 * p, c, a, hot ? LEAD : C3.sh, .3, .2, .2, 0, 1); quad(TY.bubble, gx, .95, y, 0, .8, 1.2, C3.shl, me ? .85 : .4, C3.sh, .4, 1, 0, 0, h.i, 2, .5); if (hot) quad(TY.wave, x, .07, y, 0, 1.05 * p, 1.05 * p, HOT, a, LEAD, .3, .2, .2, 0, 1); if (me && L > 1.6) quad(TY.tie, (x + gx) / 2, .07, y, gx > x ? 0 : PI, L / 2, .3, c, hot ? .95 : .7, c, .3, 0, L); }
}
function drawWarnings(room, dt) {
  for (const z of room.zones) { if (!z.foe) continue; const f = meet(z), x = X(z.x), y = Z(z.y), late = z.t > 0 ? 1 - z.t / f.w : 1, R = z.r / U, soft = min(1, (f.w - z.t) * 14 + .15) * (z.n ? 1 - .5 * clamp((z.t - .9) * 1.4, 0, 1) : 1); // lanes that land one after another: the next one is the brightest
    if (z.shape === 'l') { const L = z.len / U, W = z.w / U, ca = cos(z.a), sa = sin(z.a), on = z.t <= 0 && (z.dps || z.dmg2), st = on ? 4 : z.kind === 'ray' ? 1 : z.kind === 'rail' ? 2 : 0; quad(TY.line, x + ca * L / 2, .055, y + sa * L / 2, z.a, L / 2 + .5, W / 2 + .5, HOT, on ? min(1, z.dur * 4) : soft, HOT, 0, late, L, W, f.seed, 0, 0, st); if (z.link) quad(TY.chain, x + ca * L / 2, .95, y + sa * L / 2, z.a, L / 2, .13, GOLD, 1, C1.sand, 0); if (on && rnd() < dt * 34 * CAP.much[lv]) { const q = rnd() * L; sparks(x + ca * q, .15, y + sa * q, 2, LEAD, HOT, 3.4, .04); }
      if (z.kind === 'glove' && z.t < .3) { const q = z.t / .3; put('glove', 1, x + ca * (.6 - q * .5), 1, y + sa * (.6 - q * .5), 0, PI / 2 - z.a, 0, .8); } if (z.kind === 'rail' && rnd() < dt * 30) { const q = rnd() * L; sparks(x + ca * q, .1, y + sa * q, 2, LEAD, HOT, 3, .035); } continue; }
    if (z.shape === 'ring') { const k = z.t > 0 ? late : 1, S = k < 1 ? min(f.end, 4.5) + .5 : R + 1.2; quad(TY.ring, x, .055, y, 0, S, S, HOT, k < 1 ? soft : min(1, z.dur * 4), HOT, 0, k, R, 24 / U, f.seed, 0, 0, f.end); f.em -= dt; if (k >= 1 && f.em <= 0) { f.em = .03 / CAP.much[lv]; for (let i = 0; i < 3; i++) { const q = rnd() * TAU; spawn(PT.streak, x + cos(q) * R, .15, y + sin(q) * R, cos(q) * 4, rr(.6, 2), sin(q) * 4, .3, .05, .01, LEAD, HOT, 1, 1, 5, 1); } } continue; }
    if (z.dps && !z.dmg) { const st = z.steam ? 1 : z.kind === 'wax' ? 2 : z.kind === 'fire' ? 3 : 0, pc = POOLS[st]; f.age = (f.age || 0) + (z.t > 0 ? 0 : dt); const gone = z.t > 0 ? 1 : min(1, z.dur * 2.2); quad(TY.pool, x, .042, y, 0, R + .4, R + .4, pc[0], gone, pc[1], 0, z.t > 0 ? min(.999, late) : 1, R * (z.t > 0 ? 1 : .8 + .2 * min(1, f.age * 6)), st, f.seed);
      f.em -= dt; if (z.t <= 0 && f.em <= 0) { f.em = (st === 1 ? .07 : .22) / CAP.much[lv]; const q = rnd() * TAU, w = R * .8 * sqrt(rnd()), px = x + cos(q) * w, pz = y + sin(q) * w; if (st === 1) spawn(PT.smoke, px, .1, pz, 0, rr(1.6, 2.6), 0, .8, .25, .8, pc[0], pc[0], .34, 0, 0, .6); else if (st === 3) spawn(PT.flame, px, .1, pz, 0, 1, 0, .5, .4, .15, LEAD, HOT, .9, .7, 0, 0); else spawn(PT.ring, px, .08, pz, 0, .5, 0, .6, .03, .11, pc[0], pc[0], .7, 0, 0, 0); } continue; }
    // a round hit that is coming, and the thing that brings it
    const big = z.kind === 'leap' || R > 2.6, gift = z.kind === 'gift', ob = OBJ[z.kind]; quad(TY.circle, x, .055, y, 0, R + .7, R + .7, HOT, soft, HOT, 0, late, R, z.safe ? 3 : z.kind === 'claw' ? 2 : big ? 1 : 0, f.seed);
    if (z.kind === 'candle' && z.t < .5) { const q = z.t / .5; quad(TY.shade, x, .06, y, 0, .6, .6, INK, .6 * (1 - q), INK, 0); put('candle', 1, x, q * q * 7, y, 0, 0, 0, 1.15); }
    else if (z.kind === 'claw') { const q = z.t < .16 ? z.t / .16 : 1, w = z.t < .16 ? 0 : sin(now * 5) * .1; quad(TY.shade, x, .06, y, 0, R * .8, R * .8, INK, .35 + late * .25, INK, 0); put('clawhand', 1, x + w, .15 + q * q * 3.6 + (z.t >= .16 ? (1 - late) * 3 : 0), y, 0, now * .8, w, 1.15); }
    else if (gift) { const age = f.w - z.t, q = age < .4 ? 1 - age / .4 : 0, hop = abs(sin(now * (6 + late * 16))) * .16 * late; put('gift', 1, x, q * q * 7 + hop, y, 0, f.seed + sin(now * 22) * .12 * late, sin(now * (9 + late * 20)) * .13 * late, 1 + late * .25); if (q > 0) quad(TY.shade, x, .06, y, 0, .8, .8, INK, .6 * (1 - q), INK, 0); if (late > .5 && rnd() < dt * 30) sparks(x, 1, y, 1, LEAD, HOT, 2.5, .035, 0, TAU, 1.4); }
    else if (ob && z.t < .55) { const q = z.t / .55, tip = z.kind === 'hammer' ? -q * 1.1 : 0; quad(TY.shade, x, .06, y, 0, R * .75, R * .75, INK, .65 * (1 - q), INK, 0); put(ob, 1, x, q * q * 9, y, tip, z.kind === 'hammer' ? .3 : f.seed + now * 4 * q, z.kind === 'hammer' ? 0 : q * 1.4, z.kind === 'hammer' ? 1.35 : z.kind === 'prize' ? 1.25 : 1.35); }
    else if (z.kind === 'leap') quad(TY.shade, x, .06, y, 0, R * .85, R * .85, INK, .2 + late * .55, INK, 0);
    else if (!ob && z.kind !== 'bang' && late > .75) { const q = (late - .75) / .25; quad(TY.glow, x, .3, y, 0, R * .8, R * .8, LEAD, q * .35, HOT, 1); }
  }
}
// a warning that has just run out: show the hit in the shape it was drawn
function landed(f) {
  const z = f.z, x = X(f.x), y = Z(f.y), R = z.r / U, k = z.kind; if (z.show || z.dps && !z.dmg) return; if (!z.foe) return; if (!z.dmg && z.shape === 'l') return;
  if (z.shape === 'ring') return; if (z.shape === 'l') { const L = z.len / U, W = z.w / U, ca = cos(z.a), sa = sin(z.a), mx = x + ca * L / 2, my = y + sa * L / 2; show(TY.blast, .34, { x: mx, y: .1, z: my, rot: z.a, s0: L / 2, s1: L / 2, asp: W / L, c: LEAD, c2: HOT, a: .95, add: .35, own: 1, layer: 0 });
    if (k === 'glove') { show(-1, .42, { x, z: y, rot: z.a, s0: L, s1: L, layer: 2 }); glow(x + ca * L * .7, 1, y + sa * L * .7, 1.6, HOT, .25, .5); } const n = N(k === 'ray' ? 14 : 9), step = L / n; for (let i = 0; i < n; i++) { const q = step * (i + rnd()), px = x + ca * q, pz = y + sa * q; if (abs(px) > 13 || abs(pz) > 9) continue; if (k === 'ray') sparks(px, .3, pz, 2, LEAD, HOT, 4); else { smoke(px, .1, pz, 1, DUST, .5, 1, .4, .6); sparks(px, .15, pz, 1, LEAD, HOT, 4); } }
    if (k === 'rail') { chunks(x + ca * L / 2, .2, y + sa * L / 2, 10, WOOD, 6); light(mx, 1.5, my, HOT, 40, .4); } return; }
  if (z.safe) { wave(x, y, 15, LEAD, HOT, .6, 1, .3, .6); wave(x, y, 11, HOT, HOT, .7, .8, .3, .6, .08); light(x, 3, y, HOT, 160, .6); return; } const big = R > 2.2; flare(x, .5, y, R * (big ? .9 : .8), LEAD, HOT, .15); wave(x, y, R * 1.05, LEAD, HOT, .32, .95, .5, .8); scorch(x, y, R * .85, HOT, big ? 6 : 3.6, .75); dustRing(x, y, R, big ? 26 : 11); sparks(x, .2, y, big ? 26 : 10, LEAD, HOT, 5 + R); if (big || k === 'hammer') light(x, 1.4, y, HOT, big ? 90 : 45, .3);
  if (k === 'hammer') { crack(x, y, R * 1.15, HOT); chunks(x, .2, y, 12, WOOD, 6); show(-2, .3, { x, z: y, s0: 1, layer: 2 }); } else if (k === 'bag') { smoke(x, .3, y, 9, C1.sand, .7, 3, .7, .9); chunks(x, .3, y, 6, C1.sand, 4, .07); } else if (k === 'prize') { chunks(x, .3, y, 7, GOLD, 5, .08); paper(x, .3, y, 6, 4, 4); } else if (k === 'gift') { paper(x, .6, y, 20, 6, 6); chunks(x, .4, y, 6, C1.teal, 5); light(x, 1.2, y, HOT, 50, .3); }
  else if (k === 'candle') { flames(x, .1, y, 9, LEAD, HOT, R * .7, .8, 2.6, .5); smoke(x, .2, y, 5, C1.wax, .6, 2.4, .5); } else if (k === 'claw') { chunks(x, .2, y, 9, WOOD, 5); show(TY.claws, .4, { x, y: .12, z: y, rot: .6, s0: R * .8, s1: R, c: LEAD, c2: HOT, a: .9, layer: 1 }); } else if (k === 'leap') { crack(x, y, R * 1.3, HOT, 5); chunks(x, .3, y, 22, WOOD, 7, .13); dustRing(x, y, R * 1.25, 16); } else if (k === 'bang') { flames(x, .3, y, 8, LEAD, HOT, R * .5, .75, 1.6, .4); paper(x, .8, y, 10, 5, 5, TOYS); } else chunks(x, .15, y, 5, WOOD, 4, .07);
}
const C1 = { sand: C('#c9a468'), teal: C('#17867c'), wax: C('#f1e4c8', .8) };
function drawObjectsTimed() { for (const q of timed) { if (!q.on || q.ty >= 0 || q.age < 0) continue; const k = q.age / q.T; if (q.ty === -1) { const ca = cos(q.rot), sa = sin(q.rot), e = k < .3 ? 1 - (1 - k / .3) ** 2 : 1 - (k - .3) / .7, L = max(.8, q.s0 * e), ry = PI / 2 - q.rot; put('glove', 1, q.x + ca * L, .95, q.z + sa * L, 0, ry, k < .3 ? 0 : sin(k * 40) * .1, 1.25); put('coil', 1, q.x + ca * .4, .95, q.z + sa * .4, 0, ry, 0, 1, 1, max(.2, L - .9)); if (k < .3) quad(TY.trail, q.x + ca * L * .55, .95, q.z + sa * L * .55, q.rot, L * .5, .8, LEAD, .5, HOT, .9); } else if (q.ty === -2) put('hammer', 1, q.x, 0, q.z, 0, .3, 0, 1.35, 1.35 * (1 - .12 * sin(min(1, k * 4) * PI))); else if (q.ty === -3) { const e = min(1, k * 2.2), y = 7 * (1 - e) ** 2 + .15 + (k > .75 ? (k - .75) * 9 : 0); put('bigcard', 0, q.x, y + .5, q.z, .5 * e, (1 - e) * 9, 0, q.s0 * (k > .85 ? (1 - k) / .15 : 1)); } else if (q.ty === -4) { const hx = q.at ? X(q.at.x) : q.x, hz = q.at ? Z(q.at.y) : q.z, e = min(1, k * 6, (1 - k) * 8); for (let i = 0; i < 14; i++) { const a = now * 7 + i / 14 * TAU, R = q.s0 * e * (i & 1 ? 1 : .72); put('knife', 0, hx + cos(a) * R, .9 + (i & 1) * .5, hz + sin(a) * R, 0, -a, PI / 2, 1.5); } } } }

/* ================= shots ================= */
const SPIN = { pin: 1, ball: 1, cork: 0, bigball: 1, card: 1 };
function drawShots(room, dt) {
  const much = CAP.much[lv]; for (let pass = 1; pass >= 0; pass--) for (const s of room.shots) { if ((s.foe ? 1 : 0) !== pass) continue; const v = hyp(s.vx, s.vy) || 1, a = Math.atan2(s.vy, s.vx), x = X(s.x), y = Z(s.y), ca = s.vx / v, sa = s.vy / v, seed = s._sd ||= rnd() * 9 + .01, ry = PI / 2 - a, r = s.r / U;
    if (s._x === undefined) { s._x = s.x; s._y = s.y; } const far = min(1, hyp(s.x - s._x, s.y - s._y) / 60);
    if (s.foe) { const k = s.kind;
      if (k === 'wheel') { quad(TY.trail, x + ca * 2.1, .05, y + sa * 2.1, a + PI, 2.1, r * .95, HOT, .5, HOT, .3, 0, 0, 1, seed); quad(TY.shade, x, .05, y, a, 1.1, .5, INK, .6, INK, 0); quad(TY.trail, x - ca * 1, .5, y - sa * 1, a, 1.5, .7, LEAD, .55, HOT, .9, 0, 0, 0, seed); quad(TY.glow, x, 1, y, 0, 1.7, 1.7, HOT, .5, HOT, 1, 0, 0, 0, 0, 2, -.6); s._d = (s._d || 0) + v * dt / U; put('wheel', 1, x, r + .02, y, 0, -a, -s._d / r, r); if (rnd() < dt * 22 * much) { smoke(x - ca, .1, y - sa, 1, DUST, .5, .6, .45, .6); sparks(x, .08, y, 2, LEAD, HOT, 4, .04, a + PI, 1.2, .5); } continue; }
      // the danger colour sits under every enemy shot at the size that really hits
      const R = r + .1; quad(TY.circle, x, .05, y, 0, R + .5, R + .5, HOT, .8, HOT, 0, 1, R, 0, seed); const L = clamp(v / 420, .45, 1.3); quad(TY.trail, x - ca * L * .8, .45, y - sa * L * .8, a, L, .15 + r * .55, LEAD, .85, HOT, .85, 0, 0, 0, seed); if (lv) quad(TY.glow, x, .45, y, 0, .42 + r, .42 + r, HOT, .55, HOT, 1, 0, 0, 0, 0, 2, -.1);
      if (k === 'spark') { dot(PT.glow, x, .45, y, .36, LEAD, 1, 1); dot(PT.star, x, .45, y, .42, WHITE, .9, 1, now * 6 + seed); } else if (k === 'hook') { const fx = s.drag ? s.drag.x : s._x, fy = s.drag ? s.drag.y : s._y, dx = s.x - fx, dy = s.y - fy, D = hyp(dx, dy) / U; quad(TY.chain, X((s.x + fx) / 2), .48, Z((s.y + fy) / 2), Math.atan2(dy, dx), D / 2, .1, C2.steel, 1, C2.iron, 0); put('hook', 1, x, .44, y, 0, ry, 0, 1.15); } else if (k === 'bigball') { s._d = (s._d || 0) + v * dt / U; put('bigball', 1, x, .44, y, s._d / .42, ry, 0, 1.05); } else if (k === 'shard') put('shard', 1, x, .45, y, 0, ry, now * 9, 1.1); else if (k === 'note') put('note', 1, x, .45 + sin(now * 7 + seed) * .12, y, 0, sin(now * 4 + seed) * .5, .1, 1.1); else if (k === 'cork') put('cork', 1, x, .45, y, 0, ry, now * 6, 1.15); else put(window.Models.names.includes(k) ? k : 'pin', 1, x, .45, y, now * 13 + seed, ry, 0, 1.15); continue; }
    mute = s.h ? loud(s.h.i) : 1; const id = s.h ? IDS.indexOf(s.h.id) : 4, p = PAL[id] || PAL[1], k = s.kind, big = s.q && s.q.big; const L = (k === 'knife' ? 1 : .7) * (.3 + .7 * far); 
    if (k === 'whip') { quad(TY.slash, x - ca * .5, .8, y - sa * .5, a, .85, .85, p[0], .9, p[1], .7, .45, .55, 2, seed); quad(TY.trail, x - ca * .6, .78, y - sa * .6, a, .7, .1, p[0], .7, p[1], .7); continue; }
    quad(TY.trail, x - ca * L * .85, .78, y - sa * L * .85, a, L, big ? .15 : k === 'knife' ? .13 : .16, big ? GOLD : k === 'ball' ? TOYS[floor(seed * 7) % 5] : p[0], big ? 1 : .85, p[1], .7, 0, 0, 1, seed);
    if (k === 'knife') put('knife', 0, x, .78, y, 0, ry, now * 14 + seed, big ? 1.5 : 1.2); else if (k === 'card') put('card', 0, x, .78, y, 0, now * 16 + seed, 0, 1.1); else if (k === 'ember') { dot(PT.glow, x, .78, y, .3, p[0], 1, 1); dot(PT.flame, x, .72, y, .26, p[2], 1, .8); if (rnd() < dt * 24 * much) spawn(PT.glow, x, .78, y, 0, .6, 0, .4, .07, .01, p[0], p[1], 1, 1, 0, 0); } else put('ball', 0, x, .78, y, now * 11 + seed, ry, 0, 1.1); }
  mute = 1;
}
const C2 = { steel: C('#e4eef2', 1.1), iron: C('#4a3a38') };

/* ================= things that follow people ================= */
const HUR = C('#ff5030');
function auras(room, dt) {
  const much = CAP.much[lv]; for (const h of room.heroes) { if (h.out && !h.boxed || h.dead || h.boxed) { h._sh = 0; continue; } const x = X(h.x), y = Z(h.y), id = IDS.indexOf(h.id), p = PAL[id], g = h.giant > 0 ? 1.7 : 1;
    if (h.sh > 0) { h._shf = max(0, (h._shf || 0) - dt * 4); if (h.sh < (h._sh || 0) - h.max * .02) { h._shf = 1; sparks(x, 1, y, 5, C2.steel, C3.sh, 3, .035); } quad(TY.bubble, x, .95 * g, y, 0, 1.12 * g, 1.2 * g, C3.shl, .62, C3.sh, .55, min(1, h.sh / h.max * 3), h._shf, 0, h.i, 2, .9); } else if ((h._sh || 0) > h.max * .01) { chunks(x, 1, y, 7, C3.shl, 4, .06); wave(x, y, 1.4, C3.shl, C3.sh, .3, .6); } h._sh = h.sh;
    if (h.giant > 0) { const a = min(1, h.giant); quad(TY.burst, x, .05, y, now * .35, 2.3, 2.3, p[0], .22 * a, p[1], .3, .42, 9, 0); quad(TY.wave, x, .06, y, 0, 1.9 + sin(now * 6) * .08, 1.9 + sin(now * 6) * .08, p[0], .4 * a, p[1], .4, .2, .16, .5, h.i); if (rnd() < dt * 16 * much) embers(x, .1, y, 1, p[2], p[1], 1.2, 2.4, .9); h._st = (h._st || 0) + (h.go || 0) * dt; if (h._st > 85) { h._st = 0; dustRing(x, y, .8, 6); } }
    if (h.rage > 0 && rnd() < dt * 14 * much) spawn(PT.streak, x + rr(-.5, .5), .2, y + rr(-.4, .4), 0, rr(3, 5), 0, .3, .035, .01, GOLD, p[0], .8, 1, 0, 0);
    if (h.stun > 0) stars(x, 2.25 * g, y, .45);
    if (h.dash > 0) { const a = h.da, d = .9; quad(TY.trail, x - cos(a) * d, .7, y - sin(a) * d, a, 1.3, .5, p[0], .55, p[1], .6, 0, 0, 1, h.i); if (rnd() < dt * 60 * much) smoke(x, .1, y, 1, DUST, .4, .5, .4, .45); }
    mute = loud(h.i); if (h.spin) { const s = h.spin, n = min(s.n, 16), R = s.r / U * .88, k = min(1, s.left * 3, (s.dur0 = (s.dur0 || 0) + dt) * 4), RR = R * k, big = 1.5; quad(TY.wave, x, .72, y, 0, RR * 1.12, RR * 1.12, p[0], .28 * k, p[1], .6, .3, .2, .7, 1); const arc = TAU / n; for (let i = 0; i < n; i++) { const a = s.a * 1.35 + i * arc, cx = cos(a), sx = sin(a); put('knife', 0, x + cx * RR, .8, y + sx * RR, 0, PI / 2 - (a + PI / 2), PI / 2, big); } quad(TY.spiral, x, .78, y, s.a, RR * 1.15, RR * 1.15, p[0], .16 * k, p[1], .8, 0, 0, 0, 5); if (rnd() < dt * 18 * much) { const a = rnd() * TAU; spawn(PT.star, x + cos(a) * RR, .8, y + sin(a) * RR, 0, 0, 0, .22, .16, .02, p[2], p[0], .9, 1, 0, 0); } }
    if (h.crit > 0) quad(TY.wave, x, .06, y, 0, .75, .75, GOLD, .4, p[1], .5, .3, .16, .2, 3);
    if (h.hp < h.max * .25 && h.i < room.run.humans && !calm) quad(TY.wave, x, .06, y, 0, .85, .85, HUR, .25 + .2 * sin(now * 7), HUR, .4, .2, .25, 0, 1); mute = 1; }
  for (const f of room.foes) { if (f.gone || f.born > .2 && !f.boss) continue; const x = X(f.x), y = Z(f.y), r = (f.r || 18) / U, tall = f.prop ? .8 : max(1.5, r * 3.6);
    if (f.fuse > 0) { const R = f.F.size / U; quad(TY.circle, x, .055, y, 0, R + .7, R + .7, HOT, 1, HOT, 0, 1 - f.fuse / .55, R, 0, 1); }
    if (f.s === 2 && f.F && f.F.how === 'dive') { const a = f.a; quad(TY.trail, x - cos(a) * 1.2, .5, y - sin(a) * 1.2, a, 1.7, .55, LEAD, .8, HOT, .8, 0, 0, 0, 2); if (rnd() < dt * 40 * much) smoke(x, .1, y, 1, DUST, .5, .6, .5, .6); }
    if (f.F && f.F.how === 'bump' && rnd() < dt * 9 * much) sparks(x, 1.7, y, 1, WHITE, C3.sh, 2.4, .03);
    if (f.cu || f.elite) { const c = f.elite ? GOLD : CURSE[f.cu] || WHITE, R = r * 1.9; quad(TY.wave, x, .045, y, now * .6, R, R, c, .5, INK, .3, .15, .3, 1, f.id % 9); quad(TY.glow, x, .05, y, 0, R * 1.3, R * 1.3, c, .2, c, .7); if (rnd() < dt * 7 * much) { const a = rnd() * TAU; spawn(PT.glow, x + cos(a) * R * .8, .1, y + sin(a) * R * .8, 0, rr(.8, 1.6), 0, .8, .06, .01, c, c, .9, .8, 0, 0); } if (f.cu === 'shell' && f.sh > 0) quad(TY.bubble, x, tall * .5, y, 0, r * 2.2, tall * .62, c, .5, C3.iron, .3, .6, 0, 0, f.id % 5, 2, .6); }
    if (f.burn > 0 && !f.prop && rnd() < dt * (f.boss ? 26 : 13) * much) flames(x, tall * .35, y, 1, PAL[2][0], PAL[2][1], r * 1.1, .34, 1.4, .42);
    if (f.stun > 0 && !f.prop) stars(x, tall + .35, y, r * 1.1); if (f.mark > 0 && !f.prop) { const w = tall + .55 + sin(now * 4 + f.x) * .05; dot(PT.glow, x, w, y, .3, PAL[3][0], .5, 1); dot(PT.star, x, w, y, .26, PAL[3][0], .95, 1, .785 * (1 + sin(now * 2))); }
    if (f.slow > .25 && !f.prop && rnd() < dt * 5 * much) spawn(PT.ring, x + rr(-r, r), .2, y + rr(-r, r), 0, .3, 0, .5, .05, .1, PAL[3][0], PAL[3][1], .6, .4, 0, 0); if (f.fast > 0 && rnd() < dt * 8 * much) spawn(PT.streak, x + rr(-r, r), .2, y + rr(-r, r), 0, 3, 0, .3, .03, .01, HUR, HUR, .7, 1, 0, 0);
    if (f.k === 'thief' && rnd() < dt * 9) coins(x, .8, y, 1, 1); if (f.leapt > 0 && f.fx !== undefined) { const ax = X(f.fx), ay = Z(f.fy), dx = x - ax, dy = y - ay, L = hyp(dx, dy); if (L > .5) quad(TY.trail, ax + dx / 2, 1.1, ay + dy / 2, Math.atan2(dy, dx), L / 2, .55, LEAD, min(1, f.leapt * 3) * .7, HOT, .8, 0, 0, 1, 1); if (f.leapt > .28 && rnd() < dt * 40) smoke(x, .1, y, 2, DUST, .6, 1.4, .5, .7); }
    if (f.boss) { if ((f.tired > 0 || f.daze > 0) && !(f.born > 0)) { stars(x, tall + .5, y, r * 1.05); quad(TY.wave, x, .05, y, 0, r * 1.7, r * 1.7, GOLD, .5 + .2 * sin(now * 5), C1.sand, .4, .2, .16, 0, 2); } if (f.sh > 0) quad(TY.bubble, x, tall * .45, y, 0, r * 1.9, tall * .72, GOLD, .7, C1.sand, .4, min(1, f.sh / (f.shMax || f.max) * 1.5), f.hit > 0 ? .7 : 0, 0, 3, 2, 1.6); }
    if (f.boss && f.mad && rnd() < dt * 8 * much) spawn(PT.smoke, x + rr(-r, r), tall * .6, y + rr(-r, r), rr(-.3, .3), rr(1, 1.8), 0, 1, .2, .7, C3.mad, SMOKE, .5, .1, 0, .3); }
  for (const p of room.pets) { const x = X(p.x), y = Z(p.y), c = PAL[5]; if (!p._fx) { p._fx = 1; arrive(x, y, c); } if (p.left < .12 && p._fx === 1) { p._fx = 2; smoke(x, .5, y, 7, c[1], .6, 1.6, .6); twinkle(x, .4, y, 6, c[2]); } if (p.k !== 'friend') quad(TY.wave, x, .045, y, 0, .8, .8, c[0], .42, c[1], .4, .3, .2, .3, 2); }
  if (room.picks) for (const p of room.picks) { const x = X(p.x), y = Z(p.y); if (!p._fx) { p._fx = 1; flare(x, .6, y, .7, GOLD, GOLD, .25); } quad(TY.glow, x, .05, y, 0, .75, .75, GOLD, .38 + .1 * sin(now * 4 + p.x), GOLD, .9); if (rnd() < dt * 3.5) twinkle(x, .4, y, 1, GOLD, .4, .7, .15, .6); }
  if (room.hunter) { const u = room.hunter, x = X(u.x), y = Z(u.y); quad(TY.spiral, x, .05, y, now * .6, 2.6, 2.6, C3.ghost, .5, C3.ghost2, .15, 0, 0, 0, 4); quad(TY.glow, x, .06, y, 0, 2.2, 2.2, C3.ghost, .22, C3.ghost, .9); if (rnd() < dt * 16 * much) spawn(PT.smoke, x + rr(-1, 1), .2, y + rr(-1, 1), rr(-.4, .4), rr(.2, .7), rr(-.4, .4), 1.6, .4, 1.1, C3.ghost2, INK, .5, 0, 0, .4); }
  if (room.spot && room.spot.r > 0 && (room.dark > 0 || room.enc)) { const R = room.spot.r / U; quad(TY.safe, X(room.spot.x), .045, Z(room.spot.y), 0, R + .3, R + .3, WHITE, .6, GOLD, .7, 0, R); }
}
const C3 = { sh: C('#5a86a8'), shl: C('#e6f3f6', 1.1), iron: C('#4a5660'), mad: C('#8a1408'), ghost: C('#a9d8a0', .9), ghost2: C('#1f3a2c') };
function stars(x, y, z, r) { for (let i = 0; i < 3; i++) { const a = now * 5 + i * TAU / 3; dot(PT.badge, x + cos(a) * r, y + sin(a * 2) * .04, z + sin(a) * r * .8, .17, GOLD, 1, 0, sin(now * 4 + i) * .4); } }
function arrive(x, z, c) { wave(x, z, 1.7, c[0], c[1], .45, .8); beam(x, z, .8, 4, c[0], c[1], .5, .6); smoke(x, .2, z, 9, DUST, .6, 2.4, .6); twinkle(x, .4, z, 8, c[2], .8); }

/* ================= events ================= */
const face = () => PAL[0]; let hits = 0;
const pal = (r, i) => PAL[max(0, r.heroes[i] ? IDS.indexOf(r.heroes[i].id) : i)] || face(), who = (r, i) => r.heroes[i] ? r.heroes[i].id : '';
const SHOW = { // the six showstoppers
  bruno(x, z, p) { beam(x, z, 2.4, 11, p[0], p[1], 1.1, .8); flare(x, 1.4, z, 2.4, p[2], p[1], .22, .8); crack(x, z, 5.6, p[0], 6); show(TY.burst, 1.1, { x, y: .06, z, s0: 5.4, c: p[0], c2: p[1], a: .55, d1: 9, spin: .5, add: .5 }); for (let i = 0; i < 3; i++) at(i * .16, () => { wave(x, z, 4.9, p[0], p[1], .5, .95, .4, .9); dustRing(x, z, 3.2, 20); }); chunks(x, .2, z, 34, WOOD, 9, .14); embers(x, .2, z, 26, p[2], p[1], 2.4, 5, 1.3); light(x, 2.6, z, p[0], 150, .9); },
  pilar(x, z, p, h) { flare(x, 1, z, 2, p[2], p[1], .2, .8); show(TY.burst, 2.7, { at: h, x, y: .06, z, s0: 3.6, c: p[0], c2: p[1], a: .42, d1: 9, spin: 2.6, add: .4, hold: .75 }); show(-4, 2.7, { at: h, x, z, s0: 2.1, layer: 2 }); wave(x, z, 6, p[0], p[1], .5, .9, .14, .2); for (let i = 0; i < 16; i++) at(i * .16, () => { const q = h || { x: x * U + 600, y: z * U + 430, a: 0 }; show(TY.slash, .3, { at: q, x, z, y: .9 + (i % 3) * .3, rot: rnd() * TAU, tilt: rr(-.5, .5), s0: 1.2, s1: 2.6, c: p[0], c2: p[1], a: .8, d1: .72, d2: 4.6, own: 1 }); sparks(X(q.x), 1, Z(q.y), 7, p[2], p[1], 9, .04); }); light(x, 2, z, p[0], 90, .8); },
  cinder(x, z, p) { show(TY.spiral, 1.7, { x, y: .07, z, s0: 2, s1: 7, c: p[0], c2: p[1], a: .85, spin: 1.5, add: .8, hold: .6 }); beam(x, z, 1.5, 9, p[2], p[0], 1.5, .85); for (let i = 0; i < 14; i++) at(i * .1, k => { const a = k * .9, r = .7 + k * .06, y = .3 + k * .32; flames(x + cos(a) * r, y, z + sin(a) * r, 4, p[0], p[1], .3, .85, 2, .5); }, i); embers(x, .3, z, 40, p[2], p[0], 2, 6, 1.6); light(x, 2.6, z, p[0], 60, 1.5); },
  odessa(x, z, p) { show(TY.sigil, 1.9, { x, y: .07, z, s0: 6.6, c: p[0], c2: p[1], a: .34, spin: .55, add: .55, hold: .3 }); show(-3, 1.1, { x, z, s0: mute < 1 ? .45 : .6, layer: 2 }); at(.55, () => { wave(x, z, 8.6, p[0], p[1], .7, .8, .3, .3); flare(x, 1.2, z, 4, p[2], p[0], .3); light(x, 3, z, p[0], 140, .9); twinkle(x, .4, z, 40, p[2], 7, 1.8, .24, 1.3); beam(x, z, 2, 10, p[2], p[0], .8, .7); }); },
  tango(x, z, p) { show(TY.burst, 1.5, { x, y: .06, z, s0: 7, c: p[0], c2: p[1], a: .3, d1: 10, spin: -1.3, add: .3, hold: .5 }); flare(x, 1.2, z, 2.6, WHITE, p[0], .25); for (let i = 0; i < 6; i++) at(i * .16, k => { paper(x, 1.2, z, 22, 7, 10, TOYS, 2.4, .1); wave(x, z, 2.4 + k * .7, TOYS[k], p[1], .45, .75, .22, .2); flare(x, 1.8, z, 1.5, TOYS[k], TOYS[k], .2); }, i); light(x, 2.4, z, p[0], 80, .9); },
  mara(x, z, p) { for (let i = 0; i < 4; i++) wave(x, z, 6.2, i % 2 ? p[2] : p[0], p[1], .7, .85 - i * .12, .16, .25, i * .1); for (let i = 0; i < 3; i++) show(TY.claws, .75, { x: x + (i - 1) * 2.7, y: .5, z: z - .8 + abs(i - 1) * .7, rot: 1.15 + (i - 1) * .35, s0: 1.7, s1: 2.3, asp: .8, c: p[2], c2: p[1], a: 1, wait: .1 + i * .1, add: .6, layer: 1 }); scorch(x, z, 3.2, p[0], 4, .6); dustRing(x, z, 4.6, 28); flare(x, 1.2, z, 3, p[2], p[1], .25); light(x, 2.4, z, p[0], 110, .8); },
};
const BOOM = { // a skill lands
  bruno(x, z, R, p) { crack(x, z, R * 1.15, p[0], 3); flare(x, .4, z, R * .8, p[2], p[1], .15); wave(x, z, R * 1.05, p[0], p[1], .36, .9, .45, .9); dustRing(x, z, R, 16); chunks(x, .2, z, 12, WOOD, 6, .1); light(x, 1.4, z, p[0], 40, .28); },
  pilar(x, z, R, p) { wave(x, z, R, p[0], p[1]); sparks(x, .5, z, 14, p[2], p[1], 8); },
  cinder(x, z, R, p) { const big = R > 3.4; scorch(x, z, R * .9, p[0], 5, .8); flare(x, .7, z, R * .9, p[2], p[0], .2); wave(x, z, R * 1.05, p[0], p[1], .42, .95, .5, 1); flames(x, .15, z, big ? 26 : 9, p[0], p[1], R * .75, big ? 1.1 : .7, 2.6, .55); embers(x, .3, z, big ? 32 : 10, p[2], p[0], R * .7, 4, 1.2); smoke(x, .8, z, big ? 10 : 3, SMOKE, 1, 2.2, .4, 1.1, 1.8); light(x, 1.6, z, p[0], big ? 120 : 45, .45); },
  odessa(x, z, R, p) { if (R > 6) return; flare(x, .4, z, R * .75, p[2], p[0], .16); wave(x, z, R, p[0], p[1], .3, .8, .35, .3); twinkle(x, .2, z, 7, p[2], R * .6, 2, .18); for (let i = N(4); i--;) spawn(PT.bill, x, .4, z, rr(-3, 3), rr(2, 4), rr(-3, 3), .7, .1, .1, C1.wax, C1.wax, 1, 0, 9, 1); },
  tango(x, z, R, p) { flare(x, .4, z, R * .7, p[2], p[0], .16); wave(x, z, R, p[0], p[1], .36, .85, .4, .3); paper(x, .4, z, 14, 5, 5, TOYS, 1.4); for (let i = N(9); i--;) { const a = rnd() * TAU; spawn(PT.glow, x, .3, z, cos(a) * 6, rr(1, 3), sin(a) * 6, .5, .13, .05, p[0], p[0], .9, .2, 12, 1); } show(TY.glow, 1.4, { x, y: .05, z, s0: R, s1: R, c: p[0], a: .3, add: .3 }); },
  mara(x, z, R, p) { wave(x, z, R, p[0], p[1], .4); sparks(x, .5, z, 14, p[2], p[1]); },
};
const EV = {
  dmg(r, x, y, n, i, big) { number(r, x, y, n, i, big); if (i < 0 || hits++ > 9 || n < 1) return; const p = pal(r, i), wx = X(x), wz = Z(y + 40); if (big) { flare(wx, 1, wz, .95, GOLD, p[0], .2); sparks(wx, .95, wz, 9, GOLD, p[0], 7, .05); } else { flare(wx, .95, wz, .42, p[2], p[0], .11, .8); sparks(wx, .95, wz, 3, p[2], p[1], 4.5, .035); } },
  ouch(r, x, y, n, i, why) { number(r, x, y, n, -9, 0); const me = i < r.run.humans, wx = X(x), wz = Z(y); if (why === 'the dark') { smoke(wx, .8, wz, 3, INK, .5, .6, .7); return; } flare(wx, 1, wz, me ? 1 : .55, HUR, HOT, .15); sparks(wx, 1, wz, me ? 10 : 4, LEAD, HUR, 5); if (me) wave(wx, wz, 1.3, HUR, HOT, .28, .75, .3, .2); },
  hit(r, x, y, i) { const h = r.heroes[i], p = pal(r, i); if (!h) return; const near = hyp(h.x - x, h.y - y) < 190, a = Math.atan2(y - h.y, x - h.x); if (h.id === 'bruno' && near) { const g = h.giant > 0 ? 1.7 : 1; show(TY.slash, .24, { x: X(h.x), y: .85 * g, z: Z(h.y), rot: a, tilt: (h._sw = -(h._sw || 1)) * .28, s0: 1.7 * g, s1: 2.15 * g, c: p[0], c2: p[1], a: .95, d1: .5, d2: 2.7, own: 1, add: .55 }); chunks(X(x), .7, Z(y), 2, DUST, 3, .05); if (g > 1) { wave(X(x), Z(y), 2.6, p[0], p[1], .3, .7); dustRing(X(x), Z(y), 1.4, 6); } } else if (!near || h.id === 'mara') show(TY.claws, .24, { x: X(x), y: .9, z: Z(y), rot: a + .7, s0: .55, s1: .7, c: p[2], c2: p[1], a: .95, add: .6, layer: 1 }); },
  cast(r, x, y, i, n, kind) { const p = pal(r, i), wx = X(x), wz = Z(y); if (kind === 'mend') { wave(wx, wz, 2.4, HEALC, p[1], .5, .7, .25, .2); show(TY.sigil, .8, { x: wx, y: .06, z: wz, s0: 1.7, c: p[0], c2: p[1], a: .34, spin: 1.2, add: .5 }); } else if (kind === 'spin') { flare(wx, .9, wz, 1.3, p[2], p[0], .18); wave(wx, wz, 2.4, p[0], p[1], .35, .7, .2, .3); } else if (kind === 'knives') { const a = r.heroes[i].a; show(TY.slash, .2, { x: wx, y: .8, z: wz, rot: a, s0: 1, s1: 1.5, c: p[0], c2: p[1], a: .7, d1: .6, d2: min(6.2, (r.heroes[i].sk[n].spread || 1) + .5), own: 1 }); } else if (kind === 'rain') { show(TY.sigil, 1.4, { x: wx, y: .06, z: wz, s0: 2, c: p[0], c2: p[1], a: .3, spin: 1.5, add: .5 }); twinkle(wx, 1.6, wz, 10, p[2], .6, 3); } else if (kind === 'ward') { wave(wx, wz, 3.4, p[0], p[1], .5, .8, .15, .2); } else if (kind === 'bounce') flare(wx, 1.2, wz, .7, p[2], p[0], .15); else if (kind === 'ring') { flare(wx, 1.1, wz, .6, p[2], p[0], .15); } },
  cone(r, x, y, a, R, sp, i, kind) { const p = pal(r, i), wx = X(x), wz = Z(y), L = R / U, pull = kind === 'pull', ult = R >= 370 && sp >= 1.4; show(TY.cone, pull ? .38 : .55, { x: wx, y: .5, z: wz, rot: a, s0: L * 1.05, s1: L * 1.05, c: p[0], c2: p[1], a: ult ? .8 : .7, d1: min(6.2832, sp + .24), d2: pull ? 1 : 0, own: 1, add: pull ? .12 : .1, layer: 1 }); if (pull) { sparks(wx + cos(a) * L * .6, .6, wz + sin(a) * L * .6, 8, p[2], p[1], 5, .04, a + PI, 1.6); return; }
    for (let j = N(ult ? 26 : 15); j--;) { const b = a + (rnd() - .5) * sp, v = rr(5, 11) * L / 5; spawn(PT.flame, wx + cos(b) * .6, .7, wz + sin(b) * .6, cos(b) * v, rr(0, 1.2), sin(b) * v, rr(.3, .55), .28, .7, p[0], p[1], .7, .3, -1, 2.2); } for (let j = N(12); j--;) { const b = a + (rnd() - .5) * sp, v = rr(6, 12); spawn(PT.glow, wx, .8, wz, cos(b) * v, rr(.5, 3), sin(b) * v, rr(.5, .9), .07, .02, p[2], p[0], 1, 1, 1, 2); } light(wx + cos(a) * L * .45, 1.3, wz + sin(a) * L * .45, p[0], ult ? 50 : 34, .4); },
  boom(r, x, y, R, i) { const wx = X(x), wz = Z(y), rad = R / U; if (r.S.kind === 'side') { flare(wx, .6, wz, 1.4, LEAD, HOT, .2); wave(wx, wz, rad, LEAD, HOT); smoke(wx, .5, wz, 9, SMOKE, .8, 2.4, .7); flames(wx, .3, wz, 6, LEAD, HOT, .5, .8); return; } (BOOM[who(r, i)] || BOOM.pilar)(wx, wz, rad, pal(r, i)); },
  rush(r, x, y, x2, y2, i) { const p = pal(r, i), a = Math.atan2(y2 - y, x2 - x), L = hyp(x2 - x, y2 - y) / U, mx = X((x + x2) / 2), mz = Z((y + y2) / 2), bull = who(r, i) === 'bruno'; show(TY.trail, .38, { x: mx, y: .55, z: mz, rot: a, s0: L / 2 + .4, asp: (bull ? 1.05 : .5) / (L / 2 + .4), c: p[0], c2: p[1], a: .85, add: .6, d2: 1, layer: 1 }); const n = N(bull ? 14 : 7); for (let k = 0; k < n; k++) { const q = k / n, px = lerp(X(x), X(x2), q), pz = lerp(Z(y), Z(y2), q); smoke(px, .1, pz, 1, DUST, bull ? .75 : .45, 1, .5, .4 + q * .5); } if (bull) { const ex = X(x2), ez = Z(y2); show(TY.slash, .28, { x: ex - cos(a) * .6, y: .9, z: ez - sin(a) * .6, rot: a, s0: 1.4, s1: 1.9, c: p[0], c2: p[1], a: .9, d1: .55, d2: 2.4, own: 1 }); flare(ex, .9, ez, 1.1, p[2], p[1], .16); chunks(ex, .2, ez, 8, WOOD, 5); } else for (let k = N(9); k--;) { const q = rnd(); spawn(PT.paper, lerp(X(x), X(x2), q), rr(.4, 1.2), lerp(Z(y), Z(y2), q), rr(-1, 1), rr(.5, 2), rr(-1, 1), 1, .1, .06, one([WHITE, C1.teal, p[0]]), p[0], .9, 0, 2.4, 2); } },
  hop(r, x, y, x2, y2, i) { const p = pal(r, i), t = who(r, i) === 'tango' ? one(TOYS) : p[0], L = hyp(x2 - x, y2 - y) / U; show(TY.trail, .24, { x: X((x + x2) / 2), y: 1, z: Z((y + y2) / 2), rot: Math.atan2(y2 - y, x2 - x), s0: L / 2 + .15, asp: .2 / (L / 2 + .15), c: t, c2: p[1], a: .95, add: .7, d2: 1, layer: 1 }); flare(X(x2), 1, Z(y2), .6, t, t, .14, .8); wave(X(x2), Z(y2), .9, t, p[1], .25, .7, .3, .2); sparks(X(x2), 1, Z(y2), 5, t, p[1], 5); },
  dash(r, x, y, i) { const h = r.heroes[i], p = pal(r, i); dustRing(X(x), Z(y), .55, 7, DUST, .5); if (h) show(TY.trail, .28, { x: X(x) + cos(h.da) * 1.3, y: .35, z: Z(y) + sin(h.da) * 1.3, rot: h.da, s0: 1.6, asp: .22, c: p[0], c2: p[1], a: .5, d2: 1, layer: 1 }); },
  perfect(r, x, y, i) { const wx = X(x), wz = Z(y), h = r.heroes[i], p = pal(r, i); flare(wx, 1.1, wz, 2, WHITE, p[0], .24); wave(wx, wz, 2.3, WHITE, p[0], .42, .95, .14, 0); wave(wx, wz, 1.5, p[0], p[1], .34, .7, .12, 0, .08); show(TY.burst, .4, { x: wx, y: .06, z: wz, s0: 2.1, c: WHITE, c2: p[1], a: .35, d1: 12, add: .6 }); twinkle(wx, .8, wz, 12, p[2], .9, 1.5, .24, .6); light(wx, 1.6, wz, WHITE, 50, .25); if (h && i < r.run.humans) word(x, y, 'Perfect', 0); },
  ult(r, x, y, i) { const h = r.heroes[i], f = SHOW[who(r, i)]; if (f) f(X(x), Z(y), pal(r, i), h); },
  heal(r, x, y) { const wx = X(x), wz = Z(y); wave(wx, wz, 1.2, HEALC, HEAL2, .5, .8, .22, 0); beam(wx, wz, .7, 2.6, HEALC, HEAL2, .6, .42); for (let i = N(7); i--;) spawn(PT.plus, wx + rr(-.6, .6), rr(.2, 1), wz + rr(-.5, .5), 0, rr(1, 2), 0, rr(.6, 1), .12, .05, HEALC, HEAL2, .95, .3, 0, .6); },
  up(r, x, y, i) { const p = pal(r, i), wx = X(x), wz = Z(y); beam(wx, wz, 1.2, 8, p[2], p[0], 1, .85); wave(wx, wz, 2.2, p[0], p[1], .55); twinkle(wx, .3, wz, 16, p[2], .9, 2.8, .2, 1); light(wx, 2, wz, p[0], 60, .7); }, return(r, x, y) { beam(X(x), Z(y), 1.2, 8, GOLD, HEAL2, 1, .85); wave(X(x), Z(y), 2.4, GOLD, HEAL2, .55); paper(X(x), 1, Z(y), 14, 3, 6); light(X(x), 2, Z(y), GOLD, 60, .7); },
  fall(r, x, y, i) { const wx = X(x), wz = Z(y), p = pal(r, i); wave(wx, wz, 2, HUR, INK, .6, .8, .3, .5); smoke(wx, .4, wz, 9, SMOKE, .7, 1.6, .65, 1); twinkle(wx, .5, wz, 9, p[0], .5, 1, .16, 1.2); beam(wx, wz, .7, 6, p[0], p[1], 1.2, .5, .15); },
  born(r, x, y) { const wx = X(x), wz = Z(y); smoke(wx, .15, wz, 5, SMOKE, .55, 1.5, .6, .7); wave(wx, wz, .9, C3.mad, INK, .4, .5, .4, .8); },
  puff(r, x, y) { smoke(X(x), .4, Z(y), 7, DUST, .55, 1.8, .6, .6); }, toss(r, x, y) { smoke(X(x), .8, Z(y), 1, DUST, .3, .8, .4, .35); }, drum(r, x, y) { for (let i = 0; i < 2; i++) wave(X(x), Z(y), 4.6, C3.drum, C3.mad, .6, .45, .1, 0, i * .14); },
  kill(r, x, y, k, cu) { const wx = X(x), wz = Z(y), F = window.Fair && window.Fair.FOES[k], big = F && F.r > 22, c = cu ? CURSE[cu] || WHITE : PAPER[floor(rnd() * 4)]; flare(wx, .9, wz, big ? 1.3 : .9, WHITE, c, .16); smoke(wx, .6, wz, big ? 8 : 5, SMOKE, big ? .8 : .55, 1.7, .6, .75); chunks(wx, .8, wz, big ? 10 : 6, k === 'wax' ? C1.wax : k === 'glass' ? C3.shl : WOOD, 4.5, .085); paper(wx, .9, wz, big ? 12 : 7, 3.4, 5, PAPER, 1.3); coins(wx, .8, wz, k === 'thief' ? 16 : r.S.rule === 'rich' ? 4 : 1.4); if (cu) { wave(wx, wz, 1.7, c, INK, .45, .8); twinkle(wx, .6, wz, 6, c); } },
  smash(r, x, y, k) { const wx = X(x), wz = Z(y); if (k === 'balloon' || k === 'mark') { flare(wx, 1.2, wz, .8, WHITE, one(TOYS), .14); paper(wx, 1.2, wz, 12, 4.5, 4, TOYS, 1.2); wave(wx, wz, .9, WHITE, one(TOYS), .22, .5, .15, 0); return; } flare(wx, .9, wz, 1.6, WHITE, GOLD, .18); chunks(wx, .8, wz, 22, WOOD, 6.5, .14); dustRing(wx, wz, 1.5, 12); smoke(wx, .5, wz, 7, DUST, .9, 2, .6); if (k === 'machine') { coins(wx, 1.2, wz, 22, 4); light(wx, 1.6, wz, GOLD, 50, .4); } if (k === 'cage' || k === 'box') { twinkle(wx, .5, wz, 14, GOLD, 1, 2.2, .2); beam(wx, wz, 1, 6, GOLD, PAL[0][1], .7, .6); } },
  pickup(r, x, y, i) { const wx = X(x), wz = Z(y); flare(wx, .7, wz, .8, GOLD, GOLD, .16); twinkle(wx, .5, wz, 7, GOLD, .4, 3, .16, .5); wave(wx, wz, .9, GOLD, GOLD, .28, .6, .16, 0); }, gate(r, x, y) { wave(X(x), Z(y), 1.8, GOLD, GOLD, .4, .8, .16, 0); twinkle(X(x), .8, Z(y), 10, GOLD, 1, 2.4); },
  bonus(r) { const h = r.heroes[0]; twinkle(X(h.x), 1, Z(h.y), 14, GOLD, .9, 2.6, .2, .9); coins(X(h.x), 1.4, Z(h.y), 8, 2); }, finish(r, i) { const h = r.heroes[i]; if (h) paper(X(h.x), 1.4, Z(h.y), 30, 5, 8); },
  open(r) { for (const s of [-1, 1]) for (let j = 0; j < 4; j++) at(j * .22, () => { const x = s * 9.5, z = 3.5 - j * 2.6; for (let i = N(calm ? 9 : 24); i--;) spawn(PT.paper, x, .4, z, -s * rr(2, 9), rr(6, 11), rr(-2.5, 2.5), rr(2, 3.4), .1, .1, one(PAPER), one(PAPER), 1, 0, 6, 1.2); flare(x, .6, z, 1, WHITE, GOLD, .18); }); const e = r.exit; if (e) { beam(X(e.x), Z(e.y), 1.6, 9, GOLD, PAL[0][1], 1.6, .8); wave(X(e.x), Z(e.y), 2.6, GOLD, PAL[0][1], .8, .8, .16, 0); } },
  mad(r, x, y) { const wx = X(x), wz = Z(y); dustRing(wx, wz, 3.4, 26, C3.smad, .75); show(TY.burst, .9, { x: wx, y: .05, z: wz, s0: 4.6, c: C3.mad, c2: INK, a: .7, d1: 7, spin: .8, add: .1 }); flare(wx, 1.6, wz, 3, HUR, C3.mad, .3); smoke(wx, .8, wz, 20, C3.smad, 1.1, 5, .7, 1.2, 2); embers(wx, .4, wz, 30, HUR, C3.mad, 1.6, 6, 1.4); crack(wx, wz, 3.6, HUR, 5); light(wx, 2.6, wz, HUR, 130, .9); },
  bossdown(r, x, y) { const wx = X(x), wz = Z(y); flare(wx, 1.6, wz, 4.5, WHITE, GOLD, .4); for (let i = 0; i < 7; i++) at(i * .2, k => { const a = k * 2.4, d = k ? 1.3 : 0, px = wx + cos(a) * d, pz = wz + sin(a) * d, h = 1 + (k % 3) * .7; flare(px, h, pz, 2, WHITE, GOLD, .2); flames(px, h - .5, pz, 6, GOLD, C1.sand, .6, .9, 2, .5); smoke(px, h, pz, 5, SMOKE, 1, 2.4, .6, 1.2); chunks(px, h, pz, 9, k % 2 ? WOOD : C2.iron, 7, .15); if (k % 2) light(px, 2, pz, GOLD, 90, .3); }, i); at(1.45, () => { flare(wx, 1.6, wz, 6, WHITE, GOLD, .45); beam(wx, wz, 3, 13, WHITE, GOLD, 1.5, 1); wave(wx, wz, 9.5, WHITE, GOLD, .95, .85, .13, .25); wave(wx, wz, 6, GOLD, PAL[0][1], 1, .7, .2, .3, .15); show(TY.burst, 2, { x: wx, y: .05, z: wz, s0: 9, c: GOLD, c2: PAL[0][1], a: .5, d1: 12, spin: .3, add: .5, hold: .4 }); paper(wx, 2, wz, 130, 11, 13, PAPER, 3.4, .11); coins(wx, 1.6, wz, 50, 6.5); scorch(wx, wz, 3.2, GOLD, 8); light(wx, 3.4, wz, GOLD, 190, 1.3); }); },
  fake(r) { const b = r.boss; if (!b) return; smoke(X(b.x), .8, Z(b.y), 16, SMOKE, 1.1, 3, .7, 1.5); wave(X(b.x), Z(b.y), 4, WHITE, INK, .8, .6); }, encore(r) { const b = r.boss; if (!b) return; const x = X(b.x), z = Z(b.y); beam(x, z, 2.6, 13, WHITE, GOLD, 1.6, .95); wave(x, z, 8.5, GOLD, INK, .9, .9, .14, .4); wave(x, z, 6, WHITE, GOLD, .9, .7, .1, .2, .18); dustRing(x, z, 4, 24, C3.smad, .7); show(TY.burst, 1.7, { x, y: .05, z, s0: 7.5, c: GOLD, c2: INK, a: .4, d1: 10, spin: .5, add: .2, hold: .5 }); embers(x, .3, z, 46, GOLD, HUR, 3, 7, 1.7); paper(x, 1.8, z, 50, 9, 11, [INK, C3.drum, GOLD], 2.6, .11); light(x, 3, z, HUR, 160, 1.2); },
  hunter(r) { const u = r.hunter; if (!u) return; const x = X(u.x), z = Z(u.y); beam(x, z, 2, 9, C3.ghost, C3.ghost2, 1.8, .8); show(TY.spiral, 2, { x, y: .06, z, s0: 5.5, s1: 3, c: C3.ghost, c2: C3.ghost2, a: .85, spin: 1.2, add: .4, hold: .5 }); wave(x, z, 6, C3.ghost, C3.ghost2, 1.1, .8, .2, .8); smoke(x, .3, z, 24, C3.ghost2, 1.4, 4.5, .7, 1.8, 1); light(x, 2.4, z, C3.ghost, 90, 1.4); },
  tired(r, x, y) { const wx = X(x), wz = Z(y); flare(wx, 1.8, wz, 1.6, WHITE, GOLD, .22); wave(wx, wz, 3, GOLD, C1.sand, .5, .8, .16, .2); smoke(wx, 1.4, wz, 7, DUST, .7, 1.8, .5); },
  rang(r, x, y) { const wx = X(x), wz = Z(y); flare(wx, 2, wz, 3.4, WHITE, GOLD, .3); for (let i = 0; i < 3; i++) wave(wx, wz, 7, GOLD, C1.sand, .7, .8, .1, 0, i * .13); chunks(wx, 1.6, wz, 18, GOLD, 7, .1); coins(wx, 1.6, wz, 16, 4); twinkle(wx, 1, wz, 16, GOLD, 1.8, 2.6, .22); light(wx, 2.4, wz, GOLD, 110, .6); },
  feed(r, x, y, x2, y2) { const L = hyp(x2 - x, y2 - y) / U, wx = X(x2), wz = Z(y2); show(TY.trail, .5, { x: X((x + x2) / 2), y: .9, z: Z((y + y2) / 2), rot: Math.atan2(y2 - y, x2 - x), s0: L / 2 + .3, asp: .45 / (L / 2 + .3), c: C1.wax, c2: CURSE.leech, a: 1, add: .4, d2: 1, layer: 1 }); wave(wx, wz, 2.6, CURSE.leech, C3.mad, .5, .8, .3, .4); for (let i = N(9); i--;) spawn(PT.plus, wx + rr(-1, 1), rr(.4, 1.8), wz + rr(-.6, .6), 0, rr(1, 2), 0, .9, .14, .06, CURSE.leech, CURSE.leech, 1, .2, 0, .5); },
  guests(r, x, y) { wave(X(x), Z(y), 8.6, C1.wax, C1.sand, .8, .7, .1, .3); }, group(r, k, x, y) { if (x > 0) smoke(X(x), .2, Z(y), 3, SMOKE, .5, 1.2, .4); },
  guest(r, id, x, y) { const wx = X(x), wz = Z(y); beam(wx, wz, 2, 11, WHITE, GOLD, 1.2, .8); wave(wx, wz, 5, WHITE, GOLD, .7, .8, .12, .2); smoke(wx, .6, wz, 14, SMOKE, 1, 3.4, .6, 1.2); twinkle(wx, .8, wz, 14, GOLD, 1.6, 2.4, .2); },
  thief(r) { }, boxed(r, x, y) { smoke(X(x), .5, Z(y), 14, SMOKE, .9, 2.4, .7); chunks(X(x), .5, Z(y), 8, WOOD, 4); wave(X(x), Z(y), 2, HUR, INK, .5); }, flip(r) { for (const h of r.heroes) if (!h.dead) wave(X(h.x), Z(h.y), 2, C3.shl, C3.sh, .5, .8, .16, 0); }, swap(r) { },
  reveal(r, x, y, ok) { if (ok) { paper(X(x), 1, Z(y), 40, 5, 8); coins(X(x), 1, Z(y), 18, 3); beam(X(x), Z(y), 1.4, 7, GOLD, PAL[0][1], 1, .8); } else smoke(X(x), .6, Z(y), 10, SMOKE, .7, 1.6, .7); }, roll(r, s) { for (let i = 0; i < 6; i++) { const q = i / 5 * 2 - 1; s < 2 ? smoke(s ? 12 : -12, .2, q * 6, 2, DUST, .9, 2, .6, 1) : smoke(q * 11, .2, -7.4, 2, DUST, .9, 2, .6, 1); } },
  bang(r, x, y) { const wx = X(x) + 1.4, wz = Z(y); flare(wx, 1.2, wz, 2.2, WHITE, GOLD, .22); smoke(wx, 1, wz, 14, DUST, .9, 3.4, .7, 1.1); sparks(wx, 1, wz, 22, WHITE, GOLD, 11, .05, 0, 1.2); light(wx, 1.6, wz, GOLD, 80, .3); }, land(r, x, y, n) { if (r.S.obj !== 'cannon') return; dustRing(X(x), Z(y), 1.4, 16); wave(X(x), Z(y), 1.8, n > 1 ? GOLD : DUST, DUST, .4); if (n > 0) paper(X(x), .6, Z(y), n * 14, 5, 7); },
};
C3.drum = C('#c8402a'); C3.smad = C('#4a1a14');
const WHO = { dmg: 4, hit: 3, cast: 3, cone: 6, boom: 4, rush: 5, hop: 5, dash: 3, perfect: 3, ult: 3, up: 3 }; // where each event keeps its hero
function events(list, room) { cur = room; hits = 0; crowd = 0; for (const e of list) if (e[0] === 'dmg') crowd++; for (const e of list) { const f = EV[e[0]]; if (!f) continue; const w = WHO[e[0]], i = w ? e[w] : -1; friend = i >= 0; mute = friend ? loud(i) : 1; f(room, e[1], e[2], e[3], e[4], e[5], e[6], e[7]); mute = 1; friend = false; } }

/* ================= aiming and clicks ================= */
let aim = null; 
const ULTR = { bruno: 240, pilar: 700, cinder: 380, odessa: 420, tango: 520, mara: 300 };
function drawAim(room) {
  const o = aim; if (!o || !o.h) return; const h = o.h, p = PAL[max(0, IDS.indexOf(h.id))], c = p[0], d = p[1], x = X(h.x), y = Z(h.y); let s = o.skill ?? o.slot; if (typeof s === 'number') s = h.sk[s]; const ax = o.ax ?? h.x, ay = o.ay ?? h.y, a = hyp(ax - h.x, ay - h.y) < 2 ? h.a || 0 : Math.atan2(ay - h.y, ax - h.x), H_ = .065;
  const range = R => quad(TY.range, x, H_, y, 0, R + .2, R + .2, c, .6, d, .2, 0, R), area = (px, pz, R, al = .8) => quad(TY.area, px, H_, pz, 0, R + .2, R + .2, c, al, d, .15, 0, R), arrow = (L, w, b = a) => quad(TY.arrow, x + cos(b) * L / 2, H_, y + sin(b) * L / 2, b, L / 2 + .1, w + .5, c, .85, d, .15, 0, L, w), fan = (sp, R) => quad(TY.fan, x, H_, y, a, R + .1, R + .1, c, .85, d, .15, 0, min(6.2832, sp), R);
  let test = null; const mark = () => { if (!test) return; for (const f of room.foes) if (!f.gone && !(f.born > .2) && f.prop !== 'booth' && test(f)) { const r = (f.r || 18) / U + .16; quad(TY.wave, X(f.x), .07, Z(f.y), 0, r * 1.1, r * 1.1, WHITE, .9, c, .3, .2, .16, 0); } };
  if (s === 'dash') { const L = 156 / U; arrow(L, .22); return; } if (s === 'ult') { const R = ULTR[h.id] || 300; range(R / U); area(x, y, R / U, .45); test = f => hyp(f.x - h.x, f.y - h.y) < R + f.r; mark(); return; } if (!s) return;
  if (s.kind === 'blast' || s.kind === 'ring') { const reach = s.follow ? 0 : s.reach || 0, far = min(hyp(ax - h.x, ay - h.y), reach), tx = h.x + cos(a) * far, ty = h.y + sin(a) * far; if (reach) range(reach / U); area(X(tx), Z(ty), s.r / U, 1); test = f => hyp(f.x - tx, f.y - ty) < s.r + f.r; }
  else if (s.kind === 'cone' || s.kind === 'pull') { const sp = s.spread + .24; fan(sp, s.r / U); test = f => hyp(f.x - h.x, f.y - h.y) < s.r + f.r && abs(Math.atan2(sin(Math.atan2(f.y - h.y, f.x - h.x) - a), cos(Math.atan2(f.y - h.y, f.x - h.x) - a))) < sp / 2; }
  else if (s.kind === 'rush') { const bx = clamp(h.x + cos(a) * s.reach, 40, 1160), by = clamp(h.y + sin(a) * s.reach, 105, 760), L = hyp(bx - h.x, by - h.y) / U; quad(TY.arrow, (x + X(bx)) / 2, H_, (y + Z(by)) / 2, Math.atan2(by - h.y, bx - h.x), L / 2 + .1, s.r / U + .5, c, .85, d, .15, 0, L, s.r / U); area(X(bx), Z(by), .45); test = f => { const u = clamp(((f.x - h.x) * (bx - h.x) + (f.y - h.y) * (by - h.y)) / (L * L * U * U + 1), 0, 1); return hyp(f.x - lerp(h.x, bx, u), f.y - lerp(h.y, by, u)) < s.r + f.r; }; }
  else if (s.kind === 'knives') { const L = 640 * .62 / U; fan(min(6.2832, s.spread + .06), L); if (s.spread < 3) { const n = min(9, s.n); for (let i = 0; i < n; i++) { const b = a + (n > 1 ? (i / (n - 1) - .5) * s.spread : 0); quad(TY.trail, x + cos(b) * L / 2, H_ + .01, y + sin(b) * L / 2, b, L / 2, .06, c, .7, d, .3, 0, 0, 1); } } }
  else if (s.kind === 'spin') { area(x, y, s.r * 1.25 / U, .7); test = f => hyp(f.x - h.x, f.y - h.y) < s.r * 1.25 + f.r; } else if (s.kind === 'ward') { area(x, y, s.r / U, .7); test = f => hyp(f.x - h.x, f.y - h.y) < s.r + f.r; allies(room, c); }
  else if (s.kind === 'mend') allies(room, HEALC); else if (s.kind === 'pet') { for (let k = 0; k < min(4, s.n); k++) area(X(h.x + 40 - 80 * k), y, .5, .8); }
  else if (s.kind === 'rain') test = f => !f.prop;
  else if (s.kind === 'bounce') { range(520 / U); let px = h.x, py = h.y, R = 520; stamp++; for (let k = 0; k < min(s.n, 8); k++) { let b = null, m = R; for (const f of room.foes) { if (f.gone || f._st === stamp || f.prop === 'booth' || f.born > .2) continue; const q = hyp(f.x - px, f.y - py); if (q < m) { m = q; b = f; } } if (!b) break; b._st = stamp; const L = m / U; quad(TY.trail, X((px + b.x) / 2), .5, Z((py + b.y) / 2), Math.atan2(b.y - py, b.x - px), L / 2, .1, c, .75 - k * .07, d, .4, 0, 0, 1); const r = b.r / U + .16; quad(TY.wave, X(b.x), .07, Z(b.y), 0, r * 1.1, r * 1.1, WHITE, .9 - k * .08, c, .3, .2, .16, 0); px = b.x; py = b.y; R = 330; } }
  mark();
}
let stamp = 0; const allies = (room, c) => { for (const q of room.heroes) if (!q.dead && !q.out && !q.boxed) quad(TY.area, X(q.x), .066, Z(q.y), 0, .85, .85, c, .85, c, .2, 0, .65); };
const GO = C('#9df0a8', 1.2), GO2 = C('#2f9a56'), HITC = C('#ff6a5a', 1.2), HIT2 = C('#a01424'); let last = null;
function marker(x, y, kind) { if (last && last.on && last.ty === TY.click && last.age < .12) last.on = 0; const att = kind === 'attack'; last = show(TY.click, .5, { x: X(x), y: .08, z: Z(y), s0: att ? .8 : .72, c: att ? HITC : GO, c2: att ? HIT2 : GO2, a: 1, d2: att ? 1 : 0, own: 1, add: .35 }); }

/* ================= damage numbers ================= */
const nums = Array.from({ length: 20 }, () => ({ on: 0 })); let crowd = 0, mean = 40;
function slot() { const lim = CAP.nums[lv]; let o = null, m = -1; for (let i = 0; i < lim; i++) { const n = nums[i]; if (!n.on) return n; const v = n.age / n.T - (n.kind === 3 || n.big ? 1 : 0); if (v > m) { m = v; o = n; } } return o; }
// kind 0 yours, 1 a teammate's, 2 burn, 3 you got hurt, 4 a word
function number(r, x, y, n, i, big) {
  if (!(n > 0)) return; const hum = r.run.humans, kind = i === -9 ? 3 : i < 0 ? 2 : i < hum ? 0 : 1; if (kind === 3) { if (!r.heroes.some(h => h.i < hum && hyp(h.x - x, h.y - y) < 3)) return; } else { if (kind === 0) mean += (min(n, mean * 4) - mean) * .04; if (kind === 1 && !big && n < mean * 1.5) return; if (kind === 2 && lv === 0) return; }
  const near = kind === 3 ? 60 : 36 + min(110, crowd * 11); for (const q of nums) if (q.on && q.kind === kind && q.age < (big && q.big ? .6 : .32) && abs(q.x - x) < near && abs(q.y - y) < near) { q.v += n; q.big = q.big || big; q.pop = 1; q.txt = '' + Math.round(q.v); q.age = min(q.age, .1); return; }
  const o = slot(); if (!o) return; o.on = 1; o.x = x; o.y = y; o.v = n; o.txt = '' + n; o.kind = kind; o.big = big ? 1 : 0; o.age = 0; o.T = kind === 3 ? .95 : big ? .9 : .7; o.pop = 1; o.dx = rr(-1, 1);
}
function word(x, y, s) { const o = slot(); if (!o) return; o.on = 1; o.x = x; o.y = y; o.v = 0; o.txt = s; o.kind = 4; o.big = 0; o.age = 0; o.T = .85; o.pop = 1; o.dx = 0; }
const INKS = ['#fff3d2', '#c9bfa8', '#ffc04a', '#ff5a44', '#ffffff'];
function draw2d(g, project, dt) {
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (const o of nums) { if (!o.on) continue; o.age += dt; if (o.age >= o.T) { o.on = 0; continue; } o.pop = max(0, o.pop - dt * 7); const k = o.age / o.T, p = project(o.x, o.kind === 3 || o.kind === 4 ? o.y : o.y + 30, o.kind === 4 ? 2.7 : 1.9); if (!p || p[2] === false) continue;
    let s = o.kind === 3 ? 25 : o.kind === 4 ? 22 : o.kind ? 16 : clamp(17 + Math.log2(1 + o.v / mean) * 5, 18, 34); if (o.big) s = min(38, s * 1.22 + 2); const e = 1 - (1 - k) ** 3, px = p[0] + (o.kind === 2 ? 34 : 0) + (calm ? 0 : o.dx * e * (o.big ? 12 : 20)), py = max(64, p[1] - 8 - e * (o.kind === 3 ? 26 : 36)) + (o.kind === 2 ? 12 : 0), a = k < .62 ? 1 : 1 - (k - .62) / .38, z = 1 + o.pop * o.pop * (o.big ? .6 : .32);
    g.save(); g.globalAlpha = a * (o.kind === 1 ? .75 : 1); g.translate(px, py); g.scale(z, z); if (o.big) g.rotate(-.07); g.font = `${o.kind === 2 || o.kind === 1 ? 700 : 800} ${s.toFixed(0)}px ${FX.font}`;
    if (o.big) { const w = g.measureText(o.txt).width / 2 + s * .5; g.fillStyle = '#b3202a'; g.beginPath(); for (let i = 0; i < 20; i++) { const q = i / 20 * TAU, m = i % 2 ? .72 : .98; g.lineTo(cos(q) * w * m, sin(q) * s * .92 * m); } g.closePath(); g.fill(); }
    g.lineWidth = s * .24; g.strokeStyle = 'rgba(18,8,10,.92)'; g.strokeText(o.txt, 0, 0); g.fillStyle = o.big ? '#ffd85a' : INKS[o.kind]; g.fillText(o.txt, 0, 0); g.restore(); } g.restore();
}

/* ================= running ================= */
function init(scene, o = {}) {
  lv = clamp(o.level ?? 2, 0, 2) | 0; if (root && root.parent) root.parent.remove(root); for (const k in pool) delete pool[k]; root = new T.Group(); root.name = 'fx'; scene.add(root); M4 = new T.Matrix4(); Qt = new T.Quaternion(); Eu = new T.Euler(); V1 = new T.Vector3(); V2 = new T.Vector3();
  IA = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), 1).instanceMatrix.constructor; quads = instanced(['iA', 'iB', 'iC', 'iD', 'iE', 'iF'], CAP.quads[2], QV, QF, 5); [A_, B_, C_, D_, E_, F_] = quads.names.map(n => quads.o[n].array); quads.m.uniforms.uN = { value: digits ||= glyphs() }; quads.m.defines = { GLYPHS: 1 }; parts = instanced(['iA', 'iB', 'iC', 'iD'], CAP.parts[2] + 262, PV, PF, 6); im.a = parts.o.iA.array; im.b = parts.o.iB.array; im.c = parts.o.iC.array; im.d = parts.o.iD.array; root.add(quads.mesh, parts.mesh); P = new Float32Array(CAP.parts[2] * ST); setLights(); clear();
  // build every object now, so the first hammer or wheel of the night does not cause a hitch
  for (const k of ['pin', 'cork', 'note', 'shard', 'hook', 'bigball', 'wheel', 'bag', 'hammer', 'gift', 'prize', 'clawhand', 'candle', 'glove', 'coil']) put(k, 1, 0, -50, 0, 0, 0, 0, 1); for (const k of ['knife', 'card', 'ball', 'sun', 'bigcard']) put(k, 0, 0, -50, 0, 0, 0, 0, 1); flushObjects();
}
function setLights() { const n = CAP.lights[lv]; while (lights.length > n) root.remove(lights.pop().L); while (lights.length < n) { const L = new T.PointLight(0xffffff, 0, 11, 1.7); L.castShadow = false; root.add(L); lights.push({ L, k: 0, pw: 0, T: 1 }); } for (const l of lights) if (l.L.parent !== root) root.add(l.L); }
function level(n) { n = clamp(n, 0, 2) | 0; if (n === lv) return; lv = n; if (!root) return; pn = min(pn, CAP.parts[lv]); setLights(); }
function clear() { pn = 0; nowN = 0; for (const q of timed) q.on = 0; for (const n of nums) n.on = 0; cues.length = 0; seen.length = 0; aim = null; for (const l of lights) { l.k = 0; l.L.intensity = 0; } if (quads) { quads.n = 0; parts.n = 0; flush(quads); flush(parts); flushObjects(); } }
// Menus. Only the end of a won tour has something to show: a short fall of confetti from the top of the tent.
let prev = null, lastStop = 0, fall = 0;
const cheer = (t = 5) => { fall = t; };
function idle(dt, camera) {
  if (!root) return; if (prev) { const w = prev.over === 'won' && prev.run && lastStop >= min(14, prev.run.route.length - 1); prev = null; if (w) cheer(); }
  update(null, dt, camera); if (fall > 0) { fall -= dt; let n = min(dt, .1) * (calm ? 14 : 60) * CAP.much[lv] * min(1, fall); n = floor(n) + (rnd() < n % 1 ? 1 : 0); for (; n > 0; n--) { const c = one(TOYS); spawn(PT.paper, rr(-7, 7), rr(6, 8), rr(-3, 4), rr(-.6, .6), rr(-.8, 0), rr(-.3, .3), rr(4.5, 6), rr(.08, .13), .09, c, c, 1, 0, 2.6, 1.7); } }
}
function update(room, dt, camera) {
  if (!root) return; if (room !== room0) { if (room0) clear(); room0 = room; if (room) { prev = room; lastStop = room.run ? room.run.stop : 0; } } cur = room; eye = camera || eye; dt = min(dt, .1); now += dt; frame++;
  for (let i = 0; i < cues.length; i++) { const c = cues[i]; c.t -= dt; if (c.t <= 0) { cues.splice(i--, 1); mute = c.m; friend = c.f; c.fn(c.i); mute = 1; friend = false; } }
  for (const q of timed) if (q.on) { q.age += dt; if (q.age >= q.T) q.on = 0; } simulate(dt); for (const l of lights) { if (l.k > 0) l.k = max(0, l.k - dt / l.T); l.L.intensity = l.pw * l.k * l.k; }
  quads.n = 0; const full = CAP.quads[lv]; qLimit = full - RESERVE; drawTimed(-1); if (room) { drawZones(room, dt); } drawTimed(0); if (room) { drawAim(room); qLimit = full - 30; drawDanger(room, dt); qLimit = full; drawShots(room, dt); auras(room, dt); drawObjectsTimed(); }
  drawTimed(1); for (let i = seen.length; i--;) { const f = seen[i]; if (f.f !== frame) { seen[i] = seen[seen.length - 1]; seen.pop(); if (f.t < .06 && !(f.z.dur > .1)) landed(f); } } flush(quads); writeParts(); flushObjects();
}
const FX = window.FX = { init, level, events, update, idle, cheer, draw2d, preview: o => { aim = o; }, marker, clear, font: '"Alegreya Sans","Gill Sans","Trebuchet MS",sans-serif', stats: () => ({ particles: pn, shapes: quads.n, timed: timed.filter(q => q.on).length, level: lv }), PAL, TY };
})();
