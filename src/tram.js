// The little blue Christmas tram. Paint the side panels once at startup,
// with a separate mask so only windows and destination boards emit light.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, group, bake, canvas, tex, mats, cyl, extrude } from './kit.js';
import { tramCurve, height } from './terrain.js';

const blue = '#2189c6', rim = '#294458', dark = '#16263a';
const part = (w, h, d, tint, x, y, z, material = mats.smooth) =>
  mesh(new THREE.BoxGeometry(w, h, d), tint, material, x, y, z);

function paintWindows(emission) {
  return tex(canvas(1024, 384, c => {
    const rect = (x, y, w, h, color) => {
      c.fillStyle = emission ? '#000' : color;
      c.fillRect(x, y, w, h);
    };
    rect(0, 0, 1024, 384, blue);
    rect(0, 14, 1024, 9, '#abdbed');
    rect(0, 32, 1024, 202, dark);
    rect(0, 227, 1024, 15, '#d9f4ff');
    rect(0, 359, 1024, 9, '#b7dce5');
    for (let i = 0; i < 8; i++) {
      const x = 10 + 126 * i;
      const door = i === 1 || i === 2;
      if (door) {
        rect(x - 6, 22, 125, 360, dark);
        rect(x, 29, 113, 345, '#65afd5');
      }
      const glow = c.createLinearGradient(0, 50, 0, 218);
      glow.addColorStop(0, '#ffe4a1');
      glow.addColorStop(1, '#c9793a');
      c.fillStyle = glow;
      c.beginPath();
      c.roundRect(x + 5, 46, 101, 166, 9);
      c.fill();
      rect(x + 5, 67, 101, 6, dark);
      rect(x + 81, 72, 5, 137, '#926d38');
      if (!door) {
        for (const sign of [-1, 1]) {
          const px = x + 49 + sign * 25;
          const top = 134 + 12 * Math.sin(i * 9 + sign * 12);
          if (top < 128) continue;
          c.fillStyle = emission ? '#20170c' : '#614d3d';
          c.beginPath();
          c.arc(px, top, 16, 0, Math.PI * 2);
          c.fill();
          c.beginPath();
          c.roundRect(px - 22, top + 15, 44, 197 - top, [16, 16, 0, 0]);
          c.fill();
        }
      } else {
        rect(x + 8, 326, 98, 7, '#2c5e77');
        rect(x + (i === 1 ? 91 : 16), 220, 7, 61, '#232d37');
      }
    }
    rect(403, 43, 237, 67, '#131923');
    c.fillStyle = '#ffcc73';
    c.font = 'bold 31px sans-serif';
    c.fillText('24  SLØYFA', 420, 87);
    if (!emission) {
      c.font = '600 43px sans-serif';
      c.fillStyle = '#f8f3e9';
      c.fillText('O S L O', 620, 315);
    }
  }));
}

function carriage(head, panel) {
  const car = group(
    part(.087, .019, .286, dark, 0, .024, 0),
    mesh(new RoundedBoxGeometry(.1, .117, .311, 2, .009), blue, mats.smooth, 0, .09, 0),
    mesh(new RoundedBoxGeometry(.101, .013, .297, 2, .005), '#dae7f1', mats.smooth, 0, .149, 0),
    part(.062, .011, .123, '#71818c', 0, .159, 0)
  );
  for (const side of [-1, 1]) {
    const plane = new THREE.PlaneGeometry(.296, .111).rotateY(side * Math.PI / 2);
    car.add(mesh(plane, '#fff', panel, side * .0502, .088, 0));
    for (const z of [-.11, -.075, .075, .11]) {
      const wheel = new THREE.CylinderGeometry(.016, .016, .011, 12).rotateZ(Math.PI / 2);
      car.add(mesh(wheel, '#20232a', mats.smooth, .038 * side, .016, z));
    }
    if (head !== side) {
      car.add(part(.085, .095, .013, dark, 0, .083, side * .158));
      continue;
    }
    car.add(part(.088, .052, .004, dark, 0, .101, head * .155),
      part(.062, .013, .004, dark, 0, .136, head * .155),
      part(.036, .006, .005, '#fff', 0, .136, head * .156, mats.glowWarm),
      part(.084, .007, .005, '#d6ecf0', 0, .072, head * .155),
      part(.084, .008, .014, dark, 0, .031, head * .155));
    for (const x of [-.032, .032]) {
      car.add(part(.017, .01, .006, '#fff', x, .052, head * .155,
        head > 0 ? mats.glowWhite : mats.glowRed));
    }
  }
  if (!head) {
    // Two sprung arms and a contact shoe above the centre carriage.
    for (const side of [-1, 1]) {
      const low = part(.004, .005, .087, rim, side * .015, .184, 0);
      low.rotation.x = -.54;
      const high = part(.004, .004, .098, rim, side * .015, .226, -.007);
      high.rotation.x = .43;
      car.add(low, high);
    }
    car.add(part(.079, .004, .009, dark, 0, .247, -.051));
  }
  return bake(car);
}

