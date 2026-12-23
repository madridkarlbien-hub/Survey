// Author: Karl Bien Madrid
// Every face is a 3D shape lit live by the player's lamp, then reduced to ink, bone and red.
(function () {
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 R; uniform vec3 L; uniform float T, W, POW, RAGE, TALK, BLINK, BREATH, FLASH, SX;
uniform vec4 A, B, C, D, S, S2; uniform vec3 INK, BONE;
// A: width jaw nose noseLength | B: brow eye hair hat | C: beard tone skin cloth | D: tall yaw scar -
// S: lip shadow seam eyes | S2: teeth thirdEye hand -
float el(vec3 p, vec3 r){ float k=length(p/r); return k*(k-1.)/max(length(p/(r*r)),1e-4); }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
float sm(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec2 pick(vec2 a, vec2 b){ return a.x<b.x?a:b; }
vec3 hs(vec3 p){ p.x-=SX; p.y-=D.x+sin(T*1.6)*.008; p/=1.+RAGE*.45; float t=RAGE*.3*sin(T*31.); p.xy=mat2(cos(t),-sin(t),sin(t),cos(t))*p.xy; float c=cos(D.y),s=sin(D.y); p.xz=mat2(c,s,-s,c)*p.xz; return p; }
float horns(vec3 p){ p.x=abs(p.x); return min(cap(p,vec3(.2,.4,0.),vec3(.5,.62,0.),.075), cap(p,vec3(.5,.62,0.),vec3(.47,.92,0.),.045)); }
vec2 map(vec3 w){
  vec3 p=hs(w), q=vec3(abs(p.x),p.yz); float W0=A.x, open=TALK*.05+RAGE*.2;
  float d=el(p,vec3(W0,.55,.47));
  d=sm(d,el(p-vec3(0.,-.31-open*.6,.07),vec3(W0*.74*A.y,.3,.36)),.14);
  d=sm(d,cap(q,vec3(.06,.12,.41),vec3(.25,.13,.34),B.x),.07);
  d=sm(d,length(q-vec3(.24,-.13,.27))-.12,.1);
  d=-sm(-d,length(q-vec3(.175,.02,.52))-.1,.06);
  d=sm(d,cap(p,vec3(0.,.07,.44),vec3(0.,-.1-A.w*.4,.5+A.w),A.z),.05);
  d=sm(d,el(q-vec3(.05,-.12-A.w*.4,.45),vec3(.045,.035,.05)),.03);
  d=sm(d,el(q-vec3(W0+.01,.0,.0),vec3(.05,.13,.09)),.03);
  vec2 o=vec2(d*.8,1.);
  o=pick(o,vec2(length(q-vec3(.175,.02,.345))-B.y,2.));
  if(B.z>.5){ float h=el(p-vec3(0.,.08,-.05),vec3(W0+.06,.55,.5));
    h=max(h,min(p.z-.06,.3-p.y+.12*abs(p.x)));
    if(B.z>1.5&&B.z<2.5) h=sm(h,el(q-vec3(W0+.03,-.42,-.1),vec3(.12,.62,.2)),.08);
    if(B.z>2.5&&B.z<3.5) h=min(h,length(p-vec3(0.,.68,-.08))-.17);
    if(B.z>3.5) h=max(el(p-vec3(0.,-.05,-.04),vec3(W0+.15,.74,.56)),-el(p-vec3(0.,-.06,.6),vec3(W0-.01,.54,.62)));
    h+=.007*sin(p.x*70.+p.y*9.); o=pick(o,vec2(h*.75,B.z>3.5?4.:3.)); }
  if(B.w>.5&&B.w<1.5){ float h=min(el(p-vec3(0.,.34,.0),vec3(.8,.05,.66)),el(p-vec3(0.,.45,-.02),vec3(W0-.02,.26,.4))); o=pick(o,vec2(h*.6,5.)); }
  if(B.w>1.5){ float h=min(el(p-vec3(0.,.4,-.02),vec3(W0+.09,.2,.52)),el(p-vec3(0.,.31,.4),vec3(.3,.035,.24))); o=pick(o,vec2(h*.6,4.)); }
  if(C.x>.5){ float h=el(p-vec3(0.,-.5-open*.8,.2),vec3(.27*A.y,.2,.24)); h=sm(h,cap(q,vec3(W0*.72,-.12,.2),vec3(.16,-.47,.27),.05),.08); h+=.01*sin(p.x*60.)*sin(p.y*22.); o=pick(o,vec2(h*.7,3.)); }
  vec3 b=w; b.x-=SX; b.y-=D.x;
  o=pick(o,vec2(cap(b,vec3(0.,-.4,-.04),vec3(0.,-1.1,-.06),.165),6.));
  if(S2.z>.5) for(int i=0;i<4;i++){ float f=float(i); vec3 a=vec3(.27+f*.085,-.93-f*.035,-.02), k=a+vec3(.0,.02,.2), e=k+vec3(-.01,-.2-.03*sin(f*2.),.12); o=pick(o,vec2(min(cap(b,a,k,.034),cap(b,k,e,.028))*.8,7.)); }
  float s=sm(el(b-vec3(0.,-1.5,-.08),vec3(.82,.52,.4)),length((b-vec3(0.,-1.0,-.05))*vec3(1.,1.6,1.))-.24,.12);
  o=pick(o,vec2(s*.7,4.)); return o; }
float shade(vec3 p, vec3 l, float mx, float wall){ float t=.03,r=1.; vec3 d=l-p; float m=length(d); d/=m; m=min(m,mx);
  for(int i=0;i<30;i++){ vec3 q=p+d*t; float h=map(q).x; if(wall>.5&&S.y>.5) h=min(h,horns(hs(q))*.8); r=min(r,14.*h/t); t+=clamp(h,.02,.2); if(r<.01||t>m) break; } return clamp(r,0.,1.); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noi(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float bayer(vec2 p){ float v=0.,s=1.; vec2 q=mod(floor(p),8.); for(int i=0;i<3;i++){ vec2 b=mod(q,2.); v+=s*(b.x<.5?(b.y<.5?0.:3.):(b.y<.5?2.:1.)); s*=.25; q=floor(q*.5); } return (v+.01)/4.; }
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y*2.2; uv.y-=.19;
  float t=0.,m=0.; vec3 p; vec2 h;
  for(int i=0;i<64;i++){ p=vec3(uv,1.7-t); h=map(p); if(h.x<.004){ m=h.y; break; } t+=h.x; if(t>2.4) break; }
  float red=0.,lum=0.; vec3 lp=vec3(L.xy,1.5);
  if(m<.5){
    p=vec3(uv,-.5); float pl=fract(p.x*2.6), g=noi(vec2(p.x*22.,p.y*1.6));
    float alb=.34+.2*g; if(pl<.035) alb=.02; alb*=.8+.35*hash(vec2(floor(p.x*2.6),3.));
    vec2 q=p.xy-L.xy; float at=exp(-dot(q,q)*1.15/W);
    lum=alb*at*1.25*POW*mix(.05,1.,shade(p,lp,9.,1.));
  } else {
    vec2 e=vec2(.004,0.); vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));
    vec3 q=hs(p), l=normalize(lp-p); vec2 dd=p.xy-L.xy; float at=exp(-dot(dd,dd)*1.5/W), alb=C.z, spec=0., glow=0.; float ax=abs(q.x);
    if(m<1.5&&q.z>.1){
      float open=TALK*.05+RAGE*.2, my=-.315-open*.5; 
      if(S.x<.5){ if(ax<.021&&q.y<-.165-A.w*.4&&q.y>-.268) alb=.03; }
      float mo=length((q.xy-vec2(0.,my))/vec2(.125+RAGE*.06,.012+open));
      if(mo<1.){ alb=.02; float f=(q.y-my)/(.012+open);
        if(open>.02){ if(S2.x>.5||RAGE>.3){ float z=abs(fract(q.x*19.)-.5)*2.; if(abs(f)>.12+z*.75) alb=1.; } else if(f>.45&&fract(q.x*17.)>.12) alb=.95; } }
      else if(mo<1.5&&open<.02) alb*=.7;
      if(ax<.045+A.z&&ax>.02&&q.y<-.125-A.w*.4&&q.y>-.158-A.w*.4) alb=.05;
      float br=abs(q.y-.125-.03*ax-RAGE*(ax-.15)*.6); if(br<.02&&ax>.07&&ax<.27) alb=C.y>.8?.98:.05;
      if(S2.y>.5){ vec2 c=(q.xy-vec2(0.,.232)); float near=1.-smoothstep(.12,.42,length(L.xy-vec2(SX,D.x+.23))); float hh=.006+.034*near, k=length(c/vec2(.085,hh)); if(k<1.){ alb=1.2; if(length(c)<.026) alb=.02; if(near>.5&&length(c)<.011) glow=1.2*POW; } else if(k<1.35+(1.-near)*.8) alb=.03; }
      if(abs(D.z)>.5){ vec2 c=q.xy-vec2(.235*D.z,-.17); float a=abs(c.x+c.y*.35); if(abs(c.y)<.105&&(a<.013||(abs(fract(c.y*22.)-.5)<.13&&a<.045))) alb=.02; }
      if(C.y>.8&&fract(q.y*26.)<.22&&q.y>.2&&q.y<.36&&ax<.2) alb*=.45;
    } else if(m>1.5&&m<2.5){
      vec3 c=vec3(sign(q.x)*.175,.02,.345); vec2 o=q.xy-c.xy; vec2 g=clamp((L.xy-vec2(SX,D.x)-c.xy)*2.2,-1.,1.);
      if(length(g)>1.) g=normalize(g); vec2 k=g*.02; alb=1.; float ir=length(o-k);
      if(ir<.07) alb=.02; vec2 gl=k*.4+g*.05*(S.w>.5?-1.:1.);
      if(length(o-gl)<.021&&BLINK<.5) glow=1.3*at*POW;
      if(o.y>.075-ax*.05+B.x*.1-RAGE*.03) alb=.05;
      if(BLINK>.5){ alb=abs(o.y+.02)<.012?.04:C.z; }
      if(RAGE>.1||FLASH>.1){ red=1.; glow=max(RAGE,FLASH)*(ir<.03?0.:1.); alb=.3; }
    } else if(m<3.5&&m>2.5){ alb=C.y; spec=.35*pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),12.); }
    else if(m<4.5&&m>3.5){ alb=C.w<.5?.24:C.w<1.5?(fract(p.y*9.+p.x*2.)<.5?.55:.14):.5; }
    else if(m<5.5&&m>4.5){ alb=.42+.3*step(.5,fract(length(q.xz)*16.)); }
    else if(m>6.5) alb=1.1;
    else if(m>5.5){ alb=C.z; if(S.z>.5){ float y=p.y-D.x+.79; if(abs(y)<.014||(abs(y)<.05&&fract((p.x-SX)*17.)<.3)){ red=1.; alb=1.5; } } }
    float df=max(dot(n,l),0.);
    lum=alb*(df*1.6*at*POW*mix(.12,1.,shade(p+n*.02,lp,1.2,0.)))+spec*at*POW+glow;
    lum+=pow(1.-max(n.z,0.),3.)*.16;
  }
  if(BREATH>=0.){ vec2 o=vec2(SX+.05,D.x-.33), c=uv-o; float side=L.x>SX?-1.:1.; c.x*=side; float r=.09+BREATH*.34; c-=vec2(.06+BREATH*.42,BREATH*.16);
    float wisp=smoothstep(.3,.72,noi(uv*7.-vec2(T*.8*side,T*.5))*.65+noi(uv*17.+T*.6)*.35);
    float f=smoothstep(1.,.25,length(c*vec2(.8,1.25))/r)*wisp*(1.-BREATH*BREATH); vec2 dd=o-L.xy; lum=mix(lum,1.15,f*.9*POW*exp(-dot(dd,dd)*.35)); red*=1.-step(.3,f); }
  if(abs(uv.x)>1.32){ float x=abs(uv.x)-1.32; vec2 dd=uv-L.xy; lum=(.12+.35*noi(vec2(uv.x*34.,uv.y*2.)))*exp(-dot(dd,dd)*.55)*POW*(x<.03?2.2:.75); red=0.; if(x>.16&&x<.19) lum=0.; }
  vec2 fl=uv-L.xy; if(m<.5) lum+=.5*exp(-dot(fl,fl)*160.)*POW;
  float on=step(bayer(gl_FragCoord.xy)*.94+.03,pow(clamp(lum,0.,1.5),.82));
  gl_FragColor=vec4(mix(INK,red>.5?vec3(.87,.17,.1):BONE,on),1.);
}`;
  let gl, cv, U = {}, W, H;
  function init(canvas) {
    cv = canvas; gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }); if (!gl) return false;
    const pr = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(o)); return false; } gl.attachShader(pr, o); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return false; } gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); const at = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    'R L T W POW RAGE TALK BLINK BREATH FLASH SX A B C D S S2 INK BONE'.split(' ').forEach(k => U[k] = gl.getUniformLocation(pr, k)); size(); return true;
  }
  function size() { const r = cv.getBoundingClientRect(), px = Math.max(1.5, r.height / 250); W = Math.max(40, Math.round(r.width / px)); H = Math.max(40, Math.round(r.height / px)); cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
  const toWorld = (x, y) => { const r = cv.getBoundingClientRect(); return [(x - r.left - r.width / 2) / r.height * 2.2, -(y - r.top - r.height / 2) / r.height * 2.2 - .19]; };
  function draw(s) {
    const v = s.v, f = v.face, has = k => v.signs.includes(k) ? 1 : 0;
    gl.uniform2f(U.R, W, H); gl.uniform3f(U.L, s.lamp[0], s.lamp[1], 0);
    for (const [k, x] of Object.entries({ T: s.t, W: s.wide, POW: s.power, RAGE: s.rage, TALK: s.talk, BLINK: s.blink, BREATH: s.breath, FLASH: s.flash, SX: s.x })) gl.uniform1f(U[k], x);
    gl.uniform4f(U.A, f.w, f.jaw, f.nose, f.len); gl.uniform4f(U.B, f.brow, f.eye, f.hair, f.hat); gl.uniform4f(U.C, f.beard, f.tone, f.skin, f.cloth); gl.uniform4f(U.D, f.tall, s.yaw, v.scar || 0, 0);
    gl.uniform4f(U.S, has('lip'), has('shadow'), has('seam'), has('eyes')); gl.uniform4f(U.S2, has('teeth'), has('third'), has('hand'), 0);
    gl.uniform3fv(U.INK, s.ink); gl.uniform3fv(U.BONE, s.bone); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  window.Scene = { init, size, draw, toWorld };
})();
