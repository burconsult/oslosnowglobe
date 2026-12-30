// The object on the table: turned walnut base, knitted band, brass, candles and a cut sprig,
// plus the optics of a real water-filled glass ball.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvas, rnd, mix } from './kit.js';
import { bake, SURF, NOISE } from './surfaces.js';
import { sprig } from './trees.js';
import { R, G } from './terrain.js';
import { IOR } from './refract.js';

export const TABLE = -4.62;
export const DESK = { x: 34, z0: -27, z1: 15 };
// Selburose, the eight-petalled star of Norwegian mittens
import { ROSE } from './rose.js';
const pattern = () => { const d = new Uint8Array(20 * 25 * 4); for (let y = 0; y < 25; y++) for (let x = 0; x < 20; x++) { let on = false; const ry = y - 5; if (y === 1 || y === 23) on = x % 2 === 0; else if (y === 2 || y === 22) on = true; else if (ry >= 0 && ry < 15 && x < 15) on = ROSE[ry < 8 ? ry : 14 - ry][x] === '#'; else if (x >= 15 && ry >= 0 && ry < 15) on = Math.abs(x - 17) + Math.abs((ry % 5) - 2) === 2 || (x === 17 && ry % 5 === 2); d.fill(on ? 255 : 0, (y * 20 + x) * 4, (y * 20 + x) * 4 + 4); } const t = new THREE.DataTexture(d, 20, 25); t.needsUpdate = true; return t; };
const smoothProfile = (pts, n = 5) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(pts.length * n).map(p => new THREE.Vector2(p.x, p.y));

export function buildBase() {
  const g = new THREE.Group(), M = (s, o, extra) => new THREE.MeshStandardMaterial({ ...bake(s, o), ...extra });
  const walnut = M(SURF.walnut, { size: 1024, repeat: [4, 1], strength: 1 }), brass = M(SURF.brass, { repeat: [6, 1], strength: 1 }), knit = M(SURF.knit, { repeat: [28, 1], strength: 1.6, uniforms: { pat: { value: pattern() } } }); walnut.metalness = 0; knit.metalness = 0; brass.metalness = 1;
  const L = (pts, m, n) => { if (pts[0][1] > pts.at(-1)[1]) pts.reverse(); const o = new THREE.Mesh(new THREE.LatheGeometry(n === 0 ? pts.map(p => new THREE.Vector2(...p)) : smoothProfile(pts), 220), m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  L([[4.34, -2.44], [4.40, -2.30], [4.52, -2.24], [4.66, -2.26], [4.76, -2.37], [4.77, -2.50], [4.70, -2.60], [4.62, -2.64]], brass);
  L([[4.55, -2.62], [4.80, -2.66], [4.92, -2.74], [4.94, -2.83], [4.86, -2.91], [4.74, -2.93]], walnut);
  L([[4.72, -3.98], [4.80, -3.94], [4.835, -3.86], [4.84, -3.4], [4.835, -2.98], [4.80, -2.91], [4.72, -2.87]], knit);
  L([[4.74, -3.90], [4.96, -3.93], [5.08, -4.00], [5.12, -4.09], [5.10, -4.17], [5.16, -4.23], [5.30, -4.29], [5.38, -4.40], [5.38, -4.52], [5.32, -4.60], [5.2, TABLE], [4.6, TABLE]], walnut);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(R * .993, 128, 24, 0, Math.PI * 2, 2.022, .5), new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: .25, side: THREE.DoubleSide })); g.add(bowl); g.userData.bowl = bowl;
  // engraved plaque, bent around the base and held by four screws
  const txt = new THREE.CanvasTexture(canvas(2048, 660, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 7; c.strokeRect(46, 46, W - 92, H - 92); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 290px "Futura","Avenir Next","Segoe UI",sans-serif'; c.letterSpacing = '110px'; c.fillText('OSLO', W / 2 + 55, 240); c.font = '600 138px "Futura","Avenir Next","Segoe UI",sans-serif'; c.letterSpacing = '14px'; c.fillText('59°54′N  10°45′E', W / 2 + 7, 486); }));
  const pm = M(SURF.plaque, { size: 2048, strength: 1.4, uniforms: { txt: { value: txt } } }); pm.metalness = .56; pm.emissiveMap = pm.map; pm.emissive.setRGB(.061, .043, .038); const a = .5, pr = 4.90, h = .86;
  const dense = new THREE.PlaneGeometry(a * pr, h, 64, 8), bend = geo => { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const t = q.getX(i) / pr, r = pr + q.getZ(i); q.setXYZ(i, Math.sin(t) * r, q.getY(i), Math.cos(t) * r); } geo.computeVertexNormals(); return geo; };
  const face = new THREE.Mesh(bend(dense.translate(0, 0, .035)), pm), edge = new THREE.Mesh(bend(new THREE.BoxGeometry(a * pr + .05, h + .05, .06, 64, 1, 1).translate(0, 0, -.004)), brass); for (const m of [face, edge]) { m.position.y = -3.42; m.castShadow = m.receiveShadow = true; g.add(m); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const t = x * (a / 2 - .035), s = new THREE.Mesh(new THREE.SphereGeometry(.036, 20, 10).scale(1, 1, .5), brass); s.position.set(Math.sin(t) * (pr + .036), -3.42 + y * (h / 2 - .115), Math.cos(t) * (pr + .036)); s.rotation.y = t; g.add(s); }
  return g;
}

