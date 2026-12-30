// Photo mode: freezes the scene and follows real light paths through it until the picture is clean.
import * as THREE from 'three';
import { WebGLPathTracer, PhysicalCamera } from 'three-gpu-pathtracer';
import { bake, SURF } from './surfaces.js';
import { R } from './terrain.js';
import { IOR } from './refract.js';
let water;
const melt = im => { // instanced -> plain geometry
  const g = im.geometry.index ? im.geometry.toNonIndexed() : im.geometry, n = g.attributes.position.count, N = im.count, out = new THREE.BufferGeometry(), m = new THREE.Matrix4(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), P = new Float32Array(n * N * 3), Q = new Float32Array(n * N * 3), C = new Float32Array(n * N * 3).fill(1), U = new Float32Array(n * N * 2), c = g.attributes.color, uv = g.attributes.uv;
  for (let i = 0; i < N; i++) { im.getMatrixAt(i, m); m.premultiply(im.matrixWorld); nm.getNormalMatrix(m); for (let j = 0; j < n; j++) { const k = i * n + j; v.fromBufferAttribute(g.attributes.position, j).applyMatrix4(m).toArray(P, k * 3); v.fromBufferAttribute(g.attributes.normal, j).applyMatrix3(nm).normalize().toArray(Q, k * 3); if (c) { C[k * 3] = c.getX(j); C[k * 3 + 1] = c.getY(j); C[k * 3 + 2] = c.getZ(j); } if (uv) { U[k * 2] = uv.getX(j); U[k * 2 + 1] = uv.getY(j); } } }
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return out; };
export class Photo {
  constructor(renderer) { this.r = renderer; this.pt = null; this.cam = new PhysicalCamera(); }
  lens(cam, foc, ap) { const c = this.cam; c.position.copy(cam.position); c.quaternion.copy(cam.quaternion); c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.focusDistance = foc; c.bokehSize = Math.max(.01, ap * 1000); }
  start({ room, flakes, scene, globe, up, aurora, aur, cam, foc, ap, scale }) {
    this.temp = []; this.lean = false; if (!this.pt) { const p = this.pt = new WebGLPathTracer(this.r); // Apple's shader compiler gets this isnan/isinf test wrong and drops valid light (glass turns black); a plain range test is equivalent.
      const mt = p._pathTracer.material, bad = 'if ( any( isnan( state.throughputColor ) ) || any( isinf( state.throughputColor ) ) ) {'; if (!mt.fragmentShader.includes(bad)) console.warn('path tracer patch not applied'); mt.fragmentShader = mt.fragmentShader.replace(bad, 'if ( ! ( state.throughputColor.x + state.throughputColor.y + state.throughputColor.z < 1e9 ) ) {');
      p.renderToCanvas = false; p.rasterizeScene = false; p.bounces = 9; p.transmissiveBounces = 8; p.filterGlossyFactor = .35; p.tiles.set(3, 3); p.textureSize.set(1024, 1024); p.renderDelay = 0; p.multipleImportanceSampling = true; }
    const S = new THREE.Scene(), inside = cam.position.length() < R * 1.02; scene.updateMatrixWorld(true); this.room?.dispose(); this.room = room; S.environment = room; S.environmentIntensity = 1; S.background = room; S.backgroundIntensity = 1;
    const rgba = g => { const o = new THREE.BufferGeometry(), n = g.attributes.position.count, c = g.attributes.color, a = new Float32Array(n * 4).fill(1); if (c) for (let i = 0; i < n; i++) { a[i * 4] = c.getX(i); a[i * 4 + 1] = c.getY(i); a[i * 4 + 2] = c.getZ(i); } for (const k of ['position', 'normal']) o.setAttribute(k, g.attributes[k]); o.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2)); o.setAttribute('color', new THREE.BufferAttribute(a, 4)); if (g.index) o.setIndex(g.index); this.temp.push(o); return o; };
    const put = (geo, mat, mw) => { geo = rgba(geo); const m = new THREE.Mesh(geo, mat); if (mw) { m.matrixAutoUpdate = false; m.matrix.copy(mw); } S.add(m); return m; };
    const walk = o => { if (!o.visible && o !== flakes) return; if (o.isPointLight) { const l = o.clone(); l.matrixAutoUpdate = true; o.getWorldPosition(l.position); if (l.intensity > 1e-4) S.add(l); } else if (o === up.water) { water ||= new THREE.MeshPhysicalMaterial({ ...bake(SURF.water, { size: 1024, strength: 1.2 }), metalness: 0, metalnessMap: null }); put(o.geometry, water, o.matrixWorld); } else if (o.isInstancedMesh) { const g = melt(o); this.temp.push(g); put(g, o.material); } else if (o.isMesh && o.material.isMeshStandardMaterial) put(o.geometry, o.material, o.matrixWorld); o.children.forEach(walk); }; scene.children.forEach(walk);
    if (aur > 0) for (const m of aurora.photo(aur)) S.add(m);
    if (!inside) { const g = put(new THREE.SphereGeometry(R, 256, 160), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transmission: 1, ior: IOR, specularColor: new THREE.Color(2.2, 2.2, 2.2), attenuationColor: new THREE.Color(.80, .93, .95), attenuationDistance: 26, side: THREE.DoubleSide })); g.position.copy(globe.position); }
    this.lens(cam, foc, ap); this.pt.renderScale = scale; const old = this.pt._generator; this.pt._generator = new old.constructor(); old.geometry?.dispose?.();
    this.pt.setScene(S, this.cam); const gn = this.pt._generator; this.tris = (gn.geometry?.index?.count || 0) / 3;
    for (const t of this.temp) t.dispose(); this.temp = []; this.pt._generator = new gn.constructor(); S.clear(); // the GPU has its own copy now
  }
  move(cam, foc, ap) { this.lens(cam, foc, ap); this.pt.updateCamera(); }
  // Once uploaded, the CPU copies of the scene are dead weight (hundreds of megabytes).
  slim() { const b = this.pt._pathTracer.material.bvh; for (const k of ['index', 'position', 'bvhBounds', 'bvhContents']) { const t = b[k]; if (t?.image?.data?.length > 1000) t.image = { data: null, width: t.image.width, height: t.image.height }; } const A = this.pt._pathTracer.material.attributesArray; if (A?.image?.data?.length > 1000) { A.image = { data: null, width: 1, height: 1, depth: 1 }; A._textures.length = 0; } const I = this.pt._pathTracer.material.materialIndexAttribute; if (I?.image?.data?.length > 1000) I.image = { data: null, width: 1, height: 1 }; }
  get samples() { return this.pt?.samples ?? 0; }
  sample() { if (this.pt.samples > 1 && !this.lean) { this.lean = true; this.slim(); } this.pt.renderSample(); return this.pt.samples; }
  get texture() { return this.pt.target.texture; }
}
