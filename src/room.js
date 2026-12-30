// The room around the globe. A living room is ray-marched once per mood into a 360 degree
// high-dynamic-range picture; that picture is the light source, the reflections and the backdrop.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { NOISE } from './surfaces.js';

const W = 2048, H = 1024, cache = {};
// window light, lamps, fire, fairy lights, ambient bounce
export const MOOD = {
  day: { win: [15, 16.5, 19], lamp: 1.2, fire: 1.0, fairy: 9, amb: [.075, .080, .088], sky: 1 },
  dusk: { win: [.55, .95, 2.2], lamp: 11, fire: 5, fairy: 20, amb: [.022, .019, .017], sky: .35 },
  night: { win: [.075, .15, .40], lamp: 0, fire: .9, fairy: 11, amb: [.0016, .0024, .0046], sky: .1 },
};
const FRAG = `precision highp float; varying vec2 u; uniform vec3 win,amb; uniform float lamp,fire,fairy,sky; ${NOISE}
float n2(vec2 p){ return vn(p,vec2(4096.)); }
float bx(vec3 p,vec3 c,vec3 b,float r){ vec3 q=abs(p-c)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
const vec3 TR=vec3(1.02,0.,-2.45), LP=vec3(-2.02,0.,-2.55); int ID; float D; vec4 MK=vec4(0.); // MK: fire, bulbs, window pane, bulb phase
void o(float d,int i){ if(d<D){D=d;ID=i;} }
float curtain(vec3 p,float z0,float w){ return bx(p,vec3(-2.47+.028*sin((p.z-z0)*62.),1.28,z0),vec3(.045,1.16,w),.02)*.55; }
float map(vec3 p){ D=1e3; ID=0;
  o(p.z+3.2,1); o(2.8-p.z,2); o(p.x+2.6,3); o(2.6-p.x,4); o(p.y,5); o(2.72-p.y,6);
  o(bx(p,vec3(-.78,1.4,-3.05),vec3(.62,1.4,.26),.01),7); o(bx(p,vec3(-.78,1.2,-2.92),vec3(.80,.045,.33),.01),8); o(bx(p,vec3(-.78,.045,-2.6),vec3(.8,.045,.35),.01),9);
  for(float x=-2.;x<2.5;x+=1.) o(bx(p,vec3(x,2.66,0.),vec3(.07,.08,3.2),.01),8);
  vec3 t=p-TR; float y=clamp((t.y-.28)/1.95,0.,1.); float lay=fract(y*8.); float rr=mix(.68,.03,y)*(1.-.24*lay); float a=atan(t.z,t.x); float cd=length(t.xz)-rr+.09*n2(vec2(a*7.,t.y*16.))+.05*n2(vec2(a*26.,t.y*50.)); cd=max(cd,max(.28-t.y,t.y-2.24)); o(cd*.5,10); o(cap(p,TR,TR+vec3(0,.4,0),.05),8); o(length(t-vec3(0,2.30,0))-.05,16);
  o(bx(p,vec3(.62,.13,-1.95),vec3(.14,.13,.12),.01),11); o(bx(p,vec3(1.32,.19,-1.92),vec3(.17,.19,.14),.01),12); o(bx(p,vec3(.98,.09,-1.78),vec3(.12,.09,.1),.01),13);
  o(cap(p,LP,LP+vec3(0,1.45,0),.012),14); vec3 l=p-LP-vec3(0,1.55,0); o(max(abs(length(l.xz)-mix(.24,.15,clamp((l.y+.17)/.34,0.,1.)))-.004,abs(l.y)-.17)*.8,15);
  float s=bx(p,vec3(1.95,.25,1.2),vec3(.5,.2,1.05),.08); s=min(s,bx(p,vec3(2.35,.55,1.2),vec3(.18,.42,1.15),.09)); s=min(s,bx(p,vec3(2.,.42,.15),vec3(.5,.28,.12),.08)); s=min(s,bx(p,vec3(2.,.42,2.25),vec3(.5,.28,.12),.08)); o(s,17);
  o(curtain(p,-.48,.17),18); o(curtain(p,1.52,.17),18); o(curtain(p,-2.52,.14),18); o(curtain(p,-1.06,.14),18);
  o(bx(p,vec3(-1.05,1.36,-2.86),vec3(.035,.12,.035),.01),19); o(bx(p,vec3(-.5,1.33,-2.86),vec3(.035,.09,.035),.01),19);
  return D; }
bool winR(vec3 p,out vec2 q){ q=vec2(0); if(p.y<.72||p.y>2.3) return false; float z=p.z; if(z>-.34&&z<1.38){ q=vec2((z+.34)/1.72,(p.y-.72)/1.58); return true; } if(z>-2.4&&z<-1.18){ q=vec2((z+2.4)/1.22,(p.y-.72)/1.58); return true; } return false; }
vec3 outside(vec2 q,vec3 d){ float hz=smoothstep(.30,.42,q.y+.05*n2(vec2(q.x*9.,3.))); vec3 c=win*mix(.42,1.,hz); c*=.8+.3*q.y; if(sky<.9) c+=vec3(1.,.55,.2)*sky*.9*step(.86,h1(floor(q*vec2(30.,22.))))*step(q.y,.36); return c; }
vec3 books(vec2 p,out float em){ em=0.; float sh=fract(p.y*2.9); float r=floor(p.y*2.9); if(sh<.09) return vec3(.13,.07,.035); float x=p.x*24.+r*7.; float i=floor(x),w=h1(vec2(i,r)); if(sh>.58+.34*w) return vec3(.02,.014,.01); vec3 a=mix(vec3(.30,.05,.035),vec3(.05,.12,.10),step(.4,w)); a=mix(a,vec3(.42,.34,.22),step(.72,w)); a=mix(a,vec3(.05,.07,.14),step(.88,w)); return a*(.6+.5*smoothstep(0.,.2,fract(x))*smoothstep(1.,.8,fract(x))); }
void mat(vec3 p,vec3 n,vec3 rd,int id,out vec3 a,out vec3 e,out float gl){ a=vec3(.4); e=vec3(0); gl=0.; vec2 q;
  vec3 wall=vec3(.115,.150,.128);
  if(id==1){ a=wall; float em; if(p.x<-1.5||p.x>1.72) a=books(p.xy*vec2(1.,1.),em); else if(p.y<.95) a=vec3(.13,.17,.145)*(1.-.5*smoothstep(.012,.004,abs(fract(p.x*3.2)-.5)/3.2)); }
  else if(id==3){ a=wall; if(winR(p,q)){ vec2 g=fract(q*vec2(2.,3.)); float bar=max(smoothstep(.955,.965,max(abs(g.x-.5),abs(g.y-.5)*1.02)*2.),0.); bar=max(bar,step(.94,max(abs(q.x-.5),abs(q.y-.5))*2.)); a=vec3(.75)*bar; e=outside(q,rd)*(1.-bar); MK.b=1.-bar; if(bar>.5) e=win*.06; } }
  else if(id==2){ a=wall*1.2; if(abs(p.x+.9)<.48&&p.y<2.1) a=vec3(.36,.33,.28)*(.6+.4*step(.06,min(abs(fract(p.x*2.)-.5),abs(fract(p.y*1.1)-.5)))); if(abs(p.x-.9)<.5&&abs(p.y-1.55)<.38){ a=mix(vec3(.05,.07,.09),vec3(.32,.34,.36),n2(p.xy*5.)); if(max(abs(p.x-.9)/.5,abs(p.y-1.55)/.38)>.9) a=vec3(.35,.22,.08); } }
  else if(id==4){ a=wall; if(abs(p.z+1.2)<.5&&abs(p.y-1.5)<.5) a=mix(vec3(.30,.13,.07),vec3(.09,.14,.2),n2(p.zy*4.)); }
  else if(id==5){ float k=floor(p.x*7.); a=mix(vec3(.16,.085,.042),vec3(.27,.155,.08),h1(vec2(k,floor(p.z*.8+h1(vec2(k,1.))*5.))))*(.75+.5*n2(vec2(p.x*60.,p.z*3.))); gl=.35; vec2 z=(p.xz-vec2(0.,-.9))/vec2(1.75,1.25); if(max(abs(z.x),abs(z.y))<1.){ gl=0.; float w=step(.86,max(abs(z.x),abs(z.y))); a=mix(vec3(.24,.028,.030),vec3(.42,.35,.26),w); if(w<.5){ vec2 k=abs(fract(p.xz*vec2(2.2,2.2))-.5); a=mix(a,vec3(.40,.33,.24),step(abs(k.x+k.y-.34),.03)*.8); } } }
  else if(id==6) a=vec3(.46,.42,.36);
  else if(id==7){ vec2 b=vec2(p.x*7.,p.y*17.); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); a=mix(vec3(.30,.27,.24),mix(vec3(.17,.075,.052),vec3(.25,.13,.09),h1(floor(b))),step(.09,min(f.x*2.,f.y))); vec2 f2=p.xy-vec2(-.78,.42); if(n.z>.5&&abs(f2.x)<.36&&abs(f2.y)<.34){ a=vec3(.01); MK.r=1.; float fl=0.; for(int i=0;i<5;i++){ float x=f2.x+.22-float(i)*.11; float hh=.16+.22*h1(vec2(i,4.)); float y=(f2.y+.27)/hh; fl+=smoothstep(.075*(1.-y),.0,abs(x+.03*sin(y*6.+float(i))))*step(0.,y)*step(y,1.); } e=fire*(vec3(1.,.38,.07)*fl*2.2+vec3(1.,.16,.02)*.55*smoothstep(-.18,-.3,f2.y)); }
     vec2 pc=p.xy-vec2(-.78,1.78); if(n.z>.5&&abs(pc.x)<.38&&abs(pc.y)<.28){ a=max(abs(pc.x)/.38,abs(pc.y)/.28)>.88?vec3(.42,.27,.09):mix(vec3(.13,.18,.24),vec3(.5,.5,.46),smoothstep(-.1,.2,pc.y+.12*n2(pc*9.))); } }
  else if(id==8) a=vec3(.12,.062,.03); else if(id==9) a=vec3(.12);
  else if(id==10){ vec3 t=p-TR; a=mix(vec3(.018,.055,.026),vec3(.045,.10,.045),n2(vec2(atan(t.z,t.x)*30.,t.y*60.))); vec2 c=vec2(atan(t.z,t.x)*8.,t.y*13.); vec2 i=floor(c),f=fract(c)-.5-(h2(i)-.5)*.5; float k=h1(i+9.); float rad=length(f*vec2(max(.15,length(t.xz))*1.9,1.)); if(k>.42){ MK.g=smoothstep(.24,.15,rad); MK.a=MK.g*h1(i+2.7); } if(k>.42) e=fairy*vec3(1.,.56,.20)*smoothstep(.17,.09,rad)*(.6+.8*h1(i)); else if(k<.13&&rad<.42) a=k<.07?vec3(.42,.02,.025):vec3(.5,.33,.1); }
  else if(id==11) a=mix(vec3(.45,.03,.03),vec3(.6,.45,.2),step(abs(p.x-.62),.02)); else if(id==12) a=mix(vec3(.55,.5,.42),vec3(.5,.03,.03),step(abs(p.x-1.32),.025)); else if(id==13) a=mix(vec3(.05,.13,.10),vec3(.6,.42,.15),step(abs(p.x-.98),.018));
  else if(id==14) a=vec3(.2,.13,.05); else if(id==15){ a=vec3(.6,.5,.38); e=lamp*vec3(1.,.62,.30)*.42; } else if(id==16) e=fairy*vec3(1.,.75,.4)*.6; else if(id==17){ a=vec3(.14,.075,.045); } else if(id==18){ a=vec3(.42,.37,.30); e=win*.028; } else if(id==19){ a=vec3(.7,.62,.5); if(p.y>1.42) e=vec3(1.,.6,.25)*fairy*1.6; }
  if(id==8&&abs(p.z+2.62)<.09&&abs(p.x+.78)<.8&&p.y>1.12){ vec2 c=vec2(p.x*17.,p.y*17.); float k=h1(floor(c)); a=vec3(.02,.06,.03); MK.g=step(.45,k)*smoothstep(.36,.28,length(fract(c)-.5)); MK.a=MK.g*h1(floor(c)+4.4); e=fairy*vec3(1.,.55,.2)*step(.45,k)*smoothstep(.3,.18,length(fract(c)-.5)); }
}
float ao(vec3 p,vec3 n){ float s=0.,w=1.; for(int i=1;i<=6;i++){ float d=.05*float(i*i)*.6; s+=w*max(0.,d-map(p+n*d))/d; w*=.72; } return clamp(1.-s*.42,0.,1.); }
float vis(vec3 p,vec3 l,float m){ float t=.05,r=1.; for(int i=0;i<40;i++){ float d=map(p+l*t); r=min(r,10.*d/t); t+=clamp(d,.02,.35); if(r<.01||t>m) break; } return clamp(r,0.,1.); }
vec3 pt(vec3 p,vec3 n,vec3 q,vec3 c,float sh){ vec3 l=q-p; float d2=dot(l,l)+.03; float d=sqrt(d2); l/=d; float k=max(dot(n,l),0.)/d2; if(k*max(c.x,max(c.y,c.z))<1e-5) return vec3(0); return c*k*mix(1.,vis(p+n*.02,l,d-.35),sh); }
vec3 light(vec3 p,vec3 n){ vec3 s=amb*ao(p,n)*3.1416*(1.+.35*n.y);
  for(int w=0;w<2;w++){ float z0=w==0?-.34:-2.4,zl=w==0?1.72:1.22; for(int i=0;i<4;i++){ vec3 q=vec3(-2.55,1.0+float(i/2)*.9,z0+zl*(.25+.5*float(i-2*(i/2)))); vec3 l=q-p; float d2=dot(l,l)+.05; l/=sqrt(d2); float k=max(dot(n,l),0.)*max(-l.x,0.)/d2*zl*1.58/4.; if(k>1e-4) s+=win*k*vis(p+n*.02,l,sqrt(d2)-.3); } }
  s+=pt(p,n,LP+vec3(0,1.55,0),lamp*vec3(1.,.62,.32)*.40,0.)+pt(p,n,vec3(-.78,.45,-2.35),fire*vec3(1.,.36,.09)*.33,1.);
  for(int i=0;i<3;i++) s+=pt(p,n,TR+vec3(-.25,.6+.6*float(i),.72-.2*float(i)),fairy*vec3(1.,.56,.22)*.011,0.); return s; }
vec3 shade(vec3 ro,vec3 rd,bool rfl,out vec3 hp,out vec3 hn,out float g){ float t=0.; for(int i=0;i<170;i++){ float d=map(ro+rd*t); if(d<.0012) break; t+=d*.9; } vec3 p=ro+rd*t; map(p); int id=ID; vec2 e=vec2(.0015,0.); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); vec3 a,em; mat(p,n,rd,id,a,em,g); hp=p; hn=n; return a/3.1416*light(p,n)+em; }
#ifdef MASK
void main(){ vec4 s=vec4(0); for(int k=0;k<4;k++){ vec2 q=u+(vec2(float(k-2*(k/2)),float(k/2))-.5)*.5/vec2(${W}.,${H}.); float ph=(q.x-.5)*6.2831853,th=(q.y-.5)*3.14159265; vec3 rd=vec3(cos(ph)*cos(th),sin(th),sin(ph)*cos(th)),ro=vec3(0.,1.02,0.); float t=0.; for(int i=0;i<170;i++){ float d=map(ro+rd*t); if(d<.0012) break; t+=d*.9; } vec3 p=ro+rd*t; map(p); int id=ID; vec2 e=vec2(.0015,0.); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); vec3 a,em; float g; MK=vec4(0.); mat(p,n,rd,id,a,em,g); s+=MK; } gl_FragColor=s/4.; }
#else
void main(){ vec3 s=vec3(0); for(int k=0;k<AA;k++){ vec2 q=u+(vec2(float(k-2*(k/2)),float(k/2))-.5)*.5/vec2(${W}.,${H}.); float ph=(q.x-.5)*6.2831853,th=(q.y-.5)*3.14159265; vec3 rd=vec3(cos(ph)*cos(th),sin(th),sin(ph)*cos(th)),ro=vec3(0.,1.02,0.),p,n; float g; vec3 c=shade(ro,rd,false,p,n,g);
  if(g>0.){ vec3 p2,n2_; float g2; float F=.04+.5*pow(1.-max(dot(n,-rd),0.),4.); c+=F*g*2.*shade(p+n*.01,reflect(rd,n),true,p2,n2_,g2); } s+=c; } gl_FragColor=vec4(s/float(AA),1.); }
#endif`;