export function buildDesk() {
  const g = new THREE.Group(), T = bake(SURF.table, { size: 2048, strength: .8 }), wood = new THREE.MeshStandardMaterial({ ...T, metalness: 0 });
  const top = new RoundedBoxGeometry(DESK.x * 2, 1.6, DESK.z1 - DESK.z0, 3, .3), n = top.attributes.normal, q = top.attributes.position, u = top.attributes.uv; for (let i = 0; i < u.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); u.setXY(i, x / 26 + .13, (Math.abs(n.getY(i)) > .5 ? z : z + y) / 26 + .07); }
  const desk = new THREE.Mesh(top, wood); desk.position.set(0, TABLE - .8, (DESK.z0 + DESK.z1) / 2); desk.receiveShadow = true; g.add(desk);
  const S = (geo, m, x, y, z, k = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.setScalar(k); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const br = new THREE.MeshStandardMaterial({ ...bake(SURF.brass, { size: 512, repeat: [2, 1] }), metalness: 1 }), wax = new THREE.MeshStandardMaterial({ ...bake(SURF.wax, { size: 512, strength: 1.5 }), metalness: 0, emissive: 0xff8a3c, emissiveIntensity: .02 });
  const flame = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa040, emissiveIntensity: 5 }); flame.castShadow = false; /* the flame must not shade its own light */ const lights = [], flames = [];
  // brass candlesticks
  for (const [x, z, h, c] of [[-10.6, -9.5, 5.2, 4.6], [-14.6, -13.5, 3.4, 5.6], [12.6, -12.5, 4.3, 3.6]]) {
    const hold = smoothProfile([[0, 0], [2.0, 0], [2.1, .12], [1.9, .3], [1.1, .5], [.5, .8], [.34, 1.2], [.52, 1.5], [.34, 1.8], [.26, h * .55], [.40, h * .72], [.28, h * .8], [.5, h * .9], [.95, h * .94], [1.0, h], [.62, h * 1.0], [.56, h * .97]], 6); S(new THREE.LatheGeometry(hold, 64), br, x, TABLE, z);
    S(new THREE.LatheGeometry(smoothProfile([[.44, 0], [.45, c * .5], [.45, c * .93], [.42, c], [.34, c + .02], [.24, c - .1], [0, c - .13]], 5), 48), wax, x, TABLE + h, z); S(new THREE.CylinderGeometry(.03, .035, .32, 8), new THREE.MeshStandardMaterial({ color: 0x0c0907 }), x, TABLE + h + c, z);
    const f = S(new THREE.LatheGeometry(smoothProfile([[0, 0], [.13, .12], [.185, .34], [.13, .68], [.05, 1.0], [0, 1.22]], 6), 24), flame, x, TABLE + h + c + .06, z); f.castShadow = false; f.userData.flame = true; flames.push(f);
    const l = new THREE.PointLight(0xff9440, 1, 60, 2); l.position.set(x, TABLE + h + c + .6, z); g.add(l); lights.push(l);
  }
  // sprigs, berries and two glass baubles
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .42 }), berry = new THREE.MeshPhysicalMaterial({ color: 0x7a0508, roughness: .22, clearcoat: 1, clearcoatRoughness: .08 });
  for (const [x, z, r, k] of [[-5.6, 6.4, 2.72, .82], [8.9, 3.2, .85, 1], [-8.4, -1.5, 2.1, 1.05]]) { const s = S(sprig(7.4), leaf, x, TABLE, z, k); s.rotation.y = r; }
  for (const [x, z] of [[-7.4, 5.9], [-7.0, 6.35], [-7.75, 6.45], [9.6, 1.9], [10.05, 2.35], [-10.1, .6]]) S(new THREE.SphereGeometry(.27, 32, 24), berry, x, TABLE + .26, z);
  const red = new THREE.MeshPhysicalMaterial({ color: 0x8f0a10, metalness: .75, roughness: .13, clearcoat: 1, clearcoatRoughness: .03 }), gold = new THREE.MeshStandardMaterial({ color: 0xd6a04a, metalness: 1, roughness: .22 });
  for (const [x, z, r, m, t] of [[8.9, -2.6, 1.55, red, .5], [11.7, -.4, 1.15, gold, -.7]]) { S(new THREE.SphereGeometry(r, 64, 48), m, x, TABLE + r, z); const c = S(new THREE.CylinderGeometry(r * .17, r * .19, r * .24, 24), br, x + Math.sin(t) * r * .9, TABLE + r + Math.cos(t) * r * .48, z + r * .42); c.rotation.set(.85, 0, -t * 1.1); }
  // loose snow that fell off somebody's mitten
  const cr = new THREE.IcosahedronGeometry(1, 1), crumbs = new THREE.InstancedMesh(cr, new THREE.MeshStandardMaterial({ color: 0xe9eef4, roughness: .6 }), 260), d = new THREE.Object3D(); for (let i = 0; i < 260; i++) { const a = rnd() * 6.28, r = 5.6 + rnd() ** 2.2 * 6, s = .02 + .06 * rnd() ** 3; d.position.set(Math.cos(a) * r, TABLE + s * .5, Math.sin(a) * r); d.scale.set(s, s * .7, s * mix(.7, 1.2, rnd())); d.rotation.set(rnd(), rnd() * 6, rnd()); d.updateMatrix(); crumbs.setMatrixAt(i, d.matrix); } crumbs.castShadow = crumbs.receiveShadow = true; g.add(crumbs);
  return { g, lights, flames, flame, wax };
}

