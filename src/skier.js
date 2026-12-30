// The jumper, race clock and snow spray share one time origin. +Z points down the track.
import * as THREE from 'three';
import { mesh, cyl, group, bake, mats, mix, smooth, extrude } from './kit.js';
import { JUMP, jumpAt, jumpDeck, jumpHill, height } from './terrain.js';

export const RUN = 2.35, FLIGHT = 1.55, BRAKE = 1.85;
export const TOUCHDOWN = RUN + FLIGHT;
export const RECORD = 144;
const START = .13, FINISH = 3.62;
const red = '#f83432', navy = '#182847', white = '#f9fbff';

export function scoreJump(seconds) {
  // Leave a short reaction window around the lip, even at low frame rates.
  const miss = Math.abs(seconds - RUN + .035);
  return Math.max(75, Math.round((145.5 - 74 * Math.pow(miss, 1.4)) * 10) / 10);
}

function oval(color, x, y, z, width, height, depth) {
  return mesh(new THREE.SphereGeometry(1, 14, 10).scale(width, height, depth), color, mats.smooth, x, y, z);
}

function makeSki() {
  const profile = new THREE.Shape();
  profile.moveTo(-.132, .001);
  profile.lineTo(.126, .001);
  profile.quadraticCurveTo(.148, .001, .16, .024);
  profile.quadraticCurveTo(.144, .01, .121, .009);
  profile.lineTo(-.132, .007);
  profile.closePath();
  const ski = extrude(profile, .017);
  ski.translate(0, 0, -.0085).rotateY(-Math.PI / 2);
  return bake(group(
    mesh(ski, '#ffcb26', mats.smooth),
    mesh(new THREE.BoxGeometry(.018, .003, .084), red, mats.smooth, 0, .009, -.083),
    mesh(new THREE.BoxGeometry(.018, .003, .042), navy, mats.smooth, 0, .01, .093),
    oval(navy, 0, .017, .005, .012, .011, .025),
    cyl(.011, .012, .012, white, 0, .022, 0, mats.smooth, 10)
  ));
}

function makeFigure() {
  const hips = group(bake(group(
    oval(red, 0, 0, 0, .028, .015, .016),
    oval(navy, 0, .003, 0, .027, .009, .017)
  )));
  const torso = bake(group(
    oval(red, 0, .027, 0, .023, .039, .017),
    oval(white, 0, .045, 0, .026, .023, .018),
    cyl(.014, .013, .012, navy, 0, .059, 0, mats.smooth, 10),
    oval('#db9169', 0, .077, .008, .015, .018, .017),
    oval(red, 0, .084, .003, .02, .021, .021),
    oval(white, 0, .09, .004, .019, .016, .02),
    oval(navy, 0, .08, .014, .019, .01, .015),
    oval('#e5a837', 0, .081, .021, .016, .007, .009)
  ));
  hips.add(torso);
  const figure = group(hips);
  const sides = [-1, 1].map(side => {
    const ski = makeSki();
    const shin = bake(group(cyl(.011, .009, .05, navy, 0, 0, 0, mats.smooth, 10),
      cyl(.0114, .0112, .017, red, 0, .027, 0, mats.smooth, 10)));
    const thigh = bake(group(cyl(.014, .011, .05, red, 0, 0, 0, mats.smooth, 10),
      oval(red, 0, 0, 0, .011, .011, .011)));
    const arm = bake(group(
      cyl(.011, .007, .061, red, 0, -.06, 0, mats.smooth, 10),
      cyl(.011, .009, .012, white, 0, -.024, 0, mats.smooth, 10),
      oval(red, 0, 0, 0, .011, .011, .011),
      oval(navy, 0, -.064, 0, .008, .012, .008)
    ));
    figure.add(ski, shin, thigh);
    torso.add(arm);
    arm.position.set(side * .025, .048, 0);
    return { side, ski, shin, thigh, arm };
  });

  function pose(t, incline, metres) {
    const airborne = smooth(RUN - .24, RUN + .18, t) * (1 - smooth(TOUCHDOWN - .32, TOUCHDOWN + .01, t));
    const tuck = 1 - smooth(RUN - .24, RUN + .06, t);
    const landing = smooth(TOUCHDOWN - .27, TOUCHDOWN, t) * (1 - smooth(TOUCHDOWN + .12, TOUCHDOWN + 1, t));
    const spread = smooth(TOUCHDOWN - .38, TOUCHDOWN + .02, t) * (1 - smooth(TOUCHDOWN + .7, TOUCHDOWN + 1.65, t));
    const shinAngle = .12 + .52 * tuck + .57 * airborne + .33 * landing;
    const thighAngle = -.16 - .98 * tuck + 1.04 * airborne - .59 * landing;
    const hipHeight = .025 + .05 * (Math.cos(shinAngle) + Math.cos(thighAngle));
    const hipZ = .05 * (Math.sin(shinAngle) + Math.sin(thighAngle));
    hips.position.set(0, hipHeight, hipZ);
    // On a long jump the skier turns towards the stand and waves a mitten.
    const salute = metres >= 135 ? smooth(5.05, 5.7, t) * (1 - smooth(6.62, 7.18, t)) : 0;
    torso.rotation.x = .13 + 1.06 * tuck + 1.13 * airborne + .28 * landing - incline * .42;
    torso.rotation.y = -.85 * salute;
    for (const { side, ski, shin, thigh, arm } of sides) {
      const stride = side * .027 * landing;
      ski.position.set(side * (.016 + .011 * airborne), 0, stride);
      ski.rotation.y = side * .245 * airborne;
      shin.position.set(ski.position.x, .025, stride);
      const kneeZ = hipZ / 2 + stride / 2 + .044 * tuck + .032 * landing + .008 * (1 - airborne);
      const kneeY = .025 + Math.sqrt(Math.max(.0005, .05 ** 2 - (kneeZ - stride) ** 2));
      thigh.position.set(ski.position.x, kneeY, kneeZ);
      shin.rotation.x = Math.atan2(kneeZ - stride, kneeY - .025);
      thigh.rotation.x = Math.atan2(hipZ - kneeZ, hipHeight - kneeY);
      shin.scale.y = Math.hypot(kneeY - .025, kneeZ - stride) / .05;
      thigh.scale.y = Math.hypot(hipHeight - kneeY, hipZ - kneeZ) / .05;
      thigh.rotation.z = side * .19 * airborne;
      const wave = side > 0 ? salute * (2.46 + .32 * Math.sin(14 * t)) : 0;
      arm.rotation.set(.12 + .24 * tuck, 0, side * (.13 + 1.45 * spread + wave));
    }
  }
  return { figure, pose };
}

