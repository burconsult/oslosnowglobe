import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { shared, smooth, initMats, setGlow, crowd } from './kit.js';
import { setRenderer } from './surfaces.js';
import { roomLight } from './room.js';
import { R, G } from './size.js';
import { makeCab } from './tram.js';
import { buildCity } from './city.js';
import { buildBase, buildDesk, buildAurora, GlassPass, GRADE } from './globe.js';
import { heightMap, buildSnow } from './snow.js';
import { buildLive } from './live.js';
import { lensed, lensU } from './refract.js';
import { sound } from './sound.js';

// These are exposure and light levels in the room's units.
export const MOODS = {
  day:   { sun: '#fff4e6', sunI: 1.15, dir: [-9, 6.2, 4.2], env: 1, glow: .30, pts: .16, exp: 2.25, aur: 0, cnd: 1.0, deep: '#0b1a1e', lamp: 5.5 },
  dusk:  { sun: '#ffb070', sunI: .09, dir: [-8, 5.5, -3], env: 1, glow: .26, pts: .15, exp: 3.4, aur: 0, cnd: 2.6, deep: '#03080b', lamp: 13 },
  night: { sun: '#ff9a55', sunI: .012, dir: [3, 5.5, -8], env: 1, glow: .115, pts: .05, exp: 6.2, aur: .10, cnd: .75, deep: '#010304', lamp: 14 }
};

