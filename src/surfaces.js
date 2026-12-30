// Every material is computed here: a small GLSL function describes colour, height, roughness and
// glow for each surface, and is baked once into colour / normal / roughness / emissive maps.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const NOISE = `
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+71.7)); }
float vn(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per),b=mod(i+1.,per); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fbm(vec2 uv,vec2 fr){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(uv*fr+float(i)*17.,fr); fr*=2.; a*=.5; } return s; }
vec3 vor(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); float d=length(g+.15+.7*h2(c)-f); if(d<a){b=a;a=d;id=c;}else if(d<b)b=d; } return vec3(a,b,h1(id+3.1)); }
float rect(vec2 p,vec2 c,vec2 b){ vec2 d=abs(p-c)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }`;

let R, lowMemory;
export function setRenderer(renderer, compact) {
  R = renderer;
  lowMemory = compact;
}
export function bake(body, { size = 1024, strength = 1, emissive = false, repeat = [1, 1], uniforms = {}, h = size, keep = false } = {}) {
  if (lowMemory && size >= 512) {
    size = Math.ceil(size / 2);
    h = Math.ceil(h / 2);
  }
  const w = size, rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }), u = { mode: { value: 0 }, ...uniforms };
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float; uniform int mode; varying vec2 u; ${NOISE}
    ${body}
    vec3 enc(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
    float H(vec2 p){ vec3 c=vec3(.5),e=vec3(0); float h=0.,r=.5,m=0.; surf(fract(p),c,h,r,m,e); return h; }
    void main(){ vec3 c=vec3(.5),e=vec3(0); float h=0.,r=.5,m=0.; surf(u,c,h,r,m,e);
      if(mode==0) gl_FragColor=vec4(enc(c),1.); else if(mode==2) gl_FragColor=vec4(1.,r,m,1.); else if(mode==3) gl_FragColor=vec4(enc(e),1.);
      else { vec2 d=vec2(1./${w}.,1./${h}.); vec2 g=vec2(H(u+vec2(d.x,0.))-H(u-vec2(d.x,0.)),H(u+vec2(0.,d.y))-H(u-vec2(0.,d.y)))*${(strength * 8).toFixed(3)}; gl_FragColor=vec4(normalize(vec3(-g,1.))*.5+.5,1.); } }` }));
  const out = {}; for (const [i, k] of ['map', 'normalMap', 'roughnessMap', 'emissiveMap'].entries()) {
    if (k === 'emissiveMap' && !emissive) continue; u.mode.value = i; R.setRenderTarget(rt); q.render(R); const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const t = new THREE.DataTexture(px, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.repeat.set(...repeat); if (i === 0 || i === 3) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; if (!keep) t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; out[k] = t;
  }
  out.metalnessMap = out.roughnessMap; R.setRenderTarget(null); rt.dispose(); q.material.dispose(); return out;
}

const sig = 'void surf(vec2 u,inout vec3 c,inout float h,inout float r,inout float m,inout vec3 e)';
const GRAIN = `
  // sawn timber: growth rings cut by the plank, pores, and slow colour drift
  vec4 timber(vec2 p,vec2 per,float seed){ float w=fbm(p/per+seed,vec2(1.,3.))*.62+fbm(p/per+seed*3.,vec2(2.,22.))*.16; float rg=fract((p.y*1.15+w*1.5+seed*5.)*4.6); float ring=smoothstep(0.,.75,rg)*smoothstep(1.,.86,rg);
    float fib=fbm(p/per+seed,vec2(10.,340.)); float pore=smoothstep(.60,.74,vn(p/per*vec2(46.,620.),vec2(46.,620.)))*smoothstep(.2,.9,ring); return vec4(ring,fib,pore,fbm(p/per+seed*7.,vec2(3.,4.))); }`;