function powder() {
  const count = 140;
  const flake = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshStandardMaterial({color: 0xf2f8ff, roughness: .65}), count);
  flake.frustumCulled = false;
  const tmp = new THREE.Matrix4();
  const random = i => Math.abs(Math.sin(130.7 * i + 48.7) * 871.7) % 1;
  function update(t, land) {
    flake.visible = t >= 0 && t < 1.35;
    if (!flake.visible) return;
    for (let i = 0; i < count; i++) {
      const delay = .68 * random(i * 3) ** 2;
      const age = t - delay, life = .24 + random(i * 3 + 1) * .42;
      const u = THREE.MathUtils.clamp(age / life, 0, 1);
      const strength = random(i * 3 + 2);
      const radius = (.002 + strength * .005) * (1 - u) * smooth(0, .1, u);
      const s = mix(land, FINISH, 1 - (1 - delay / BRAKE) ** 2) + age * (.45 - .65 * strength);
      const w = (i % 2 ? 1 : -1) * (.02 + u * (.09 + strength * .15));
      const [x, z] = jumpAt(s, w);
      tmp.makeScale(radius, radius, radius);
      tmp.setPosition(x, height(x, z) + .014 + u * (1 - u) * life * .84, z);
      flake.setMatrixAt(i, tmp);
    }
    flake.instanceMatrix.needsUpdate = true;
  }
  return { flake, update };
}

export function buildJump(up, moving) {
  const { figure, pose } = makeFigure();
  const spray = powder();
  const J = { t: -1, next: 5, phase: '', metres: 0 };
  up.jump = J;
  up.jumper = figure;
  moving.add(figure, spray.flake);
  up.cancelJump = () => {
    J.t = -1;
    J.phase = '';
    J.next = 9;
    figure.visible = spray.flake.visible = false;
    if (up.terrain) up.terrain.userData.contact.z = 0;
  };
  up.cancelJump();

  up.positionJump = (t, metres) => {
    const land = 1.6 + metres / RECORD * 1.35;
    J.t = t;
    J.land = land;
    J.metres = metres;
    J.k = Math.min(1, t / RUN);
    figure.visible = true;
    let s, y, incline;
    if (t < RUN) {
      J.phase = 'run';
      s = mix(START, JUMP.lip, J.k ** 2);
      y = jumpDeck(s);
      incline = Math.atan2(jumpDeck(s - .055) - jumpDeck(Math.min(JUMP.lip, s + .055)), .11);
    } else if (t < TOUCHDOWN) {
      J.phase = 'air';
      const k = (t - RUN) / FLIGHT;
      s = mix(JUMP.lip, land, k);
      y = mix(jumpDeck(JUMP.lip), jumpHill(land), k) + .94 * k * (1 - k);
      incline = mix(-.115, .29, k) * smooth(0, .13, k);
      const slope = Math.atan2(jumpHill(land - .05) - jumpHill(land + .05), .1);
      incline = mix(incline, slope, smooth(.78, 1, k));
    } else {
      J.phase = 'land';
      const k = Math.min(1, (t - TOUCHDOWN) / BRAKE);
      s = mix(land, FINISH, 1 - (1 - k) ** 2);
      y = height(...jumpAt(s));
      incline = Math.atan2(jumpHill(s - .05) - jumpHill(s + .05), .1);
    }
    const [x, z] = jumpAt(s);
    up.terrain.userData.contact.set(x, z, .73 * smooth(TOUCHDOWN - .35, TOUCHDOWN, t));
    figure.position.set(x, y + (t < RUN ? .011 : .006), z);
    figure.rotation.set(incline, Math.atan2(JUMP.dx, JUMP.dz), 0, 'YXZ');
    pose(t, incline, metres);
    spray.update(t - TOUCHDOWN, land);
  };
  up.launch = metres => up.positionJump(0, metres);
  up.advanceJump = dt => {
    if (J.t < 0) {
      J.next -= dt;
      if (J.next < 0) up.launch(mix(112, 136, Math.random()));
    } else if (J.t > 7.4) {
      up.cancelJump();
    } else {
      const landed = J.t < TOUCHDOWN && J.t + dt >= TOUCHDOWN;
      up.positionJump(J.t + dt, J.metres);
      if (landed) up.onLand?.(J.metres);
    }
  };
}