export function buildWorld(stage, compact) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  if (!renderer.extensions.has('EXT_color_buffer_float')) {
    throw new Error('Floating-point render targets unavailable');
  }
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  setRenderer(renderer, compact);
  initMats();
  crowd();
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .03, 140);
  const globe = new THREE.Group(), city = new THREE.Group();
  city.position.y = G;
  globe.add(city);
  scene.add(globe);
  const up = buildCity(city, compact), base = buildBase(), desk = buildDesk(), aurora = buildAurora();
  globe.add(base);
  scene.add(desk.g);
  const snow = buildSnow(heightMap(renderer, city, up.staticMeshes));
  globe.add(snow.mesh);
  city.traverse(o => o.isMesh && lensed(o.material));
  lensed(snow.mesh.material);
  lensed(base.userData.bowl.material);

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  const shadowSize = compact ? 2048 : 4096;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -11, near: 1, far: 44 });
  sun.shadow.bias = -.0005;
  sun.shadow.normalBias = .012;
  sun.shadow.radius = 5;
  sun.target.position.y = G;
  // Warm fill on the nameplate, cold reflected light under the aurora.
  const lamp = new THREE.PointLight(0xffc889, 0, 21);
  lamp.position.set(1.5, 2, 14);
  const skyLight = new THREE.PointLight(0x75c6ff, 0, 10);
  skyLight.position.set(-1.5, 3.8, -.7);
  scene.add(sun, sun.target, lamp, skyLight);

  const cab = makeCab();
  scene.add(cab);
  const live = buildLive(renderer, compact);
  scene.add(live.dome);
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
  const glass = new GlassPass(scene, cam, aurora, compact);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .1, .7, .9);
  const grade = new ShaderPass(GRADE);
  comp.addPass(glass);
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  comp.addPass(new SMAAPass(4, 4));
  comp.addPass(grade);

  let mood, pending = null, dip = 0;
  function applyMood(name) {
    if (!Object.hasOwn(MOODS, name)) return;
    dip = 0;
    pending = null;
    grade.uniforms.fade.value = 1;
    if (mood === name) return;
    mood = name;
    const c = MOODS[name];
    lamp.intensity = c.lamp;
    skyLight.intensity = name === 'night' ? .92 : 0;
    if (name !== 'night') snow.rose.clear();
    scene.environment = roomLight(renderer, name, compact);
    live.mood(name, scene.environment);
    glass.u.tE.value = live.texture;
    scene.environmentIntensity = c.env;
    scene.traverse(o => {
      const m = o.material;
      if (m?.isMeshStandardMaterial && m.envMapIntensity !== 1) {
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = scene.environment;
      }
    });
    sun.color.set(c.sun);
    sun.intensity = c.sunI;
    sun.position.set(...c.dir).normalize().multiplyScalar(20);
    setGlow(c.glow);
    up.terrain.material.emissiveIntensity = up.terrain.material.userData.glow * c.glow;
    up.clockM.emissiveIntensity = c.glow * .9;
    up.lights.forEach(l => l.intensity = l.userData.i * c.pts);
    desk.lights.forEach(l => l.intensity = c.cnd * 6);
    desk.flame.emissiveIntensity = c.cnd * 7;
    desk.wax.emissiveIntensity = c.cnd * .10;
    up.water.material.uniforms.deep.value.set(c.deep);
    renderer.toneMappingExposure = c.exp;
    glass.u.aur.value = c.aur ? 1 : 0;
    aurora.u.k.value = c.aur;
    bloom.threshold = 1.2 / c.exp;
    const u = scene.environment.userData.up;
    glass.u.desk.value.setRGB(u.r * .16, u.g * .085, u.b * .05);
    renderer.shadowMap.needsUpdate = true;
  }

  function transition(name) {
    if (Object.hasOwn(MOODS, name)) pending = name === mood ? null : name;
  }
  function updateLight(dt) {
    if (pending) {
      dip = Math.min(1, dip + dt * 4);
      if (dip === 1) {
        applyMood(pending);
        dip = 1;
      }
    } else dip = Math.max(0, dip - dt * 2.2);
    grade.uniforms.fade.value = 1 - smooth(0, 1, dip);
  }

  let tick = 0, shakeAge = 10, amplitude = 0;
  function shake(force, angle, magic) {
    amplitude = force;
    shakeAge = 0;
    const s = snow.st;
    s.E = Math.min(1.25, s.E + force);
    s.wx += (snow.random() - .5) * 3;
    s.wz += (snow.random() - .5) * 3;
    s.wy += (snow.random() < .5 ? -1 : 1) * 1.5 * force;
    if (magic) snow.rose.start(angle);
  }
  function settle() {
    shakeAge = 10;
    snow.reset();
    up.ferryYaw = undefined;
    renderer.shadowMap.needsUpdate = true;
    shared.uSnow.value = 1;
  }
  function precipitation(time, dt) {
    const E = snow.st.E;
    const target = E > .35 ? .12 : 1;
    shared.uSnow.value += (target - shared.uSnow.value) * (1 - Math.exp(-dt * (target === 1 ? .16 : 2.2 * E)));
    snow.step(time, dt);
  }
  function advanceSnow(time, elapsed) {
    // Seeking into a shake should show its proper phase immediately.
    shakeAge = elapsed;
    for (let left = elapsed; left > 1e-8; left -= 1 / 30) {
      const dt = Math.min(left, 1 / 30);
      precipitation(time - left + dt, dt);
    }
  }
  function step(time, dt, mode, still) {
    updateLight(dt);
    aurora.u.t.value = glass.u.t.value = grade.uniforms.t.value = time;
    live.update(time, dt === 0);
    if (tick++ % 3 === 0 || shakeAge < .7) renderer.shadowMap.needsUpdate = true;
    desk.flames.forEach((f, i) => {
      const k = 1 + .07 * Math.sin(time * 9 + i * 4) + .05 * Math.sin(time * 23 + i);
      f.scale.set(1, k, 1);
      f.rotation.z = .04 * Math.sin(time * 3 + i * 2);
    });

    shakeAge += dt;
    const outside = mode === 'globe' || mode === 'tour';
    const e = still ? 0 : amplitude * Math.exp(-shakeAge * 2.6) * smooth(0, .08, shakeAge) * (outside ? 1 : .12);
    globe.position.set(Math.sin(shakeAge * 27) * .34 * e, Math.abs(Math.sin(shakeAge * 15)) * .5 * e,
      Math.cos(shakeAge * 21) * .16 * e);
    globe.rotation.set(Math.sin(shakeAge * 19) * .05 * e, Math.sin(shakeAge * 13) * .1 * e,
      Math.sin(shakeAge * 24 + 1) * .085 * e);
    glass.u.C.value.copy(globe.position);
    aurora.g.position.copy(globe.position);
    const E = snow.st.E;
    sound.wind(E * .9 + (mode === 'tram' ? .1 : .03));
    up.update(time, dt, mode !== 'jump' && mode !== 'tour');
    snow.eye.copy(cam.position).sub(globe.position);
    precipitation(time, dt);
  }

  function render(dt) {
    lensU.lensC.value.copy(globe.position);
    lensU.lensK.value = smooth(R + .02, R + 2.2, cam.position.distanceTo(globe.position));
    comp.render(dt);
  }
  return { scene, globe, city, up, snow, cam, cab, live, aurora, renderer, glass, bloom, comp,
    shake, settle, advanceSnow, step, render, applyMood, transition, get mood() { return mood; },
    get changing() { return !!pending || dip > 0; } };
}