export function roomLight(R, mood, compact) {
  const W = compact ? 1024 : 2048, H = W / 2;
  if (cache[mood]) return cache[mood];
  const m = MOOD[mood], rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false }), q = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { AA: compact ? 1 : 4 }, depthTest: false, uniforms: { win: { value: new THREE.Vector3(...m.win) }, amb: { value: new THREE.Vector3(...m.amb) }, lamp: { value: m.lamp }, fire: { value: m.fire }, fairy: { value: m.fairy }, sky: { value: m.sky } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG }));
  const N = 8, ac = R.autoClear; R.autoClear = false; rt.scissorTest = true; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { rt.scissor.set(i * W / N, j * H / N, W / N, H / N); R.setRenderTarget(rt); q.render(R); R.getContext().flush(); }
  const px = new Float32Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); R.setRenderTarget(null); R.autoClear = ac; rt.dispose(); q.material.dispose();
  const hf = new Uint16Array(px.length); let avg = [0, 0, 0], wt = 0; for (let i = 0; i < px.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(Math.min(px[i], 6e4));
  for (let y = H / 2; y < H; y += 4) for (let x = 0; x < W; x += 4) { const a = (y / H - .5) * Math.PI, w = Math.cos(a) * Math.sin(a), k = (y * W + x) * 4; for (let c = 0; c < 3; c++) avg[c] += px[k + c] * w; wt += w; }
  const t = new THREE.DataTexture(hf, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true;
  t.userData.up = new THREE.Color(...avg.map(v => v / wt)); return cache[mood] = t;
}

export function roomMask(R, compact) {
  const W = compact ? 1024 : 2048, H = W / 2;
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), one = { value: 1 }, v = { value: new THREE.Vector3(1, 1, 1) }, q = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { AA: 4, MASK: 1 }, depthTest: false, blending: THREE.NoBlending, uniforms: { win: v, amb: v, lamp: one, fire: one, fairy: one, sky: one }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG }));
  R.setRenderTarget(rt); q.render(R); R.setRenderTarget(null); q.material.dispose(); return rt.texture;
}
