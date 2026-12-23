// Tournament Arc: every fighter is a posed 3D sculpture, inked and screentoned like a manga panel.
// Author: Karl Bien Madrid
(function () {
'use strict';
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;
uniform vec2 R; uniform vec3 V; uniform float YAW, B, POSE; uniform vec3 J[11]; uniform vec3 WD; uniform vec4 L1, L2;
// L1: hair eyes outfit weapon | L2: head back sleeves -
// J: hip chest head | elbowR handR elbowL handL | kneeR footR kneeL footL
float I; // material of the last nearest surface
float el(vec3 p, vec3 r){ float k=length(p/r); return k*(k-1.)/max(length(p/(r*r)),1e-4); }
float cn(vec3 p, vec3 a, vec3 b, float r, float s){ vec3 q=p-a,d=b-a; float h=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*h)-mix(r,s,h); }
float bx(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float tor(vec3 p, float r, float s){ return length(vec2(length(p.xz)-r,p.y))-s; }
float sm(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec2 rt(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
bool is(float a,float b){ return abs(a-b)<.5; }
void add(inout float d,float e,float m){ if(e<d){ d=e; I=m; } }
vec3 hq(vec3 p){ vec3 q=p-J[2]; q.yz=rt(q.yz,is(POSE,2.)?.35:is(POSE,1.)?-.12:0.); return q; }
float hair(vec3 q){
  float t=L1.x, d=9.; vec3 a=vec3(abs(q.x),q.yz);
  if(t<.5) return d;
  float cap=el(q-vec3(0.,.04,-.022),vec3(.207,.232,.215)); cap=max(cap,min(q.z-.04,.085-q.y+.25*a.x)); d=cap;
  if(is(t,1.)||is(t,8.)||is(t,12.)){ float big=is(t,8.)?1.25:1.;
    for(int i=0;i<9;i++){ float f=float(i),u=(f-4.)*.36; vec3 o=normalize(vec3(sin(u),cos(u)*.9+.25,-.25+.35*sin(f*2.4)));
      if(is(t,12.)) o=normalize(o+vec3(.1,1.1,-.5)); d=min(d,cn(q-vec3(0.,.05,-.02),o*.14,o*(.36+.07*sin(f*3.7))*big,.085,.002)); }
    for(int i=0;i<4;i++){ float f=float(i)-1.5; d=min(d,cn(q,vec3(f*.085,.17,.13),vec3(f*.11+.02,.03+.03*abs(f),.215),.05,.002)); }
    if(is(t,8.)) for(int i=0;i<5;i++){ float f=float(i)-2.; d=min(d,cn(q,vec3(f*.07,-.02,-.12),vec3(f*.17,-.42+.05*abs(f),-.3),.1,.004)); } }
  if(is(t,2.)) { for(int i=0;i<4;i++){ float f=float(i); d=min(d,cn(q,vec3(-.12+f*.06,.19,.1),vec3(.03+f*.06,.02-f*.012,.2-f*.02),.055,.003)); } d=min(d,cn(q,vec3(.1,.18,-.05),vec3(.26,.1,-.1),.08,.004)); d=min(d,cn(q,vec3(0.,.02,-.16),vec3(0.,-.2,-.2),.12,.01)); }
  if(is(t,3.)||is(t,11.)){ for(int i=0;i<4;i++){ float f=float(i)-1.5; d=min(d,cn(q,vec3(f*.08,.18,.12),vec3(f*.1,.045,.2),.05,.004)); }
    if(is(t,3.)){ d=min(d,cn(a,vec3(.17,.05,.02),vec3(.19,-.42,.04),.05,.012)); d=sm(d,cn(q,vec3(0.,.05,-.13),vec3(0.,-.62,-.24),.14,.07),.05); }
    else d=min(d,min(cn(a,vec3(.2,.04,-.02),vec3(.3,-.24,.0),.09,.06),cn(a,vec3(.3,-.24,0.),vec3(.27,-.5,.05),.06,.004))+.012*sin(q.y*70.)); }
  if(is(t,4.)){ d=min(d,cn(q,vec3(-.02,.2,-.17),vec3(0.,.2,-.36),.06,.09)); d=min(d,cn(q,vec3(0.,.2,-.36),vec3(.02,-.38,-.56),.1,.004)); for(int i=0;i<3;i++){ float f=float(i)-1.; d=min(d,cn(q,vec3(f*.09,.18,.12),vec3(f*.12+.03,.05,.2),.05,.004)); } }
  if(is(t,5.)){ d=min(d,cn(a,vec3(.18,.13,-.04),vec3(.33,.1,-.08),.05,.085)); d=min(d,cn(a,vec3(.33,.1,-.08),vec3(.38,-.42,-.1),.09,.004)); for(int i=0;i<4;i++){ float f=float(i)-1.5; d=min(d,cn(q,vec3(f*.08,.18,.12),vec3(f*.1,.05,.2),.05,.004)); } }
  if(is(t,6.)){ d=min(d,max(el(q-vec3(0.,-.01,-.03),vec3(.24,.25,.235)),min(q.z-.07,.1-q.y))); d=max(d,-q.y-.17); d=min(d,max(el(q-vec3(0.,.06,.0),vec3(.21,.2,.225)),.045-q.y)); }
  if(is(t,7.)) d=min(d,min(length(q-vec3(0.,.31,-.06))-.1,cn(q,vec3(-.17,.36,-.06),vec3(.17,.28,-.06),.012,.012)));
  if(is(t,9.)){ d=9.; for(int i=0;i<6;i++){ float u=-.5+float(i)*.42; vec3 o=vec3(0.,cos(u),-sin(u)+.12); d=min(d,cn(q,o*.15,o*.42,.06,.004)); } }
  if(is(t,10.)) d=length(q-vec3(0.,.1,-.05))-.3+.014*sin(q.x*38.)*sin(q.y*38.)*sin(q.z*38.), d=max(d,min(q.z-.07,.09-q.y));
  return d; }
float map(vec3 p){
  float d=9., o=L1.z, w=L1.w, bk=L2.y, hd=L2.x; I=0.;
  vec3 hp=J[0], ch=J[1]; vec3 q=hq(p);
  float slv=L2.z; // 0 bare, 1 cloth, 2 black
  float armM=slv<.5?1.:slv<1.5?3.:6.;
  float t=sm(cn(p,hp,ch,.125*B,.14*B),el(p-ch-vec3(0.,.05,0.),vec3(.2*B,.16,.135*B)),.08); t=sm(t,el(p-hp,vec3(.155*B,.11,.13*B)),.07); add(d,t,3.);
  add(d,cn(p,ch+vec3(0.,.14,0.),J[2]-vec3(0.,.12,.02),.07*B,.06),1.);
  vec3 sh=vec3(.215*B,.1,0.);
  add(d,min(cn(p,ch+sh,J[3],.078*B,.058*B),cn(p,ch+sh*vec3(-1.,1.,1.),J[5],.078*B,.058*B)),armM);
  add(d,min(cn(p,J[3],J[4],.06*B,.046*B),cn(p,J[5],J[6],.06*B,.046*B)),is(o,5.)?3.:is(o,3.)?5.:armM);
  float hr=is(w,4.)?.13:.074+.014*B; add(d,min(length(p-J[4]),length(p-J[6]))-hr,is(w,4.)?5.:is(o,6.)?8.:1.);
  vec3 lh=vec3(.09*B,-.04,0.);
  float legM=is(o,4.)||is(o,8.)?1.:is(o,0.)||is(o,7.)?4.:6.;
  add(d,min(cn(p,hp+lh,J[7],.112*B,.08*B),cn(p,hp+lh*vec3(-1.,1.,1.),J[9],.112*B,.08*B)),is(o,4.)?4.:legM);
  add(d,min(cn(p,J[7],J[8]+vec3(0.,.07,0.),.07*B,.05*B),cn(p,J[9],J[10]+vec3(0.,.07,0.),.07*B,.05*B)),legM);
  add(d,min(el(p-J[8]-vec3(0.,.01,.05),vec3(.072,.06,.145)),el(p-J[10]-vec3(0.,.01,.05),vec3(.072,.06,.145))),is(o,0.)||is(o,7.)?1.:is(o,4.)?8.:6.);
  add(d,tor((p-hp-vec3(0.,.09,0.))*vec3(1.,1.,1.15),.135*B,.028),6.);
  if(is(o,1.)||is(o,2.)||is(o,8.)){ float lo=is(o,1.)?.3:is(o,2.)?.1:.6, y=clamp((hp.y+.08-p.y)/(hp.y+.08-lo),0.,1.); vec3 c=mix(hp,vec3(mix(J[8].xz,J[10].xz,.5),0.).xzy*vec3(1.,0.,1.),y*.6);
    float an=atan(p.x-c.x,p.z-c.z), r=mix(.15*B,is(o,8.)?.33:.37,y)+.012*sin(an*11.)*y; float k=length((p.xz-c.xz))-r; k=is(o,2.)?k:abs(k)-.012; k=max(k*.75,max(p.y-hp.y-.1,lo-p.y)); if(is(o,1.)) k=max(k,.13-abs(p.x-c.x)-step(p.z,c.z)*9.); add(d,k,3.); }
  if(is(o,3.)){ vec3 s=p-ch; s.x=abs(s.x); add(d,max(el(s-vec3(.27*B,.13,0.),vec3(.15,.13,.16)),-(s.y-.06)),3.); add(d,el(s-vec3(.27*B,.2,0.),vec3(.1,.09,.11)),5.); add(d,max(el(p-ch-vec3(0.,.02,.02),vec3(.22*B,.2,.17*B)),-.16-(p.y-ch.y)),5.); }
  if(is(o,5.)) add(d,tor(p-ch-vec3(0.,.19,-.03),.115,.06),3.);
  if(is(bk,1.)){ add(d,tor(p-ch-vec3(0.,.19,0.),.1,.055),7.); float s=.03*sin(p.z*14.); vec3 k=p-vec3(0.,s,0.); add(d,min(cn(k,ch+vec3(.05,.2,-.08),ch+vec3(.12,.24,-.75),.06,.035),cn(k,ch+vec3(-.05,.2,-.08),ch+vec3(-.16,.02,-.68),.055,.03)),7.); }
  if(is(bk,2.)){ vec3 k=p-ch; float y=clamp((.16-k.y)/1.05,0.,1.); k.z+=.13*B+y*y*.42+.03*sin(k.x*18.)*y; add(d,bx(k-vec3(0.,-.37,0.),vec3(.2*B+y*.2,.53,.008))*.6,7.); }
  if(is(bk,3.)){ vec3 k=p-ch; k.x=abs(k.x); for(int i=0;i<5;i++){ float f=float(i); add(d,cn(k,vec3(.05,.06,-.13),vec3(.68-f*.1,.62-f*.26,-.42),.05,.005),8.); } }
  if(is(bk,4.)){ add(d,sm(cn(p,hp+vec3(0.,0.,-.1),hp+vec3(.02,-.12,-.45),.05,.1),cn(p,hp+vec3(.02,-.12,-.45),hp+vec3(.05,.42,-.78),.12,.005),.06),2.); }
  if(is(bk,5.)){ vec3 k=p-ch-vec3(0.,.14,-.28); for(int i=0;i<6;i++){ float u=float(i)*1.047+.5; add(d,length(k-vec3(sin(u)*.46,cos(u)*.46,0.))-.07,7.); } }
  vec3 g=p-J[4]; vec3 ax=normalize(WD), sd=normalize(cross(ax,vec3(.0,.2,1.)+ax.zxy*.3)), up=cross(ax,sd); g=vec3(dot(g,sd),dot(g,ax),dot(g,up));
  if(is(w,1.)){ add(d,bx(g-vec3(0.,.55,0.),vec3(.008,.46,.03-.022*smoothstep(.7,1.02,g.y)))*.8,5.); add(d,cn(g,vec3(0.,-.14,0.),vec3(0.,.08,0.),.024,.024),6.); add(d,bx(g-vec3(0.,.09,0.),vec3(.05,.012,.06)),7.); }
  if(is(w,2.)){ add(d,cn(g,vec3(0.,-.55,0.),vec3(0.,.62,0.),.022,.022),6.); add(d,max(tor(vec3(g.x,g.z,g.y-.74).xyz,.11,.022),-1.),7.); add(d,length(g-vec3(0.,.74,0.))-.05,7.); }
  if(is(w,3.)){ add(d,cn(g,vec3(0.,-.3,0.),vec3(0.,.6,0.),.026,.026),6.); add(d,bx(g-vec3(0.,.68,0.),vec3(.12,.12,.22))-.015,5.); }
  if(is(w,5.)){ add(d,cn(g,vec3(0.,-.5,0.),vec3(0.,.78,0.),.022,.022),6.); vec3 k=g-vec3(0.,.42,.06); float c=max(abs(length(k.yz)-.38)-.05*smoothstep(.45,-.1,k.z),abs(k.x)-.01); c=max(c,max(-k.y+.06,-k.z-.08)); add(d,c*.7,5.); }
  if(is(w,6.)){ vec3 k=g-vec3(0.,.04,0.); float an=atan(k.z,k.y); float c=max(max(length(k.yz)-.36+.012*sin(an*26.),abs(k.x)-.01),abs(an)-1.05); add(d,c*.6,7.); }
  if(is(w,7.)){ add(d,cn(g,vec3(0.,-.6,0.),vec3(0.,.8,0.),.02,.02),6.); add(d,cn(g*vec3(2.,1.,1.),vec3(0.,.8,0.),vec3(0.,1.14,0.),.065,.002)*.5,5.); add(d,cn(g,vec3(0.,.78,0.),vec3(0.,.6,.08),.035,.004),7.); }
  if(is(w,8.)){ add(d,bx(g-vec3(0.,.24,0.),vec3(.007,.2,.032-.03*smoothstep(.2,.44,g.y)))*.8,5.); vec3 k=p-J[6]; k=vec3(dot(k,sd),dot(k,ax),dot(k,up)); add(d,bx(k-vec3(0.,.24,0.),vec3(.007,.2,.032-.03*smoothstep(.2,.44,k.y)))*.8,5.); }
  if(is(w,9.)){ vec3 k=p-J[6]-vec3(0.,.1,.1); k.xy=rt(k.xy,.2); add(d,bx(k,vec3(.15,.02,.11))-.005,7.); add(d,bx(k-vec3(0.,.028,0.),vec3(.135,.014,.1)),8.); }
  if(is(w,10.)){ add(d,cn(g,vec3(0.,-.1,0.),vec3(0.,.75,0.),.015,.015),6.); float r=length(g.xz),a=atan(g.x,g.z); float c=abs(length(vec3(g.x,g.y-.32,g.z))-.45)-.01; c=max(c,.56-g.y+.02*cos(a*8.)); add(d,c*.7,7.); }
  if(is(w,11.)){ add(d,length(p-J[4]-vec3(.0,.3,.1))-.14,7.); add(d,tor((p-J[4]-vec3(0.,.3,.1)).xzy*vec3(1.,1.,1.),.21,.012),6.); }
  if(is(w,12.)){ vec3 k=p-J[6]-vec3(-.02,-.02,.09); add(d,max(el(k,vec3(.3,.4,.07)),-k.z-.02),5.); add(d,el(k-vec3(0.,0.,.05),vec3(.09,.12,.05)),7.); }
  float hb=length(q-vec3(0.,.02,-.05))-.9;
  if(hb<.1){ vec3 a=vec3(abs(q.x),q.yz);
    float h=sm(el(q-vec3(0.,.03,-.01),vec3(.178,.2,.185)),el(q-vec3(0.,-.09,.045),vec3(.112,.14,.115)),.09); h=sm(h,cn(q,vec3(0.,-.03,.17),vec3(0.,-.055,.205),.012,.012),.03); h=min(h,el(a-vec3(.18,-.01,-.01),vec3(.025,.05,.035))); add(d,h,1.);
    add(d,hair(q)*.85,2.);
    if(is(hd,1.)) add(d,min(cn(a,vec3(.12,.17,.03),vec3(.24,.3,.05),.05,.035),cn(a,vec3(.24,.3,.05),vec3(.2,.5,.12),.036,.002)),8.);
    if(is(hd,2.)){ add(d,max(abs(q.y-.2+length(q.xz)*.3)-.014,length(q.xz)-.46)*.8,4.); add(d,cn(q,vec3(0.,.1,-.01),vec3(0.,.3,-.02),.19,.1),4.); }
    if(is(hd,4.)){ add(d,tor(q-vec3(0.,.13,0.),.2,.028),6.); add(d,length((a-vec3(.075,.13,.19))*vec3(1.,1.,.8))-.058,7.); }
    if(is(hd,5.)) add(d,tor(q-vec3(0.,.38,-.03),.17,.018),7.);
    if(is(hd,7.)){ add(d,max(tor(q-vec3(0.,.095,-.005),.187,.034),-9.),7.); add(d,min(cn(q,vec3(-.02,.1,-.2),vec3(-.12,.12,-.6),.035,.012),cn(q,vec3(.02,.09,-.2),vec3(.04,-.04,-.55),.035,.012)),7.); }
    if(is(hd,8.)){ float an=atan(q.x,q.z); add(d,max(abs(length(q.xz)-.17)-.014,abs(q.y-.27)-.05-.035*cos(an*6.))*.8,7.); }
    if(is(hd,9.)) add(d,cn(a,vec3(.12,.17,0.),vec3(.19,.4,-.01),.085,.004),2.);
    if(is(hd,11.)) add(d,cn(q,vec3(0.,-.14,.1),vec3(0.,-.46,.16),.1,.004),8.);
    if(is(hd,12.)) add(d,max(el(q-vec3(0.,.03,0.),vec3(.22,.25,.225)),-max(abs(q.y+.005)-.035,.05-q.z)),5.), add(d,cn(q,vec3(0.,.26,.05),vec3(0.,.42,-.3),.03,.07),7.);
    if(is(hd,13.)) add(d,min(cn(a,vec3(.0,.24,.0),vec3(.17,.32,-.02),.02,.075),length(q-vec3(0.,.24,.0))-.04),7.);
  } else add(d,hb,1.);
  return d; }
float paint(vec3 q,float m){ // things drawn on the face
  if(q.z<.03) return m; float ax=abs(q.x), e=L1.y, s=q.x>0.?1.:-1., hd=L2.x; vec2 o=vec2(ax-.076,q.y+.005);
  bool shut=is(POSE,2.);
  if(is(hd,3.)&&q.y<-.045&&q.y>-.17) return (abs(ax)<.006)?8.:6.;
  if(is(hd,6.)&&s>0.){ if(length(o*vec2(1.,.9))<.052) return 6.; } if(is(hd,6.)&&abs(q.y-.02-q.x*.5+.03)<.007) return 6.;
  if(is(hd,10.)){ float g=max(abs(o.x)-.055,abs(o.y)-.038); if(abs(g)<.008||(ax<.022&&abs(q.y)<.007)) return 6.; if(g<0.&&o.x*s+o.y>.02) return 8.; }
  if(is(hd,14.)&&s>0.&&abs(o.x-.005+o.y*.2)<.007&&abs(o.y)<.1) return 6.;
  float br=q.y-.075-(e>.5&&e<1.5||is(e,3.)||is(e,6.)||is(POSE,1.)?(ax-.075)*.5:-(ax-.08)*.2); if(abs(br)<(is(e,3.)?.017:.009)&&ax>.03&&ax<.13) return L1.x>.5&&is(L2.w,1.)?10.:6.;
  if(shut||is(e,2.)||(is(e,5.)&&s>0.)){ float c=shut?abs(o.y)-(.035-o.x*.6)*.45:o.y+.012-o.x*o.x*9.; if(abs(c)<.0085&&abs(o.x)<.038) return 6.; }
  else if(is(e,3.)){ if(length(o)<.019) return 6.; }
  else if(is(e,7.)){ if(min(abs(o.x-o.y),abs(o.x+o.y))<.009&&abs(o.x)<.034) return 6.; }
  else { float hh=e>.5&&e<1.5?.026:is(e,4.)?.024:.05; vec2 k=o; if(e>.5&&e<1.5||is(e,6.)) k.y-=o.x*.35; if(is(e,4.)) k.y+=.012;
    float r=length(k/vec2(.041,hh)); if(is(e,6.)){ if(r<.95&&k.y<.012) return 9.; }
    else { if(k.y>hh*.62&&r<1.35&&abs(k.x)<.048) return 6.; if(r<1.){ vec2 i=k-vec2(-.004,0.); float ir=length(i/vec2(.026,hh*.9)); if(length(i-vec2(-.009*s,hh*.35))<.0095) return 8.; if(ir<.5) return 6.; if(ir<1.) return 9.; return 8.; } if(r<1.17) return 6.; } }
  float my=q.y+.118; if(!is(hd,11.)){ if(is(POSE,1.)||is(POSE,3.)){ float r=length(vec2(q.x,my+.006)/vec2(.045,.032)); if(r<1.) return my>.008?8.:6.; } else { float c=my-(is(e,5.)||e<.5?1.:-.6)*q.x*q.x*7.+(is(e,4.)?q.x*.25:0.); if(abs(c)<.006&&ax<.04) return 6.; } }
  return m; }
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y*V.z+V.xy; vec3 ro=vec3(uv,2.2), rd=vec3(0.,0.,-1.); ro.xz=rt(ro.xz,YAW); rd.xz=rt(rd.xz,YAW);
  float t=0.; bool hit=false; vec3 p;
  for(int i=0;i<80;i++){ p=ro+rd*t; float d=map(p); if(d<.0025){ hit=true; break; } t+=d*.92; if(t>4.4) break; }
  if(!hit){ gl_FragColor=vec4(0.); return; }
  float m=I; vec2 e=vec2(.003,0.); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
  vec3 l=normalize(vec3(-.55,.75,.6)); l.xz=rt(l.xz,YAW); float s=dot(n,l);
  if(s>0.){ float k=.04; for(int i=0;i<14;i++){ float d=map(p+n*.012+l*k); if(d<.004){ s=min(s,.08); break; } k+=max(d,.02); if(k>.8) break; } }
  vec3 q=hq(p); float o=L1.z; 
  if(is(m,1.)&&length(q)<.32) { float f=paint(q,m); if(f!=m){ m=f; s=.8; } else if(q.z>.0&&s>.03) s=max(s,q.y<-.125?.2:.5); }
  vec3 c=p-J[1];
  if(is(m,3.)&&length(vec2(c.x,c.y))<.42&&dot(n,vec3(0.,0.,1.))>.2){
    if(is(o,0.)&&abs(c.x)<.02+(c.y+.12)*.42&&c.y>-.12) m=1.; if(is(o,0.)&&abs(abs(c.x)-(.035+(c.y+.12)*.42))<.018&&c.y>-.14) m=7.;
    if(is(o,6.)){ float v=(c.y+.1)*.4; if(abs(c.x)<v&&c.y>-.1) m=abs(c.x)<.022?7.:8.; }
    if(is(o,1.)&&abs(c.x)<.055) m=8.; if(is(o,2.)&&abs(c.x+c.y*.35-.02)<.025) m=8.; if(is(o,4.)&&abs(abs(c.x)-.11)<.018) m=8.; if(is(o,8.)&&abs(c.y-.02)<.03) m=8.; }
  if(is(o,7.)&&is(m,3.)){ m=1.; if(c.z>0.&&(abs(c.x)<.006||abs(c.y+.02-abs(c.x)*.1)<.007||abs(c.y+.13)<.005)&&abs(c.x)<.13) m=6.; }
  gl_FragColor=vec4(m/16.,clamp(s*.5+.5,0.,1.),clamp((4.4-t)/4.4,0.,1.),1.); }`;

const POSES = {
  idle: [0, [0, .79, 0], [0, 1.17, .05], [0, 1.6, .13], [.36, .98, .04], [.33, 1.02, .36], [-.36, 1.0, .06], [-.24, 1.2, .36], [.2, .46, .3], [.22, .05, .34], [-.22, .42, -.12], [-.28, .05, -.46], [.1, .75, .55]],
  bust: [0, [0, .86, 0], [0, 1.24, 0], [0, 1.67, .03], [.36, .98, -.02], [.36, .7, .1], [-.36, .98, -.02], [-.36, .7, .1], [.14, .47, .05], [.16, .05, 0], [-.14, .46, .05], [-.16, .05, 0], [.1, .75, .55]],
  hit: [1, [0, .77, .1], [0, 1.1, .28], [0, 1.5, .46], [.24, 1.16, .6], [.1, 1.2, .95], [-.36, 1.02, .02], [-.32, .92, -.22], [.17, .5, .52], [.18, .05, .52], [-.16, .4, -.22], [-.2, .05, -.64], [0, .22, 1]],
  hurt: [2, [0, .82, -.08], [0, 1.17, -.22], [0, 1.54, -.38], [.35, 1.1, -.02], [.42, 1.24, .24], [-.36, 1.1, -.1], [-.42, 1.34, .14], [.16, .44, .14], [.2, .05, .28], [-.17, .42, -.1], [-.22, .05, -.32], [.5, .8, .1]],
  cast: [3, [0, .88, 0], [0, 1.27, -.05], [0, 1.7, -.03], [.4, 1.42, .08], [.4, 1.8, .2], [-.42, 1.12, .05], [-.52, .94, .2], [.22, .47, .14], [.32, .05, .1], [-.22, .47, -.02], [-.34, .05, -.12], [.05, 1, .1]],
};
const SLEEVE = [3, 3, 3, 2, 0, 2, 3, 0, 0], BULK = [.84, 1, 1.32], K = [18, 18, 18];
let gl, cv, U = {}, ok = false; const cache = new Map();
function init() {
  if (gl) return ok; cv = document.createElement('canvas'); gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }); if (!gl) { gl = {}; return false; }
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(o)); return false; } gl.attachShader(pr, o); }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return false; } gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['R', 'V', 'YAW', 'B', 'POSE', 'J', 'WD', 'L1', 'L2']) U[k] = gl.getUniformLocation(pr, k); return ok = true;
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// look: h hair, e eyes, o outfit, w weapon, a head, b back, k build, t hair tone, c cloth tone
function render(look, color, pose, bust) {
  const id = JSON.stringify([look, color, pose, bust]); if (cache.has(id)) return cache.get(id);
  const out = document.createElement('canvas'), S = bust ? 300 : 460; out.width = out.height = S; if (!init()) { cache.set(id, out); return out; }
  const P = POSES[bust && pose === 'idle' ? 'bust' : pose], b = BULK[look.k ?? 1]; if (cv.width !== S) { cv.width = cv.height = S; } gl.viewport(0, 0, S, S);
  const J = P.slice(1, 12).flat(); if (look.k === 2) J[7] -= .02;
  gl.uniform2f(U.R, S, S); if (bust) gl.uniform3f(U.V, .02, 1.62, 1.02); else gl.uniform3f(U.V, .16, 1.16, 2.5);
  gl.uniform1f(U.YAW, bust ? -.4 : .85); gl.uniform1f(U.B, b); gl.uniform1f(U.POSE, P[0]); gl.uniform3fv(U.J, new Float32Array(J)); gl.uniform3f(U.WD, ...P[12]);
  const slv = SLEEVE[look.o]; gl.uniform4f(U.L1, look.h, look.e, look.o, bust && look.w !== 4 ? 0 : look.w); gl.uniform4f(U.L2, look.a, look.b, slv === 3 ? 1 : slv, look.t === 1 ? 0 : look.t === 2 ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3); const px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const C = rgb(color), W = [255, 255, 255], dark = C.map(v => v * .55), tones = [K, W, C], hair = tones[look.t ?? 0], cloth = [C, [42, 42, 46], W][look.c ?? 0], pants = look.c === 0 ? W : C;
  const col = [null, W, hair, cloth, pants, W, K, look.c === 0 ? (look.t === 2 ? K : dark) : C, W, C, hair];
  const x = out.getContext('2d'), im = x.createImageData(S, S), D = im.data, at = (i, j) => (i < 0 || j < 0 || i >= S || j >= S) ? -1 : (j * S + i) * 4;
  const N = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [1, -1], [-1, 1]], group = m => m === 9 || m === 8 && 0 ? 1 : m, r2 = bust ? 1 : 1;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const o = (j * S + i) * 4, q = ((S - 1 - j) * S + i) * 4, m = Math.round(px[o] / 255 * 16); let c = null;
    if (!px[o + 3]) { for (const [u, v] of N) { const z = at(i + u, j + v); if (z >= 0 && px[z + 3]) { c = K; break; } } if (!c) for (const [u, v] of [[-3, 0], [3, 0], [0, 3], [0, -3]]) { const z = at(i + u, j + v); if (z >= 0 && px[z + 3]) { c = K; break; } } }
    else {
      const s = px[o + 1] / 255, d = px[o + 2]; let edge = false;
      for (const [u, v] of N) { const z = at(i + u * r2, j + v * r2); if (z < 0 || !px[z + 3]) continue; const f = Math.round(px[z] / 255 * 16); if (d - px[z + 2] > 5 || (f !== m && m !== 6 && f !== 6 && m < 8 && f < 8 && Math.abs(u) + Math.abs(v) === 2 && (u > 0 || v > 0))) { edge = true; break; } }
      c = col[m] || W; const lum = c[0] * .3 + c[1] * .6 + c[2] * .1;
      if (edge) c = lum < 60 ? [120, 120, 124] : K;
      else if (lum < 60) { if (s > .9 && (m === 2 || m === 3)) c = [96, 98, 106]; }
      else if (m === 5) { const g = Math.sin((s * 9 + (i - j) * .02)); c = s < .42 ? K : g > .55 ? [196, 200, 208] : W; }
      else if (s < .3) c = K; else if (s < .57) { const a = (i + j) * .7071 % 6 - 3, b2 = ((i - j) * .7071 % 6 + 6) % 6 - 3, r = 1.2 + (.57 - s) * 7; if (a * a + b2 * b2 < r * r) c = K; }
      else if (m === 2 && s > .93) c = W;
    }
    if (c) { D[q] = c[0]; D[q + 1] = c[1]; D[q + 2] = c[2]; D[q + 3] = 255; }
  }
  x.putImageData(im, 0, 0); if (cache.size > 420) cache.delete(cache.keys().next().value); cache.set(id, out); return out;
}
function rays(c = '#121212', n = 44) { let s = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.sin(i * 7.3) * .05, w = .012 + (i * 37 % 11) / 420, r = 170 + (i * 53 % 70); s += `M${400 + Math.cos(a) * r * 1.5} ${225 + Math.sin(a) * r}L${400 + Math.cos(a - w) * 900} ${225 + Math.sin(a - w) * 900}L${400 + Math.cos(a + w) * 900} ${225 + Math.sin(a + w) * 900}Z`; } return `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${s}" fill="${c}"/></svg>`; }
window.Ink = { init, render, rays, has: (...a) => cache.has(JSON.stringify(a)) };
})();
