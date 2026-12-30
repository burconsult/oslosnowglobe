// Spruces built needle by needle, the way bottle-brush trees are made for model railways.
import * as THREE from 'three';
import { rnd, mix } from './kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
class Soup { constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, na, nb, nc, ca, cb, cc) { this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); this.n.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z); this.c.push(...ca, ...cb, ...cc); }
  geo() { const g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('uv', new Float32Array(this.p.length / 3 * 2), 2); return g; } }
const green = (f = 0) => { const k = mix(.6, 1.5, rnd()), a = [.020 * k, .058 * k, .026 * k]; return a.map((v, i) => mix(v, [.78, .84, .88][i], f)); }, WHITE = [.86, .90, .94];
export function spruce({ h = .32, r = .1, tiers = 9, branches = 8, needles = 4, len = .030, wid = .0058, snow = .55, frost = .14, tips = null }) {
  const s = new Soup(), o = V(), q = V(), bark = [.05, .028, .016];
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = (i + 1) / 5 * 6.283, w = h * .022, A = V(Math.cos(a) * w, 0, Math.sin(a) * w), B = V(Math.cos(b) * w, 0, Math.sin(b) * w); s.tri(A, V(0, h, 0), B, A.clone().normalize(), UP, B.clone().normalize(), bark, bark, bark); }
  for (let k = 0; k < tiers; k++) { const f = k / tiers, y = h * (.13 + .85 * f), L0 = r * (1 - f) ** .9 + r * .05, nb = Math.max(4, Math.round(branches * (1 - .45 * f)));
    for (let b = 0; b < nb; b++) { const a = (b + rnd() * .6) / nb * 6.283 + k * 2.4, L = L0 * mix(.8, 1.12, rnd()), d = V(Math.cos(a), 0, Math.sin(a)), side = V(-d.z, 0, d.x), y0 = y + (rnd() - .5) * h / tiers * .7, droop = .42 - .5 * f;
      const at = t => V(d.x * L * t, y0 - L * droop * t + L * .22 * t * t, d.z * L * t);
      for (let j = 0; j <= needles; j++) { const t = (j + .6) / (needles + .6), c = at(t), l = len * mix(.75, 1.2, rnd()) * (1 - .3 * f), fr = rnd() < frost ? rnd() * .8 : 0;
        for (const g of j === needles ? [0] : [-1, 1]) { const tip = c.clone().addScaledVector(d, l * (g ? .65 : 1)).addScaledVector(side, g * l * .8); tip.y += (rnd() - .55) * l * .5; const A = c.clone().addScaledVector(g ? d : side, -wid), B = c.clone().addScaledVector(g ? d : side, wid), n = d.clone().multiplyScalar(.6).addScaledVector(side, g * .35).addScaledVector(UP, .75).normalize(); s.tri(A, B, tip, n, n, n, green(), green(), green(fr)); } }
      if (rnd() < snow) { const A = at(.18), T = at(1.0), M = at(.66), w = L * mix(.11, .22, rnd()), u = L * .10 + len * .18; A.y += len * .1; T.y += len * .12; const l = at(.64).addScaledVector(side, w), rr = at(.64).addScaledVector(side, -w); l.y += len * .02; rr.y += len * .02; M.y += u; const N = v => v.clone().sub(M).multiplyScalar(6).addScaledVector(UP, L * 3).normalize();
        for (const [x, z] of [[A, l], [l, T], [T, rr], [rr, A]]) s.tri(x, z, M, N(x), N(z), UP, WHITE, WHITE, WHITE); }
      tips?.push(at(1.02)); } }
  for (let i = 0; i < 6; i++) { const a = i * 1.05, A = V(Math.cos(a) * wid, h * .95, Math.sin(a) * wid), B = V(-Math.cos(a) * wid, h * .95, -Math.sin(a) * wid); s.tri(A, B, V(Math.cos(a) * len * .2, h + len * .5, Math.sin(a) * len * .2), UP, UP, UP, green(), green(), green(.4)); }
  return s.geo();
}
// A cut sprig lying on the table, needles as thin folded blades.
export function sprig(L = 7, sub = 9) {
  const s = new Soup(), twig = (o, d, len, dens, lift) => { const side = V(-d.z, 0, d.x), N = Math.round(len * dens), at = t => o.clone().addScaledVector(d, len * t).addScaledVector(side, Math.sin(t * 2.2) * len * .06).addScaledVector(UP, lift * Math.sin(t * 2.6)), bark = [.075, .04, .022];
    for (let i = 0; i < 14; i++) { const A = at(i / 14), B = at((i + 1) / 14), w = .055 * (1 - i / 18); for (let k = 0; k < 5; k++) { const e = x => side.clone().multiplyScalar(Math.cos(x) * w).addScaledVector(UP, Math.sin(x) * w), p = k / 5 * 6.283, q = (k + 1) / 5 * 6.283, n = e(p).normalize(), m = e(q).normalize(); s.tri(A.clone().add(e(p)), A.clone().add(e(q)), B.clone().add(e(p)), n, m, n, bark, bark, bark); s.tri(A.clone().add(e(q)), B.clone().add(e(q)), B.clone().add(e(p)), m, m, n, bark, bark, bark); } }
    for (let i = 0; i < N; i++) { const t = (i + rnd()) / N, c = at(t), a = rnd() * 6.283, out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a) * .7 + .12), l = mix(.42, .66, rnd()) * (1 - .35 * t), dir = out.multiplyScalar(.8).addScaledVector(d, .75).normalize(), w = dir.clone().cross(UP).normalize().multiplyScalar(.017), tip = c.clone().addScaledVector(dir, l), mid = c.clone().addScaledVector(dir, l * .45).addScaledVector(UP, .012); if (tip.y < .03) tip.y = .03; const n = UP.clone().addScaledVector(w, 14).normalize(), m = UP.clone().addScaledVector(w, -14).normalize(), g = green(), g2 = green().map(v => v * 1.5); s.tri(c, mid.clone().add(w), tip, n, n, n, g, g, g2); s.tri(c, tip, mid.clone().sub(w), m, m, m, g, g2, g); } };
  twig(V(0, .1, 0), V(1, 0, 0), L, 95, .25); for (let i = 0; i < sub; i++) { const t = .12 + .75 * i / sub, g = i % 2 ? 1 : -1, a = g * mix(.55, .8, rnd()); twig(V(L * t, .16 + .18 * Math.sin(t * 2.6), Math.sin(t * 2.2) * L * .06), V(Math.cos(a), 0, Math.sin(a)), L * .46 * (1 - t * .55), 95, .16); } return s.geo();
}