const AUR = [[-2.7, 3.0, 1.15, 0], [-1.9, 2.5, 1.35, 4], [-3.1, 2.3, 1.5, 9]];
const AF = 'float r=vn(vec2(x*55.+o+t*.5,t*.25),vec2(999.))*.6+vn(vec2(x*17.-t*.3+40.,o),vec2(999.))*.7; float v=smoothstep(0.,.07,y)*pow(1.-y,1.7), ed=smoothstep(0.,.16,x)*smoothstep(1.,.84,x); vec3 ac=mix(vec3(.08,1.,.45),vec3(.5,.18,.95),smoothstep(.12,.75,y+r*.12)); float I=v*ed*pow(r,1.8)*smoothstep(.15,.75,vn(vec2(x*4.+t*.08+9.,o*2.),vec2(999.)));';
export function buildAurora() {
  const u = { t: { value: 0 }, k: { value: 0 } }, scene = new THREE.Scene(), g = new THREE.Group(); scene.add(g);
  for (const [z, w, y, o] of AUR) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 160, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...u, o: { value: o }, W: { value: w }, B: { value: new THREE.Vector2(y, z) } },
    vertexShader: 'uniform float t,o,W; uniform vec2 B; varying vec2 q; void main(){ q=uv; float x=(uv.x-.5)*2.*W; float a=uv.x*7.+o+t*.11; vec3 p=vec3(x, B.x+uv.y*(1.9+.4*sin(a*1.3))+.22*sin(a*.9), B.y+sin(a)*.42+sin(a*2.3+t*.2)*.16+uv.y*.35); p*=min(1.,4.75/length(p)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: NOISE + `uniform float t,k,o; varying vec2 q; void main(){ float x=q.x,y=q.y; ${AF} gl_FragColor=vec4(ac*I*k,1.); }` })); m.frustumCulled = false; g.add(m); }
  const photo = k => AUR.map(([z, w, y, o]) => { const t = u.t.value, geo = new THREE.PlaneGeometry(1, 1, 80, 10), p = geo.attributes.position, q = geo.attributes.uv, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const a = q.getX(i) * 7 + o + t * .11, U = q.getY(i); v.set((q.getX(i) - .5) * 2 * w, y + U * (1.9 + .4 * Math.sin(a * 1.3)) + .22 * Math.sin(a * .9), z + Math.sin(a) * .42 + Math.sin(a * 2.3 + t * .2) * .16 + U * .35); if (v.length() > 4.75) v.setLength(4.75); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
    const f = s => `void surf(vec2 u,inout vec3 c,inout float h,inout float rr,inout float m,inout vec3 e){ float x=u.x,y=u.y,t=${t.toFixed(3)},o=${o.toFixed(1)}; ${AF} ${s} }`; const b = bake(f('float A=clamp(I*1.6,0.,1.); e=ac; c=vec3(A);'), { size: 512, emissive: true }); const mt = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: b.emissiveMap, emissiveIntensity: k / 1.6, alphaMap: b.map, transparent: true, side: THREE.DoubleSide }); return new THREE.Mesh(geo, mt); });
  return { scene, g, u, photo };
}