export function makeTrams(moving) {
  const panel = new THREE.MeshStandardMaterial({
    map: paintWindows(false), emissiveMap: paintWindows(true), emissive: 0xffffff, roughness: .48
  });
  panel.userData.e = 1.7;
  mats.tram = panel;
  const cars = [carriage(1, panel), carriage(0, panel), carriage(-1, panel)];
  const sets = [cars, cars.map(c => c.clone())];
  for (const train of sets) moving.add(...train);

  const length = tramCurve.getLength();
  function position(t, distance = 0) {
    const f = THREE.MathUtils.euclideanModulo(t * .021 + distance / length, 1);
    const p = tramCurve.getPointAt(f);
    p.y = height(p.x, p.z);
    return p;
  }
  function update(time, headlamps) {
    sets.forEach((train, j) => train.forEach((car, i) => {
      const offset = j * length / 2 - i * .325;
      const front = position(time, offset + .11);
      const back = position(time, offset - .11);
      if (i === 0) {
        const dx = front.x - back.x, dz = front.z - back.z;
        const d = Math.hypot(dx, dz);
        headlamps[j].set(front.x, front.z, dx / d, dz / d);
      }
      car.position.lerpVectors(front, back, .5);
      car.lookAt(moving.localToWorld(front));
    }));
  }
  return { position, update };
}

export function decorateRoute(sc, lights) {
  const post = '#293740';
  const point = (r, material, detail = 6) => mesh(new THREE.SphereGeometry(r, detail, detail), '#fff', material);
  const positions = tramCurve.getSpacedPoints(46);
  for (let i = 0; i < 46; i++) {
    const p = positions[i], tangent = positions[i + 1].clone().sub(p).normalize();
    const yaw = -Math.atan2(tangent.z, tangent.x);
    const festive = i % 4 === 1;
    const top = height(p.x, p.z) + .427;
    for (const side of [-1, 1]) {
      if (!festive && side !== (i % 2 ? -1 : 1)) continue;
      const x = p.x - tangent.z * .154 * side, z = p.z + tangent.x * .154 * side;
      const y = height(x, z);
      const light = point(.014, mats.glowWarm, 8);
      light.position.set(x, y + .2, z);
      sc.add(cyl(.004, .006, festive ? top - y : .2, post, x, y, z, mats.plain, 6),
        cyl(.012, .014, .038, post, x, y, z, mats.plain, 8),
        cyl(.015, .006, .012, post, x, y + .177, z, mats.plain, 8),
        light, cyl(.003, .019, .013, post, x, y + .211, z, mats.plain, 8),
        cyl(.002, .015, .01, '#f6fafd', x, y + .216, z, mats.smooth, 8));
      lights.push([x, z, .36, .78]);
    }
    if (!festive) continue;
    const arch = group();
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -.154),
      new THREE.Vector3(0, -.083, 0), new THREE.Vector3(0, 0, .154));
    arch.add(mesh(new THREE.TubeGeometry(curve, 16, .0026, 4, false), '#224536'));
    for (let n = 1; n < 18; n++) {
      const bulb = point(n === 9 ? .006 : .004, n % 3 ? mats.glowWhite : mats.glowWarm);
      bulb.position.copy(curve.getPoint(n / 18));
      arch.add(bulb);
    }
    const star = new THREE.Shape();
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8, radius = j % 2 ? .011 : .025;
      star[j ? 'lineTo' : 'moveTo'](Math.cos(a) * radius, Math.sin(a) * radius);
    }
    const ornament = extrude(star, .003);
    arch.add(mesh(ornament.rotateY(Math.PI / 2), '#fff', mats.glowWarm, 0, -.066, 0));
    arch.position.set(p.x, top, p.z);
    arch.rotation.y = yaw;
    sc.add(arch);
  }
}

