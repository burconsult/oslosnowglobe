// Where does a point inside a water-filled ball appear to be? Light bends once at the surface, and
// everything happens in the plane through eye, ball centre and point, so a short bisection finds the
// entry ray that reaches the point. Vertices are moved onto that ray at their true distance.
import * as THREE from 'three';
import { R } from './size.js';
export const IOR = 1.34;
export const lensU = { lensC: { value: new THREE.Vector3() }, lensK: { value: 0 } };
export const LENS = `uniform vec3 lensC; uniform float lensK;
vec3 apparent(vec3 X){ if(lensK<=0.) return X; const float RR=${R.toFixed(3)}; vec3 O=cameraPosition,a=lensC-O,x=X-O; float L=length(a); vec3 e1=a/L; float px=dot(x,e1); vec3 q=x-e1*px; float py=length(q); if(py<1e-5||L<RR*1.001) return X; vec3 e2=q/py; float lo=0.,hi=RR*.99995; vec2 d=vec2(1.,0.);
  for(int i=0;i<13;i++){ float b=.5*(lo+hi); float s=b/L; d=vec2(sqrt(1.-s*s),s); vec2 P=d*(L*d.x-sqrt(max(RR*RR-b*b,0.))); vec2 n=(P-vec2(L,0.))/RR; vec2 r=refract(d,n,1./${IOR}); if(r.x*(py-P.y)-r.y*(px-P.x)>0.) lo=b; else hi=b; }
  return O+normalize(mix(normalize(x),e1*d.x+e2*d.y,lensK))*length(x); }`;
export function lensed(mat) {
  if (!mat.isMeshStandardMaterial || mat.userData.lens) return; mat.userData.lens = true; const prev = mat.onBeforeCompile, key = mat.uuid;
  mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); Object.assign(s.uniforms, lensU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LENS).replace('#include <project_vertex>', `vec4 wP=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wP=instanceMatrix*wP;
      #endif
      wP=modelMatrix*wP; vec4 mvPosition=viewMatrix*wP; gl_Position=projectionMatrix*viewMatrix*vec4(apparent(wP.xyz),1.);`);
    // alpha 0 marks "seen through the glass" for the glass pass
    if (!mat.transparent) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float lensK;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if(lensK>0.) gl_FragColor.a=0.;'); };
  mat.customProgramCacheKey = () => key; mat.needsUpdate = true;
}
