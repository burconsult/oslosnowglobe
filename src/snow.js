// Snow: thousands of flakes in a swirling fluid. They land on roofs, tram stops and trees,
// because the city is first photographed from above into a height map.
import * as THREE from 'three';
import { makeRose } from './rose.js';
import { R, G } from './terrain.js';

export function heightMap(renderer, city, objs) {
  const N = 512, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), cam = new THREE.OrthographicCamera(-5, 5, 5, -5, 0, 12), sc = new THREE.Scene();
  cam.position.set(0, 6, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  sc.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y; void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ny=p.y; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(y,0.,0.,1.); }' });
  const par = objs.map(o => o.parent); objs.forEach(o => sc.add(o));
  const cc = renderer.getClearColor(new THREE.Color()).clone(), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
  const px = new Float32Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
  objs.forEach((o, i) => par[i].add(o)); rt.dispose();
  return (x, z) => { const i = Math.floor((x + 5) / 10 * N), j = Math.floor((5 - z) / 10 * N); return i < 0 || j < 0 || i >= N || j >= N ? 0 : Math.max(0, px[(j * N + i) * 4]); };
}

export function buildSnow(H, N = 8000) {
  const p = new Float32Array(N * 3), v = new Float32Array(N * 3), s = new Float32Array(N), size = new Float32Array(N), rest = new Float32Array(N).fill(-1), RR = R * .972;
  // A private stream keeps replays independent of texture and city generation.
  let seed = 1905;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const spawn = (i, top) => { let x, y, z; do { x = (random() * 2 - 1) * RR; z = (random() * 2 - 1) * RR; y = top ? Math.sqrt(Math.max(0, RR * RR - x * x - z * z)) * (.55 + .45 * random()) : G + random() * (RR - G); } while (x * x + y * y + z * z > RR * RR || y < G + .3); p.set([x, y, z], i * 3); v.fill(0, i * 3, i * 3 + 3); s[i] = 0; rest[i] = -1; };
  for (let i = 0; i < N; i++) { spawn(i, false); size[i] = .55 + random() ** 3 * 1.3; }
  // irregular little chips, like the ones in a real globe
  const g = new THREE.CircleGeometry(1, 6).toNonIndexed(), gp = g.attributes.position, ang = new Float32Array(N * 3); for (let i = 0; i < gp.count; i++) { const a = Math.atan2(gp.getY(i), gp.getX(i)), r = Math.hypot(gp.getX(i), gp.getY(i)) * (.82 + .18 * Math.sin(a * 2 + 1)); gp.setXYZ(i, Math.cos(a) * r, .16 * Math.cos(a * 3) * r, Math.sin(a) * r); } g.computeVertexNormals(); for (let i = 0; i < N * 3; i++) ang[i] = random() * 6.283;
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: .42, side: THREE.DoubleSide }), N), M = mesh.instanceMatrix.array; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = true; const sin = Math.sin, cos = Math.cos;
  const rose = makeRose(mesh, random);
  const initial = p.slice(), initialSeed = seed;
  function reset() {
    seed = initialSeed;
    p.set(initial);
    v.fill(0);
    s.fill(1);
    rest.fill(-1);
    rose.clear();
    Object.assign(st, { E: .22, wx: 0, wy: .15, wz: 0 });
  }
  const st = { E: .25, wx: 0, wy: .15, wz: 0 };
  const eye = new THREE.Vector3(1e3, 0, 0); const step = (t, dt) => {
    const weaving = rose.step(dt);
    st.E *= Math.exp(-dt / 3.4); const dk = Math.exp(-dt / 4.5); st.wx *= Math.exp(-dt / 1.6); st.wz *= Math.exp(-dt / 1.6); st.wy *= dk;
    const E = st.E, A = 2.6 * E + .05, kv = 1 - Math.exp(-dt * 3.2);
    for (let i = 0; i < N; i++) {
      const a = i * 3; let x = p[a], y = p[a + 1], z = p[a + 2]; if (s[i] < 1) s[i] = Math.min(1, s[i] + dt * 1.2);
      if (weaving && i < rose.count && rose.guide(i, p, v, rest, dt)) continue;
      if (rest[i] >= 0) { rest[i] -= dt; if (dt > 0 && E > .12 && random() < E * dt * 9) { rest[i] = -1; v[a + 1] = 1 + random() * 3 * E; } else { if (rest[i] < 0) spawn(i, true); continue; } }
      const fall = .2 + size[i] * .17, j = size[i] * .7;
      const tx = A * (sin(1.5 * y + t * .9 + j) + .6 * cos(2.9 * z - t * 1.3)) + st.wy * z - st.wz * y;
      const ty = A * (sin(1.4 * z + t * 1.1) + .6 * cos(2.7 * x - t + j)) * .9 + st.wz * x - st.wx * z - fall;
      const tz = A * (sin(1.6 * x - t * .8 + j) + .6 * cos(2.8 * y + t * 1.2)) + st.wx * y - st.wy * x;
      v[a] += (tx - v[a]) * kv; v[a + 1] += (ty - v[a + 1]) * kv; v[a + 2] += (tz - v[a + 2]) * kv;
      x += v[a] * dt; y += v[a + 1] * dt; z += v[a + 2] * dt;
      const r = Math.hypot(x, y, z); if (r > RR) { const k = RR / r; x *= k; y *= k; z *= k; const d = (v[a] * x + v[a + 1] * y + v[a + 2] * z) / (RR * RR) * 1.1; v[a] -= d * x; v[a + 1] -= d * y; v[a + 2] -= d * z; }
      const h = G + H(x, z); if (y < h + .008) {
        if (h < G + .02) { if (E > .15) { y = h + .02; v[a + 1] = Math.abs(v[a + 1]) * .5; } else { spawn(i, true); continue; } }
        else if (h - y > .22) { v[a] *= -.4; v[a + 2] *= -.4; x = p[a] + v[a] * dt; z = p[a + 2] + v[a + 2] * dt; y = p[a + 1]; if (G + H(x, z) > y + .22) { y += dt * 2; } }
        else { y = h + .008; if (E > .2) v[a + 1] = Math.abs(v[a + 1]) * .35 + E; else { rest[i] = 2 + random() * 16; v[a] = v[a + 1] = v[a + 2] = 0; } }
      }
      p[a] = x; p[a + 1] = y; p[a + 2] = z;
    }
    for (let i = 0; i < N; i++) { const a = i * 3, k = i * 16, w = rest[i] >= 0 ? 0 : 1, b = ang[a] + t * (1 + size[i]) * 1.4 * w, c = rest[i] >= 0 ? .18 * sin(ang[a + 1]) : ang[a + 1] + t * 1.7, e = size[i] * .0165 * s[i] * (i < rose.count ? 1 + .52 * rose.brightness : 1) * Math.min(1, Math.max(0, (Math.hypot(p[a] - eye.x, p[a + 1] - eye.y, p[a + 2] - eye.z) - .35) * 1.6)), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
      M[k] = cb * e; M[k + 1] = 0; M[k + 2] = -sb * e; M[k + 4] = sb * sc * e; M[k + 5] = cc * e; M[k + 6] = cb * sc * e; M[k + 8] = sb * cc * e; M[k + 9] = -sc * e; M[k + 10] = cb * cc * e; M[k + 12] = p[a]; M[k + 13] = p[a + 1]; M[k + 14] = p[a + 2]; M[k + 15] = 1; }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, eye, st, step, rose, reset, random };
}