// Driver's cab in front of the eye. Leave the rails, street and skyline open.
// X and Y are fitted to the windscreen when the lens changes.
export function makeCab() {
  const cab = group(
    part(2.15, 1.17, .12, blue, 0, -1.42, -1),
    part(2.15, .045, .13, dark, 0, -.837, -1),
    part(2.15, .026, .133, '#e3c397', 0, -.87, -1),
    part(2.18, 1.22, .115, dark, 0, 1.57, -1),
    part(2.18, .136, 2.19, '#2f2422', 0, 1.055, .02),
    part(2.18, .15, 2.19, dark, 0, -1.14, .02),
    part(2.16, .13, .33, rim, 0, -.932, -.85),
    part(2.18, 1.1, .13, blue, 0, -1.39, 1.05)
  );
  for (const side of [-1, 1]) {
    const pillar = group(
      part(.094, 2.35, .057, blue, 0, 0, 0),
      part(.036, 2.35, .074, dark, -side * .052, 0, 0),
      part(.01, 2.35, .03, '#c7ced0', -side * .048, 0, .035)
    );
    pillar.rotation.z = side * .038;
    pillar.position.set(side * 1.02, 0, -1);
    const grip = cyl(.016, .016, 2.02, '#deb161', side * .967, -.91, -.924, mats.metal, 12);
    grip.rotation.z = side * .038;
    cab.add(pillar, grip,
      part(.10, .38, 2.14, blue, side * 1.047, -1.023, 0),
      part(.12, .04, 2.14, dark, side * 1.047, -.83, 0),
      part(.09, 1.96, .09, dark, side * 1.043, 0, 1.014));
    for (const corner of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(.95 * side, corner > 0 ? .72 : -.64, -.993),
        new THREE.Vector3(.974 * side, corner > 0 ? .997 : -.845, -.993),
        new THREE.Vector3(.714 * side, corner > 0 ? .997 : -.845, -.993));
      cab.add(mesh(new THREE.TubeGeometry(curve, 12, .04, 8), dark));
    }
  }

  // A short windscreen wiper at rest on the lower ledge.
  const wiper = part(.59, .014, .016, dark, .58, -.734, -.94);
  const arm = part(.33, .012, .017, dark, .435, -.78, -.934);
  wiper.rotation.z = .083;
  arm.rotation.z = .305;
  cab.add(wiper, arm);

  const blank = mesh(new RoundedBoxGeometry(.48, .18, .125, 2, .045), dark, mats.smooth, -.58, -.80, -.89);
  blank.rotation.x = -.19;
  cab.add(blank);
  for (let i = 0; i < 5; i++) {
    cab.add(part(.03, .02, .018, '#fff', -.73 + .049 * i, -.739, -.825,
      i === 0 ? mats.glowRed : i === 1 || i === 3 ? mats.glowWarm : mats.metal));
  }
  const handle = group(
    part(.012, .18, .012, '#babfc4', 0, .08, 0, mats.metal),
    mesh(new RoundedBoxGeometry(.086, .049, .052, 3, .023), '#963628', mats.smooth, 0, .164, 0)
  );
  handle.position.set(-.47, -.742, -.878);
  handle.rotation.z = -.28;
  cab.add(handle);
  const cockpit = bake(cab);
  cockpit.children.forEach(child => { child.castShadow = child.receiveShadow = false; });
  cockpit.visible = false;
  return cockpit;
}