// Renders the scene, then traces a refracted ray per pixel through the ball, against the depth buffer.
export class GlassPass extends Pass {
  constructor(scene, camera, aurora, compact) {
    super(); this.scene = scene; this.camera = camera; this.aurora = aurora; this.needsSwap = true; const HF = { type: THREE.HalfFloatType };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...HF, samples: compact ? 0 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); const nd = { ...HF, depthBuffer: false };
    this.ao = new THREE.WebGLRenderTarget(4, 4, nd); this.ao2 = new THREE.WebGLRenderTarget(4, 4, nd); this.au = new THREE.WebGLRenderTarget(4, 4, nd); this.g = new THREE.WebGLRenderTarget(4, 4, nd); this.h1 = new THREE.WebGLRenderTarget(4, 4, { ...nd, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.h2 = new THREE.WebGLRenderTarget(4, 4, nd);
    const V = v => ({ value: v }), M4 = () => new THREE.Matrix4(); this.photo = null;
    this.u = { tS: V(this.rt.texture), tD: V(this.rt.depthTexture), tA: V(this.ao2.texture), tN: V(this.au.texture), tE: V(null), iP: V(M4()), cW: V(M4()), VP: V(M4()), P: V(M4()), C: V(new THREE.Vector3()), nf: V(new THREE.Vector2()), t: V(0), aur: V(0), eR: V(1), desk: V(new THREE.Color()), px: V(new THREE.Vector2()), foc: V(20), ap: V(.5), pr: V(1) };
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', head = NOISE + `uniform sampler2D tS,tD,tA,tN,tE; uniform mat4 iP,cW,VP,P; uniform vec3 C,desk; uniform vec2 nf,px; uniform float t,aur,eR,foc,ap,pr; varying vec2 u; const float R=${R.toFixed(2)}, TB=${TABLE.toFixed(2)}, IOR=${IOR};
      float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); } float zat(vec2 q){ float d=textureLod(tD,q,0.).r; return d>=1.?1e4:lin(d); }
      vec3 vpos(vec2 q){ float d=textureLod(tD,q,0.).r; vec4 p=iP*vec4(q*2.-1.,d*2.-1.,1.); return p.xyz/p.w; } float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
    const mk = (f, extra = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...this.u, ...extra }, vertexShader: vs, fragmentShader: head + f }));
    this.qAO = mk(`void main(){ vec3 p=vpos(u); if(p.z<-300.){ gl_FragColor=vec4(1.); return; } vec2 e=1./px; vec3 r=vpos(u+vec2(e.x,0.))-p,l=p-vpos(u-vec2(e.x,0.)),up=vpos(u+vec2(0.,e.y))-p,dn=p-vpos(u-vec2(0.,e.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(up.z)<abs(dn.z)?up:dn; vec3 n=normalize(cross(dx,dy));
      float a0=ign(gl_FragCoord.xy)*6.283, s=0.; for(int k=0;k<2;k++){ float rad=(k==0?.16:1.1)*clamp(-p.z/14.,.10,1.3), sc=rad*P[1][1]*.5/-p.z, o=0.; for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.,a=a0+float(i)*2.4; vec2 q=u+vec2(cos(a)*px.y/px.x,sin(a))*sc*sqrt(f); vec3 v=vpos(q)-p; float d2=dot(v,v); o+=max(0.,dot(v,n)-.012*rad)/(d2+.0004+.02*rad*rad)*max(0.,1.-d2/(rad*rad))*rad; } s+=o/12.*(k==0?1.0:.7); }
      gl_FragColor=vec4(exp(-s*1.15),-p.z,0.,1.); }`);
    this.qBl = mk(`uniform sampler2D tR; void main(){ vec2 e=1./vec2(textureSize(tR,0)); float z=texture2D(tR,u).g,s=0.,w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 c=texture2D(tR,u+vec2(x,y)*e).rg; float k=exp(-abs(c.g-z)*18./max(z*.12,.05)); s+=c.r*k; w+=k; } gl_FragColor=vec4(s/w); }`, { tR: V(this.ao.texture) });
    this.qG = mk(`
      vec3 scr(vec3 w){ vec4 c=VP*vec4(w,1.); return vec3(c.xy/c.w*.5+.5,c.w); }
      vec3 env(vec3 d,float l){ return textureLod(tE,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),l).rgb*eR; }
      vec3 lit(vec2 q){ return textureLod(tS,q,0.).rgb*mix(1.,textureLod(tA,q,0.).r,.92); }
      vec3 world(vec3 p,vec3 d,float l){ if(d.y<-.002){ float k=(TB-p.y)/d.y; vec3 h=p+d*k; if(abs(h.x)<${DESK.x.toFixed(1)}&&h.z>${DESK.z0.toFixed(1)}&&h.z<${DESK.z1.toFixed(1)}){ float ao=smoothstep(5.,9.,length(h.xz)); return desk*(.25+.75*ao)*(.75+.5*n2(h.xz)) + env(reflect(d,vec3(0,1,0)),4.)*.05; } } return env(d,l); }
      void main(){ vec3 col=lit(u); float zs=zat(u), dist=zs; vec3 ro=cW[3].xyz; vec4 vp=iP*vec4(u*2.-1.,1.,1.); vec3 vd=normalize(vp.xyz/vp.w), rd=normalize(mat3(cW)*vd); vec3 oc=ro-C; float b=dot(oc,rd),cc=dot(oc,oc)-R*R,D=b*b-cc,aa=max(fwidth(D),1e-4); float shell=smoothstep(R+.02,R+.65,length(oc)); bool inside=cc<0.;
        if(shell<1.) col+=textureLod(tN,u,0.).rgb*step(3.,zs)*aur*(1.-shell);
        if(!inside&&b<0.&&D>-aa){ float t0=-b-sqrt(max(D,0.)); if(zs/-vd.z>t0-.004){ vec3 p0=ro+rd*t0,n=normalize(p0-C); float cv=clamp(dot(n,-rd),0.,1.); vec3 dir=refract(rd,n,1./IOR); float L=-2.*dot(dir,p0-C);
            float seen=clamp(1.-textureLod(tS,u,0.).a,0.,1.); vec3 g=vec3(0.),p1=p0+dir*L,n1=normalize(C-p1); dist=t0+L*1.5; if(seen<.999){ vec3 o=refract(dir,n1,IOR); g=world(p1,o,1.6); vec3 a=scr(p0+dir*clamp((C.z-2.4-p0.z)/dir.z,0.,L)); g+=textureLod(tN,a.xy,0.).rgb*aur; } if(seen>0.){ g=mix(g,col,seen); if(seen>.4) dist=min(zs,t0+3.*R); }
            g*=exp(-L*vec3(.012,.0045,.0035)); float F=.040+.96*pow(1.-cv,5.); g*=1.-F;
            float sm=.5+.5*vn(vec2(atan(n.x,n.z)*6.,n.y*5.)+3.,vec2(99.)); vec3 rf=world(p0,reflect(rd,n),.6+1.6*sm*sm); g+=rf*F; vec3 ri=reflect(dir,n1); g+=env(refract(ri,normalize(C-(p1+ri*L)),IOR),1.5)*F*.55;
            float k=shell*clamp(D/aa+.5,0.,1.); col=mix(col,g,k); if(cv<.35) dist=mix(dist,t0+1.5,1.-smoothstep(0.,.35,cv)); dist=mix(zs,dist,k); } }
        gl_FragColor=vec4(min(col,vec3(60.)),dist); }`.replace('(.75+.5*n2(h.xz))', '(.75+.5*vn(h.xz*vec2(.3,3.)+90.,vec2(999.)))'));
    const T = { tG: V(this.g.texture), tH: V(this.h1.texture), tB: V(this.h2.texture) }, coc = 'uniform sampler2D tG,tH,tB; float coc(float z){ return clamp(.5*ap*(z-foc)/(max(z,.02)*foc)*pr,-34.,34.); }';
    this.qH = mk(coc + 'void main(){ vec2 e=.5/px; vec4 s=vec4(0.); float c=0.; for(int i=0;i<4;i++){ vec4 a=texture2D(tG,u+e*vec2(i%2==0?-1.:1.,i<2?-1.:1.)); float k=coc(a.a); s.rgb+=a.rgb; c=abs(k)>abs(c)?k:c; } gl_FragColor=vec4(s.rgb*.25,c); }', T);
    this.qB = mk(coc + `void main(){ vec4 c=texture2D(tH,u); vec2 e=2./px; vec3 s=c.rgb; float w=1.,m=abs(c.a),a0=ign(gl_FragCoord.xy)*6.283; const float RM=34.; for(int i=0;i<${compact ? 40 : 84};i++){ float r=sqrt((float(i)+.5)/${compact ? 40 : 84}.)*RM,a=a0+float(i)*2.39996; vec4 q=textureLod(tH,u+vec2(cos(a),sin(a))*r*e,min(2.,log2(1.+r*.28))); float k=abs(q.a); if(q.a>c.a) k=min(k,abs(c.a)*1.6+.3); float g=smoothstep(r-1.1,r+1.1,k); s+=mix(s/w,q.rgb,g); w+=1.; m=max(m,g*min(k,6.)); } gl_FragColor=vec4(s/w,m); }`, T);
    this.qC = mk(coc + `void main(){ vec4 c=texture2D(tG,u); vec2 e=2./px; vec4 b=vec4(0.); for(int i=0;i<9;i++) b+=texture2D(tB,u+vec2(i%3-1,i/3-1)*e*.75); b/=9.; float k=smoothstep(.35,1.6,max(abs(coc(c.a)),b.a*.8)); gl_FragColor=vec4(mix(c.rgb,b.rgb,k),1.); }`, T);
    this.qP = mk('uniform sampler2D tP; void main(){ gl_FragColor=vec4(min(texture2D(tP,u).rgb,vec3(60.)),1.); }', { tP: V(null) });
  }
  setSize(w, h) { this.rt.setSize(w, h); this.g.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); for (const r of [this.ao, this.ao2, this.au, this.h1, this.h2]) r.setSize(a, b); this.u.px.value.set(w, h); }
  render(r, write) {
    const go = (q, t) => { r.setRenderTarget(t); q.render(r); }, u = this.u, c = this.camera;
    if (this.photo) { this.qP.material.uniforms.tP.value = this.photo; return go(this.qP, write); }
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c); u.iP.value.copy(c.projectionMatrixInverse); u.cW.value.copy(c.matrixWorld); u.P.value.copy(c.projectionMatrix); u.VP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u.nf.value.set(c.near, c.far); u.pr.value = this.rt.height / 2 / (2 * Math.tan(c.fov * Math.PI / 360));
    if (u.aur.value > 0) { const cc = r.getClearColor(new THREE.Color()).clone(); r.setClearColor(0, 1); r.setRenderTarget(this.au); r.clear(); r.render(this.aurora.scene, c); r.setClearColor(cc); }
    go(this.qAO, this.ao); go(this.qBl, this.ao2); go(this.qG, this.g); go(this.qH, this.h1); go(this.qB, this.h2); go(this.qC, write);
  }
}
export const GRADE = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, fade: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: NOISE + `uniform sampler2D tDiffuse; uniform float t,fade; varying vec2 u; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.18); c=mix(c,c*c*(3.-2.*c),.62); vec2 q=u-.5; c*=1.-dot(q,q)*.62; float g=h1(gl_FragCoord.xy+fract(t*7.3)*311.)+h1(gl_FragCoord.xy*1.7+fract(t*3.1)*97.)-1.; c+=g*.018*(1.-l*.6); gl_FragColor=vec4(c*fade,1.); }` };
