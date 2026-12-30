// A Selbu rose in fifteen stitches. The cuff, the airborne snow and the
// postal cancellation all use the same pattern.
import * as THREE from 'three';
import { smooth } from './kit.js';

export const ROSE = [
  '.......#.......',
  '......###......',
  '..##..#.#..##..',
  '..###.###.###..',
  '...###.#.###...',
  '....##.#.##....',
  '.###..###..###.',
  '##.#########.##'
];
export const stitches = [];
for (let y = 0; y < 15; y++) {
  for (let x = 0; x < 15; x++) {
    if (ROSE[Math.min(y, 14 - y)][x] === '#') stitches.push([x, y]);
  }
}
export const rosePath = stitches.map(([x, y]) => 'M' + x + ' ' + y + 'h1v1h-1z').join('');

export function makeRose(mesh, random) {
  const count = Math.min(mesh.count, 3800);
  const target = new Float32Array(3 * count);
  const phase = new Float32Array(mesh.count).fill(-1);
  for (let i = 0; i < count; i++) {
    const [x, y] = stitches[i % stitches.length];
    const a = i * 3;
    target[a] = (x - 7 + (random() - .5) * .86) * .203;
    target[a + 1] = (7 - y + (random() - .5) * .86) * .203;
    target[a + 2] = (random() - .5) * .14 + .1 * Math.cos((x + y) * 1.6);
    phase[i] = random();
  }
  const light = { value: 0 }, time = { value: 0 };
  mesh.geometry.setAttribute('stitch', new THREE.InstancedBufferAttribute(phase, 1));
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.roseLight = light;
    shader.uniforms.roseTime = time;
    shader.vertexShader = 'attribute float stitch; varying float spark;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nspark=stitch;');
    shader.fragmentShader = 'uniform float roseLight,roseTime; varying float spark;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        if(spark>=0. && roseLight>0.){
          float glint=pow(max(0.,sin(roseTime*(4.+spark*3.)+spark*360.)),12.);
          vec3 ice=mix(vec3(.50,.77,1.),vec3(1.,.76,.4),smoothstep(.6,.94,spark));
          outgoingLight+=ice*roseLight*(.34+glint*2.5);
        }
        #include <opaque_fragment>`);
  };

  // Bind a subset of real flakes to a moving target with a damped spring.
  // Let them drift back into the fluid a handful at a time.
  let facing = 0, elapsed = Infinity, sn = 0, cs = 1, lift = 0, decay = 0;
  return {
    count,
    get brightness() { return light.value; },
    start(angle) { facing = angle; elapsed = 0; },
    clear() { elapsed = Infinity; light.value = 0; },
    step(dt) {
      if (elapsed > 5.9) { light.value = 0; return false; }
      elapsed += dt;
      time.value = elapsed;
      const angle = facing - .15 * Math.cos(elapsed * 1.5) + .52 * (1 - smooth(0, 2.4, elapsed));
      cs = Math.cos(angle);
      sn = Math.sin(angle);
      lift = 1.67 + .08 * Math.sin(elapsed * 2.3);
      decay = Math.exp(-10 * dt);
      light.value = smooth(.8, 2.4, elapsed) * (1 - smooth(4.1, 5.8, elapsed));
      return true;
    },
    guide(i, p, v, rest, dt) {
      const start = .17 + .92 * phase[i];
      const release = 4.05 + phase[i] * 1.28;
      if (elapsed < start || elapsed > release + dt) return false;
      const a = i * 3;
      rest[i] = -1;
      const x = target[a] * cs + target[a + 2] * sn;
      const z = target[a + 2] * cs - target[a] * sn;
      if (elapsed >= release) {
        v[a] = x * .6 + z;
        v[a + 1] = .3 + target[a + 1] * .55;
        v[a + 2] = z * .6 - x;
        return false;
      }
      const amount = smooth(start, start + .85, elapsed);
      // Exact solution for a critically damped spring over one simulation tick.
      for (let axis = 0; axis < 3; axis++) {
        const k = a + axis;
        const goal = axis === 0 ? x : axis === 1 ? target[k] + lift : z;
        const delta = p[k] - goal;
        const speed = v[k] + 10 * delta;
        const next = (v[k] - speed * 10 * dt) * decay;
        v[k] += (next - v[k]) * amount;
        p[k] += (v[k] * dt) * (1 - amount) + ((delta + speed * dt) * decay - delta) * amount;
      }
      return true;
    }
  };
}
