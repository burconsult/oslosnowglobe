// Modelling kit: tinted primitives that carry their own layer of snow, and geometry baking.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bake as surface, SURF, facade } from './surfaces.js';

export const shared = { uSnow: { value: 1 } };
let seed = 1814; // the year of the Norwegian constitution
export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// Local ornamentation must never change the road, forest or house layout.
export function decorate(fn) {
  const saved = seed;
  try { fn(); } finally { seed = saved; }
}
export const pick = a => a[Math.floor(rnd() * a.length)];
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
export const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

export const mats = {}, surf = {};
const std = (o, e = 0) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...o }); m.userData.e = e; m.emissiveIntensity = e; return m; };
export function initMats() {
  for (const k of ['paint', 'copper', 'snow']) surf[k] = surface(SURF[k], { strength: k === 'snow' ? 2.2 : 1, keep: true });
  const cube = (m, s) => { m.userData.cube = s; return m; }, glow = (c, e) => std({ color: 0x15120e, emissive: c, roughness: .4 }, e);
  mats.plain = cube(std({ ...surf.paint, metalnessMap: null }), 1.7);
  mats.smooth = cube(std({ ...surf.paint, metalnessMap: null, roughness: .55 }), 1.1);
  mats.copper = cube(std({ ...surf.copper, metalnessMap: null }), 2.5);
  mats.metal = cube(std({ normalMap: surf.paint.normalMap, metalness: .85, roughness: .34 }), 2);
  mats.snow = cube(std({ ...surf.snow, metalnessMap: null, normalScale: new THREE.Vector2(.9, .9) }), 1.25);
  // Snow sinks into the roof as it is shaken off.
  mats.snow.onBeforeCompile = s => { s.uniforms.uSnow = shared.uSnow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lift; uniform float uSnow;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y -= (lift+.004)*(1.-uSnow)*step(.0001,lift);'); };
  mats.leaf = std({ side: THREE.DoubleSide, roughness: .85, envMapIntensity: .55 });
  mats.glowWarm = glow(0xffa24a, 5); mats.glowWhite = glow(0xffd9a8, 3); mats.glowRed = glow(0xff1c0c, 5); mats.dial = glow(0xffc878, .8);
  mats.ice = std({ roughness: .22 });
  const F = (k, lit, e, o) => std({ ...facade(k, lit, o), emissive: 0xffffff }, e);
  mats.town = F(0, .62, 1.9); mats.slit = F(1, .7, 1.9); mats.office = F(2, .55, 1.5); mats.band = F(3, .55, 1.5); mats.glass = F(4, .5, 1.3); mats.castle = F(5, .8, 1.9); mats.foyer = F(6, 1, 1.5); mats.stone = F(7, 0, .01);
}
// The live view has no light bounces, so indoor light reaching the crowded city is held back a little.
export const crowd = () => { for (const [k, m] of Object.entries(mats)) if (k !== 'leaf') m.envMapIntensity = k === 'metal' ? .8 : .68; };
export const setGlow = k => { for (const m of Object.values(mats)) if (m.userData.e) m.emissiveIntensity = m.userData.e * k; };

const cubeUV = (g, s) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), o = rnd() * 7; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i); uv.set(ay > .5 ? [x * s + o, z * s] : ax > az ? [z * s + o, y * s] : [x * s + o, y * s], i * 2); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); };
const tint = (geo, color, mat) => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
  if (!g.attributes.color) { for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  if (mat.userData.cube) cubeUV(g, mat.userData.cube); else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (mat === mats.snow && !g.attributes.lift) g.setAttribute('lift', new THREE.BufferAttribute(new Float32Array(n), 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', ...(mat === mats.snow ? ['lift'] : [])].includes(k)) g.deleteAttribute(k);
  return g;
};
export const mesh = (geo, color = '#fff', mat = mats.plain, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(tint(geo, color, mat), mat); m.position.set(x, y, z); m.rotation.y = ry; return m; };

const ns = (x, y, z) => .5 + .5 * Math.sin(x * 41 + 1.7 * Math.sin(z * 37 + y * 11)) * Math.cos(z * 47 + 1.3 * Math.sin(x * 29));
// A pillow of snow on a four-cornered surface (corners counter-clockwise seen from above).
export function cap(q, t = .02, over = .007) {
  const [a, b, c, d] = q.map(p => new THREE.Vector3(...p)), Lu = a.distanceTo(b), Lv = a.distanceTo(d), nu = Math.min(16, Math.max(4, Math.ceil(Lu / .024))), nv = Math.min(16, Math.max(4, Math.ceil(Lv / .024))), pos = [], lift = [], idx = [], P = new THREE.Vector3(), Q = new THREE.Vector3(), s = rnd() * 9, wd = Math.min(t * 1.5, Math.min(Lu, Lv) * .45), eu = over / Lu, ev = over / Lv;
  const pr = (i, n) => { const k = i / n; return .5 - .5 * Math.cos(k * Math.PI) * .55 + (k - .5) * .45; }; // more rows near the edge
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u0 = pr(i, nu), v0 = pr(j, nv), u = mix(-eu, 1 + eu, u0), v = mix(-ev, 1 + ev, v0); P.lerpVectors(a, b, u); Q.lerpVectors(d, c, u); P.lerp(Q, v);
    const e = Math.min(Math.min(u0, 1 - u0) * Lu, Math.min(v0, 1 - v0) * Lv), k = Math.min(1, e / wd), h = t * Math.sqrt(1 - (1 - k) ** 2) * (.72 + .55 * ns(P.x + s, P.y, P.z)), rim = i === 0 || j === 0 || i === nu || j === nv;
    const w = rim ? 0 : (ns(P.x * 1.7, s, P.z * 1.7) - .5) * .004; pos.push(P.x + w, P.y + (rim ? -.003 : h), P.z + w); lift.push(Math.max(.0002, h));
    if (i < nu && j < nv) { const o = j * (nu + 1) + i; idx.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lift', new THREE.Float32BufferAttribute(lift, 1)); g.setIndex(idx); g.computeVertexNormals(); return mesh(g, '#fff', mats.snow);
}
const flatTop = (w, d, y, t) => cap([[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]], t ?? Math.min(.024, .1 * Math.min(w, d) + .007), .004);
// Every box/cyl/cone sits ON y, which keeps the landmark code readable.
export const box = (w, h, d, color, x = 0, y = 0, z = 0, mat = mats.plain, ry = 0) => {
  const mn = Math.min(w, h, d), g = mn > .018 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(.007, mn * .2)) : new THREE.BoxGeometry(w, h, d), m = mesh(g.translate(0, h / 2, 0), color, mat, x, y, z, ry);
  if ((mat === mats.plain || mat === mats.smooth || mat === mats.copper) && Math.min(w, d) > .028) m.add(flatTop(w, d, h)); return m;
};
export const cyl = (r1, r2, h, color, x = 0, y = 0, z = 0, mat = mats.plain, seg = 20) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg).translate(0, h / 2, 0), color, mat, x, y, z);
export function bld(w, h, d, color, kind = 'town', x = 0, y = 0, z = 0, cell = .1, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 4, 1).toNonIndexed(), uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position, c = new THREE.Color(color), col = new Float32Array(uv.count * 3);
  const cw = Math.max(1, Math.round(w / cell)), cd = Math.max(1, Math.round(d / cell)), ch = Math.max(1, Math.round(h / cell)), ox = Math.floor(rnd() * 8), oy = Math.floor(rnd() * 8);
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > .5) uv.setXY(i, .001, .001); else uv.setXY(i, (uv.getX(i) * (Math.abs(n.getX(i)) > .5 ? cd : cw) + ox) / 8, (uv.getY(i) * ch + oy) / 8);
    const k = mix(.72, 1, smooth(0, .3, (p.getY(i) + h / 2) / Math.max(h, .3))); col.set([c.r * k, c.g * k, c.b * k], i * 3); // grime near the pavement
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = mesh(g.translate(0, h / 2, 0), color, mats[kind], x, y, z, ry); m.add(flatTop(w, d, h)); return m;
}
// In r175, an extrusion without a bevel loses the end faces. A slim
// chamfer closes the roof ends and catches a fine highlight on the edges.
export const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape,
  { depth, bevelSegments: 1, bevelSize: .0004, bevelThickness: .0004 });