export const SURF = {
  table: GRAIN + sig + `{ float n=4.,k=floor(u.y*n),fy=fract(u.y*n); vec4 t=timber(vec2(u.x+h1(vec2(k,2.)),u.y)*vec2(3.,6.),vec2(3.,6.),k*1.37+.4); float tone=h1(vec2(k,9.));
     c=mix(vec3(.185,.090,.043),vec3(.085,.036,.017),t.x*.6); c*=.55+.9*t.y; c*=mix(1.,.45,t.z); c*=mix(.78,1.22,tone)*(.75+.5*t.w); float gap=min(fy,1.-fy)/n; float g=smoothstep(.0,.0022,gap); c*=mix(.12,1.,g);
     float scr=smoothstep(.72,.8,vn(u*vec2(7.,900.)+vec2(u.y*40.,0.),vec2(7.,900.)))*smoothstep(.55,.75,vn(u*vec2(9.,14.),vec2(9.,14.)));
     h=.05*g-.010*t.z-.0008*t.x+.002*t.y-.003*scr; r=.30+.16*t.w+.16*t.z+.10*scr+.10*fbm(u,vec2(9.)); m=0.; }`,
  walnut: GRAIN + sig + `{ vec4 t=timber(u*vec2(9.,1.6),vec2(9.,1.6),.31); c=mix(vec3(.155,.066,.030),vec3(.052,.020,.010),t.x*.8); c*=.7+.6*t.y; c*=mix(1.,.5,t.z)*(.7+.6*t.w); h=-.01*t.z+.003*t.y; r=.26+.1*t.w+.14*t.z; }`,
  brass: sig + `{ float s=fbm(u,vec2(6.,420.)); float a=fbm(u,vec2(14.)); float sc=smoothstep(.76,.8,vn(vec2(u.x*30.+u.y*9.,u.y*700.),vec2(1e4))); c=mix(vec3(.82,.57,.25),vec3(.60,.37,.15),smoothstep(.45,.75,a)*.6); h=s*.004-sc*.004; r=.17+.16*s*a*2.+.18*smoothstep(.5,.72,a)+.1*sc; m=1.; }`,
  snow: sig + `{ float a=fbm(u,vec2(9.)),b=fbm(u,vec2(70.)); vec3 v=vor(u*150.,vec2(150.)); vec3 w=vor(u*64.,vec2(64.)); c=vec3(.90,.925,.95)*(.94+.08*b); h=.055*a+.016*b+.007*(1.-v.x)*v.z+.010*(1.-w.x)*w.z; r=.62+.3*v.z; }`,
  paint: sig + `{ float a=fbm(u,vec2(5.)),b=fbm(u,vec2(60.)); c=vec3(1.)*(.80+.26*a)*(.93+.12*b); h=.006*b+.006*a; r=.52+.35*a; }`,
  copper: sig + `{ float a=fbm(u,vec2(4.,9.)),b=fbm(u,vec2(30.,6.)); c=mix(vec3(1.),vec3(.62,.5,.36),smoothstep(.55,.8,b))*(.7+.5*a); h=.02*b; r=.7; }`,
  // stockinette stitches: each stitch is two leaning strands with plied yarn and stray fibres
  knit: `uniform sampler2D pat;` + sig + `{ vec2 g=u*vec2(20.,25.); float S=0.; vec2 best=vec2(0); float ply=0.;
     for(int dy=-1;dy<=1;dy++) for(int dx=-1;dx<=1;dx++){ vec2 i=floor(g)+vec2(dx,dy); vec2 f=g-i; for(int s=0;s<2;s++){ float sg=s==0?-1.:1.; vec2 q=f-vec2(.5+sg*.235,.62); float a=sg*.42; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; float d=length(q/vec2(.255,.74)); float hh=sqrt(max(0.,1.-d*d))-(f.y)*.10; if(d<1.&&hh>S){ S=hh; best=i; ply=.5+.5*sin((q.y*1.5+sg*q.x*3.2)*17.); } } }
     best=vec2(mod(best.x,20.),clamp(best.y,0.,24.)); float on=texture2D(pat,(best+.5)/vec2(20.,25.)).r; float fz=fbm(u,vec2(90.)),f2=fbm(u,vec2(320.,260.)); c=mix(vec3(.36,.020,.024),vec3(.80,.74,.63),step(.5,on)); c*=(.30+.80*pow(S,.7))*(.80+.32*ply)*(.72+.55*f2); h=S*.11+ply*.013*S+f2*.016; r=.95; }`,
  plaque: `uniform sampler2D txt;` + sig + `{ float t=0.; for(int i=0;i<16;i++){ float a=float(i)*2.4,q=sqrt((float(i)+.5)/16.)*.0022; t+=texture2D(txt,u+vec2(cos(a)*.34,sin(a))*q).r/16.; } float s=fbm(u,vec2(5.,460.)),a=fbm(u,vec2(9.,5.)); c=mix(vec3(.80,.56,.26),vec3(.60,.38,.16),smoothstep(.45,.75,a)*.7); c=mix(c,vec3(.035,.022,.012),smoothstep(.45,.8,t)); h=-t*.05+s*.003; r=mix(.24+.22*s+.14*a,.8,t); m=1.-t; }`,
  water: sig + `{ h=.030*fbm(u,vec2(9.,13.))+.012*fbm(u+.3,vec2(31.,41.)); c=vec3(.010,.022,.028); r=.045; }`,
  wax: sig + `{ float a=fbm(u,vec2(5.)); c=vec3(.82,.74,.60)*(.92+.14*a); h=.02*a; r=.42; }`,
};

