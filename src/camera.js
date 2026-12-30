import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TABLE } from './globe.js';
import { R, G, height } from './terrain.js';
import { IOR } from './refract.js';
import { mix, smooth } from './kit.js';
import { PLACES } from './city.js';

export function cameraRig(world, calm, still) {
  const { cam, renderer, glass, snow, city, globe, cab } = world;
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: .065, enablePan: false,
    minDistance: .55, rotateSpeed: .6, zoomSpeed: .7, maxDistance: 39, maxPolarAngle: 1.6 });
  let flight = null, idle = 0, lastArc = 0, lensPose = null;
  const point = new THREE.Vector3(), start = new THREE.Vector3(), direction = new THREE.Vector3();
  const from = new THREE.Quaternion(), to = new THREE.Quaternion(), aim = new THREE.Matrix4();

  function reset() {
    idle = 0;
    flight = lensPose = null;
    cab.visible = false;
    ctl.enabled = false;
    ctl.autoRotate = false;
    // Flush any residual orbit momentum before the next camera takes over.
    const position = cam.position.clone(), orientation = cam.quaternion.clone();
    ctl.enableDamping = false;
    ctl.update();
    ctl.enableDamping = true;
    cam.position.copy(position);
    cam.quaternion.copy(orientation);
  }

  function setLens(angle) {
    if (cam.fov === angle) return;
    cam.fov = angle;
    cam.updateProjectionMatrix();
  }

  function setView(view) {
    cam.position.copy(view.p);
    ctl.target.copy(view.t);
    cam.lookAt(ctl.target);
    setLens(view.f);
    cab.visible = !!view.cab;
    if (view.cab) {
      const half = .11 * Math.tan(THREE.MathUtils.degToRad(view.f * .5));
      cab.scale.set(half * cam.aspect, half, .11);
      cab.position.copy(cam.position);
      cab.quaternion.copy(cam.quaternion);
    }
    lensPose = view;
  }

  // Start each flight from the actual camera pose, even when leaving a moving tram.
  function flyTo(view, duration, arc = 0, then = null) {
    reset();
    start.copy(cam.position);
    from.copy(cam.quaternion);
    to.setFromRotationMatrix(aim.lookAt(view.p, view.t, cam.up));
    flight = {
      view, elapsed: 0, duration: calm ? 0 : duration, arc, then, fov: cam.fov,
      distance: Math.max(.12, cam.position.distanceTo(ctl.target))
    };
  }

  function advance(dt) {
    const f = flight;
    f.elapsed += dt;
    const u = f.duration ? Math.min(1, f.elapsed / f.duration) : 1;
    const k = u ** 3 * (10 - 15 * u + 6 * u * u);
    const end = f.view;
    cam.position.lerpVectors(start, end.p, k);
    cam.position.y += 4 * k * (1 - k) * f.arc;
    if (f.arc > 0) {
      // Look along the rising arc during close cross-town journeys.
      cam.quaternion.slerpQuaternions(from, to, k);
      cam.rotateX(-Math.sin(k * Math.PI) * .23);
    } else cam.quaternion.slerpQuaternions(from, to, k);
    const length = mix(f.distance, end.p.distanceTo(end.t), k);
    ctl.target.copy(cam.position).addScaledVector(cam.getWorldDirection(direction), length);
    setLens(mix(f.fov, end.f, k));
    if (u < 1) return;
    setView(end);
    flight = null;
    idle = 0;
    f.then?.();
  }

  function orbit(dt, mode, dragging) {
    lensPose = null;
    cab.visible = false;
    if (dragging) idle = 0;
    else idle += dt;
    ctl.autoRotate = !calm && !still && idle > 6 && mode === 'globe';
    ctl.autoRotateSpeed = .3;
    ctl.maxPolarAngle = mode === 'globe' ? 1.6 : 1.52;
    ctl.update(dt);
    const azimuth = Math.atan2(cam.position.x, cam.position.z);
    const arc = THREE.MathUtils.euclideanModulo(azimuth - lastArc + Math.PI, 2 * Math.PI) - Math.PI;
    if (dragging && mode === 'globe') {
      snow.st.wy = THREE.MathUtils.clamp(snow.st.wy - arc * .5, -2.4, 2.4);
      snow.st.E = Math.min(1.25, snow.st.E + Math.max(0, Math.abs(arc) - .01) * .9);
    }
    lastArc = azimuth;
    const limit = cam.position.length() < R * .97 ? G + height(cam.position.x, cam.position.z) + .12 : TABLE + .5;
    if (cam.position.y < limit) {
      cam.position.y = limit;
      cam.lookAt(ctl.target);
    }
  }

  function focus(immediate = false, dt = 0) {
    const distance = cam.position.distanceTo(ctl.target);
    const outer = smooth(R - .2, R + 1.7, cam.position.distanceTo(globe.position));
    const cityFocus = cam.position.distanceTo(point.set(-.2, -1.5, 1.2));
    const aperture = (.46 - .28 * snow.rose.brightness) * Math.min(1.2, distance / 22);
    const focus = lensPose?.foc ?? mix(distance, cityFocus, outer);
    const iris = lensPose?.ap ?? mix(.026 * distance, aperture, outer);
    const blend = immediate ? 1 : 1 - Math.exp(-dt * 9);
    glass.u.foc.value = mix(glass.u.foc.value, focus, blend);
    glass.u.ap.value = mix(glass.u.ap.value, iris, blend);
  }

  const raycaster = new THREE.Raycaster(), ray = new THREE.Ray(), normal = new THREE.Vector3();
  const ball = new THREE.Sphere(globe.position, R);
  const ndc = new THREE.Vector2(), inverse = new THREE.Matrix4(), hit = new THREE.Vector3();
  const boxes = PLACES.map(place => new THREE.Box3().setFromCenterAndSize(
    new THREE.Vector3(...place.at), new THREE.Vector3(...place.size).multiplyScalar(2)));
  function pick(x, y) {
    ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2);
    raycaster.setFromCamera(ndc, cam);
    ray.copy(raycaster.ray);
    const amount = smooth(R + .02, R + 2.2, cam.position.distanceTo(globe.position));
    if (amount > 0) {
      // Trace the mouse ray through the same water surface as the vertex lens.
      if (!ray.intersectSphere(ball, hit)) return null;
      normal.subVectors(hit, globe.position).normalize();
      const eta = 1 / mix(1, IOR, amount);
      const cosine = -normal.dot(ray.direction);
      const bend = eta * cosine - Math.sqrt(1 - eta * eta * (1 - cosine * cosine));
      ray.origin.copy(hit);
      ray.direction.multiplyScalar(eta).addScaledVector(normal, bend).normalize();
    }
    ray.applyMatrix4(inverse.copy(city.matrixWorld).invert());
    let closest = null, near = Infinity;
    for (let i = 0; i < boxes.length; i++) {
      if (!ray.intersectBox(boxes[i], hit)) continue;
      const d = hit.distanceToSquared(ray.origin);
      if (d < near) { near = d; closest = PLACES[i]; }
    }
    return closest;
  }
  return { ctl, setView, setLens, flyTo, advance, orbit, focus, pick, reset,
    get flying() { return !!flight; },
    wake() { idle = 0; ctl.autoRotate = false; }
  };
}