export function gable(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), m = mesh(extrude(s, d).translate(0, 0, -d / 2), color, mats.plain, x, y, z, ry), D = d / 2, W = w / 2, t = Math.min(.024, .1 * Math.min(w, d) + .006);
  m.add(cap([[-W, 0, D], [.004, h, D], [.004, h, -D], [-W, 0, -D]], t), cap([[-.004, h, D], [W, 0, D], [W, 0, -D], [-.004, h, -D]], t)); return m;
}
export const hip = (w, h, d, color, x = 0, y = 0, z = 0, mat = mats.plain) => {
  const g = new THREE.CylinderGeometry(.5, .7071, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed().translate(0, .5, 0).scale(w, h, d); g.computeVertexNormals(); const m = mesh(g, color, mat, x, y, z);
  const B = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]].map(([a, b]) => [a * w, 0, b * d]), T = B.map(p => [p[0] * .7071, h, p[2] * .7071]), t = Math.min(.02, .07 * Math.min(w, d) + .004);
  m.add(cap(T, t)); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.add(cap([B[i], B[j], T[j], T[i]], t)); } return m;
};
// Solid between a top polygon and a bottom polygon (both counter-clockwise seen from above).
export function prism(top, bot, color, mat = mats.plain, uvScale = 0, snow = 0) {
  const p = [], uv = [], n = top.length, tri = (...v) => v.forEach(q => p.push(...q));
  for (let i = 1; i < n - 1; i++) { tri(top[0], top[i], top[i + 1]); tri(bot[0], bot[i + 1], bot[i]); uv.push(...Array(12).fill(.001)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(bot[i], bot[j], top[j], bot[i], top[j], top[i]); const W = Math.hypot(top[j][0] - top[i][0], top[j][2] - top[i][2]) || 1, ex = (top[j][0] - top[i][0]) / W, ez = (top[j][2] - top[i][2]) / W, U = q => [((q[0] - top[i][0]) * ex + (q[2] - top[i][2]) * ez) * uvScale + 8, (q[1] - bot[i][1]) * uvScale]; for (const q of [bot[i], bot[j], top[j], bot[i], top[j], top[i]]) uv.push(...U(q)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = mesh(g, color, mat); if (snow && n === 4) m.add(cap(top, snow, 0)); return m;
}
// Collapse hundreds of static meshes into one draw call per material.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), by = new Map(), out = new THREE.Group();
  group.traverse(o => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); } });
  for (const [m, gs] of by) { const me = new THREE.Mesh(mergeGeometries(gs), m); me.castShadow = me.receiveShadow = true; out.add(me); } return out;
}
export const at = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };
export const group = (...c) => { const g = new THREE.Group(); if (c.length) g.add(...c); return g; };