// Facades: 8 x 8 window cells. KIND picks the architecture.
const FAC = K => `
  ${sig}{ vec2 g=u*8.,i=floor(g),f=fract(g); float q=h1(i+${K}.7),q2=h1(i+31.3); vec3 glass=vec3(.018,.024,.030), warm=mix(vec3(1.,.40,.09),vec3(1.,.55,.20),q2); float lit=step(1.-LIT,q);
    float mo=fbm(u,vec2(5.)),fi=fbm(u,vec2(120.)); vec2 wc=vec2(.5,.48),wb=vec2(.2,.29); r=.86; c=vec3(.84)+.22*(mo-.5)+.12*(fi-.5); h=.5+.012*fi+.02*mo;
    #if KIND==1 // brick with tall slits
      wb=vec2(.13,.41); vec2 b=vec2(u.x*26.,u.y*72.); b.x+=.5*mod(floor(b.y),2.); vec2 bi=mod(floor(b),vec2(26.,72.)),bf=fract(b); float mt=min(min(bf.x,1.-bf.x)*2.8,min(bf.y,1.-bf.y)); float br=smoothstep(.06,.17,mt); c=vec3(.62+.62*h1(bi)*h1(bi+5.)+.18*(fi-.5))*mix(vec3(1.),vec3(1.05,.86,.8),h1(bi+9.)); c=mix(vec3(.72,.86,.98)*.62,c,br); h=.40+.07*br+.03*fi; r=.92;
    #elif KIND==2 // office grid
      wb=vec2(.40,.36);
    #elif KIND==3 // ribbon windows
      wb=vec2(.52,.30);
    #elif KIND==4 // curtain wall
      wb=vec2(.465,.455); r=.4;
    #elif KIND==5||KIND==7 // fortress masonry
      wb=vec2(.13,.2);
      #if KIND==7
        wb=vec2(-1.);
      #endif
      lit*=step(.35,h1(i+3.)); vec2 b=vec2(u.x*18.,u.y*30.); b.x+=h1(vec2(floor(b.y),1.))*3.; vec2 bi=vec2(mod(floor(b.x),18.),floor(b.y)),bf=fract(b); float mt=min(min(bf.x,1.-bf.x)*1.7,min(bf.y,1.-bf.y)); float br=smoothstep(.02,.2,mt+.05*(fi-.5)); c=vec3(.70+.42*h1(bi)+.3*(fi-.5))*mix(vec3(1.),vec3(.95,.86,.78),h1(bi+4.)); c*=mix(.55,1.,br); h=.38+.12*br*(.6+.4*h1(bi+2.))+.05*fi;
    #elif KIND==6 // lit foyer
      wb=vec2(.485,.5); lit=1.; warm=vec3(1.,.55,.22)*(.75+.25*q2);
    #endif
    float d=rect(f,wc,wb);
    #if KIND==0
      float fr=smoothstep(.055,.045,d); c=mix(c,vec3(.95),fr); h=mix(h,.62,fr); float si=smoothstep(.012,.0,rect(f,vec2(.5,.145),vec2(.29,.022))); c=mix(c,vec3(.92),si); h=mix(h,.80,si); c*=1.-.28*smoothstep(.12,.0,.12-f.y)*step(f.y,.12)*step(abs(f.x-.5),.26)*(.5+fi);
      float co=smoothstep(.02,.0,abs(f.y-.015)); c=mix(c,vec3(.93),co*.7); h=mix(h,.57,co);
    #elif KIND==1
      float si=smoothstep(.014,.0,rect(f,vec2(.5,.045),vec2(.17,.02))); c=mix(c,vec3(1.35,1.5,1.6),si*.8); h=mix(h,.62,si);
    #endif
    float gl=smoothstep(.004,-.008,d);
    if(gl>0.){ vec2 p=(f-wc)/wb; float mu=0.;
      #if KIND==0
        mu=max(smoothstep(.12,.08,abs(p.x)),max(smoothstep(.075,.045,abs(p.y-.30)),smoothstep(.075,.045,abs(p.y+.34)))); mu=max(mu,smoothstep(.84,.88,max(abs(p.x),abs(p.y)*1.03)));
      #elif KIND==1
        mu=max(smoothstep(.14,.08,abs(p.x)),smoothstep(.93,.96,max(abs(p.x)*.9,abs(p.y))));  mu=max(mu,smoothstep(.10,.06,abs(fract(p.y*2.5)-.5)*.4));
      #elif KIND==5
        mu=max(smoothstep(.16,.1,abs(p.x)),smoothstep(.12,.07,abs(p.y)));
      #elif KIND==6
        mu=smoothstep(.96,.975,abs(p.x));
      #else
        mu=max(smoothstep(.05,.03,abs(p.x)),smoothstep(.95,.98,max(abs(p.x)*float(KIND!=3),abs(p.y))));
      #endif
      vec3 fc=(KIND==0||KIND==5)?vec3(.86):vec3(.12); c=mix(c,mix(glass,fc,mu),gl); h=mix(h,mix(.30,.42,mu),gl); r=mix(r,mix(.07+.05*fi,.6,mu),gl);
      float cur=(KIND==0)?mix(1.,.5,step(.42+.3*q2,abs(p.x))*step(.4,h1(i+8.)))*(.8+.2*sin(p.x*40.)):1.; float fall=.55+.45*exp(-dot(p-vec2(.2*(q2-.5),.35),p-vec2(0.,.35))*.9); if(KIND==2||KIND==3) fall*=.65+.35*step(.2,fract(p.x*1.5+q));
      e=warm*(lit*fall*cur*(.62+.38*h1(i+77.))+.012)*(1.-mu)*gl; }
  }`;
export const facade = (k, lit, o = {}) => bake(`#define KIND ${k}\n#define LIT ${lit.toFixed(2)}\n` + FAC(k), { emissive: true, strength: 1.1, ...o });
