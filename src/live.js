// Brings the computed room to life: moving fire, snowfall outside the windows, twinkling bulbs.
// Only those areas change; a mask made together with the room says where they are.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { NOISE } from './surfaces.js';
import { roomMask, MOOD } from './room.js';
export function buildLive(R, compact) {
  const W = compact ? 1024 : 1536, H = W / 2;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping });
  const u = { tB: { value: null }, tM: { value: roomMask(R, compact) }, t: { value: 0 }, win: { value: new THREE.Vector3() }, fire: { value: 1 }, night: { value: 0 } };
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, uniforms: u, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: NOISE + `
    uniform sampler2D tB,tM; uniform float t,fire,night; uniform vec3 win; varying vec2 u; const vec2 B=vec2(4096.);
    void main(){ vec3 c=textureLod(tB,u,0.).rgb; vec4 m=textureLod(tM,u,0.); float ph=(u.x-.5)*6.2831853,th=(u.y-.5)*3.14159265; vec3 rd=vec3(cos(ph)*cos(th),sin(th),sin(ph)*cos(th)),ro=vec3(0.,1.02,0.);
      float fl=vn(vec2(t*4.5,3.),B)*.65+vn(vec2(t*11.,9.),B)*.35-.5;                                  // the fire's restlessness
      vec3 fd=normalize(vec3(-.78,-.62,-2.79)); c*=1.+.75*fl*exp(-(1.-dot(rd,fd))*16.)*min(1.,fire*.3)*(1.-m.b)*(1.-m.g);
      if(m.r>.01){ vec2 f=(ro+rd*(-2.79/rd.z)).xy-vec2(-.78,.42); vec2 p=vec2(f.x*5.,(f.y+.3)*3.4); float n=vn(vec2(p.x*1.6+30.,p.y*1.5-t*2.6),B)*.6+vn(vec2(p.x*3.6+70.,p.y*3.-t*4.6),B)*.4; float x=f.x+(n-.5)*.16*p.y; float hgt=.55+.55*vn(vec2(f.x*9.+50.,t*1.3),B);
        float body=smoothstep(.34,.12,abs(x))*(hgt*2.15-p.y)*.75+(n-.5)*1.25; float k=smoothstep(.0,.75,body); vec3 fc=mix(vec3(1.,.13,.012),vec3(1.,.55,.13),smoothstep(.2,.95,k))*k*k*2.6; fc+=vec3(1.,.20,.04)*.07*(1.+fl)*smoothstep(.36,-.2,f.y); fc+=vec3(1.,.17,.02)*.5*smoothstep(-.18,-.31,f.y)*(.7+.6*vn(vec2(f.x*26.+20.,t*1.7),B));
        vec2 sp=vec2(f.x*13.+40.,f.y*7.-t*2.4+90.); vec2 si=floor(sp); if(h1(si)>.90) fc+=vec3(1.,.42,.1)*2.*smoothstep(.16,.0,length(fract(sp)-.5-(h2(si)-.5)*.5))*smoothstep(.34,.0,f.y); c=mix(c,fc*fire*(1.+.5*fl),m.r); }
      if(m.g>.01){ float s=clamp(m.a/m.g,0.,1.),w=.5+.5*sin(t*(1.1+3.4*s)+s*80.); float tw=mix(1.,.12+1.1*w*w,smoothstep(.25,.4,s)); tw*=1.-.75*step(.93,vn(vec2(t*7.+s*300.,s*40.),B)); c*=mix(1.,tw,m.g); }
      if(m.b>.01&&rd.x<-.05){ float s=0.; for(int i=0;i<5;i++){ float d=3.0+float(i)*1.15; vec3 p=ro+rd*(-d/rd.x); float g=3.4-.12*float(i); vec2 v=vec2(p.z*g+.35*sin(t*.5+float(i)*2.+p.y)+t*.22+float(i)*17.+200.,p.y*g+t*(1.55-.10*float(i))+200.); vec2 id=floor(v),o=fract(v)-.5-(h2(id+float(i)*31.)-.5)*.6; float r=.07+.10*h1(id+5.); s=max(s,step(.38,h1(id+float(i)*7.))*smoothstep(r,r*.35,length(o))*(1.-.09*float(i))); }
        vec3 snow=win*mix(1.25,2.6,night)+vec3(.05,.045,.04)*night; snow=mix(win*2.1,snow,night); c=mix(c,snow,s*.85*m.b); }
      gl_FragColor=vec4(c,1.); }` }));
  // backdrop: always at infinity, never in the depth buffer, so the lens blurs it fully
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { tE: { value: rt.texture }, tM: u.tM, night: u.night }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', fragmentShader: 'uniform sampler2D tE,tM; uniform float night; varying vec3 d; void main(){ vec3 r=normalize(d); vec2 q=vec2(atan(r.z,r.x)/6.2831853+.5,asin(clamp(r.y,-1.,1.))/3.14159265+.5); gl_FragColor=vec4(textureLod(tE,q,0.).rgb*mix(1.,.030,textureLod(tM,q,0.).b*(1.-night)),1.); }' }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  let odd = false; return { dome, texture: rt.texture,
    mood(m, base) { u.tB.value = base; odd = true; const k = MOOD[m]; u.win.value.set(...k.win); u.fire.value = k.fire; u.night.value = m === 'day' ? 0 : 1; },
    update(t, force) { odd = !odd; if (odd && !force) return; u.t.value = t; const old = R.getRenderTarget(); R.setRenderTarget(rt); q.render(R); R.setRenderTarget(old); },
    // Photo mode lights the scene with this very moment
    snapshot() { const px = new Uint16Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; } };
}
