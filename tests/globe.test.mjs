import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PLACES } from '../src/city.js';
import { extrude } from '../src/kit.js';
import { buildSnow } from '../src/snow.js';
import { stitches } from '../src/rose.js';
import { DURATION, STOPS, stopIndex, homeView, placeView, tourView } from '../src/views.js';
import { RUN, RECORD, scoreJump } from '../src/skier.js';
import { R } from '../src/terrain.js';

test('every landmark has exactly one stop and stays in the glass at all aspect ratios', () => {
  assert.equal(PLACES.length, 8);
  for (const place of PLACES) {
    assert.equal(STOPS.filter(stop => stop.id === place.id).length, 1, place.id);
    for (const ratio of [320/568, 393/852, 1, 16/9, 21/9]) {
      for (const k of [0, .5, 1]) {
        const { p, t, f } = placeView(place.id, ratio, k);
        assert.ok(p.length() < R && t.length() < R, place.id);
        assert.ok(f > 30 && f <= 100 && p.distanceTo(t) > .5);
      }
    }
  }
});

test('the globe fits a phone screen horizontally and a monitor vertically', () => {
  for (const ratio of [.38, .5, .75, 1, 1.78, 2.2]) {
    const {p, t, f} = homeView(ratio);
    const vertical = THREE.MathUtils.degToRad(f / 2);
    const horizontal = Math.atan(Math.tan(vertical) * ratio);
    const radius = Math.asin(R / p.length());
    assert.ok(horizontal > radius);
    const offset = t.clone().sub(p).angleTo(p.clone().negate());
    assert.ok(vertical > radius + offset);
  }
});

test('all 1,890 film frames have a valid camera and every cut lands on its intended frame', () => {
  const up = { tramPos: (t, d) => new THREE.Vector3(t % 2, 0, d), jumper: { position: new THREE.Vector3() } };
  assert.equal(DURATION * 30, 1890);
  STOPS.forEach((stop, index) => {
    assert.equal(stopIndex(stop.time), index);
    if (index) assert.equal(stopIndex(stop.time - .0001), index - 1);
  });
  for (let i = 0; i < 1890; i++) {
    const { p, t, f } = tourView(up, i / 30, 16 / 9, false);
    assert.ok(Number.isFinite(p.distanceTo(t)) && p.distanceTo(t) > .1 && f > 0 && f < 120);
  }
});

test('the ski record rewards timing near the lip', () => {
  const peak = RUN - .035;
  assert.equal(scoreJump(peak), 145.5);
  assert.ok(scoreJump(RUN) > RECORD);
  assert.ok(scoreJump(peak - .25) < RECORD && scoreJump(peak + .25) < RECORD);
  assert.equal(scoreJump(0), 75);
});

test('the ridge, skis and hanging decorations have closed ends', () => {
  const shape = new THREE.Shape([new THREE.Vector2(-.1,0), new THREE.Vector2(.1,0), new THREE.Vector2(0,.12)]);
  const geometry = extrude(shape, .2);
  assert.equal(geometry.groups[0].count, 6);
  geometry.dispose();
});

test('the Selbu pattern is symmetric and the same flakes return to free motion', () => {
  const pattern = new Set(stitches.map(([x, y]) => x + ',' + y));
  for (const [x, y] of stitches) {
    assert.ok(pattern.has((14-x) + ',' + y));
    assert.ok(pattern.has(x + ',' + (14-y)));
  }
  const snow = buildSnow(() => 0, 512);
  const sample = () => {
    snow.reset();
    snow.rose.start(0);
    for (let i = 1; i <= 90; i++) snow.step(i / 30, 1 / 30);
    assert.ok(snow.rose.brightness > .99);
    const state = snow.mesh.instanceMatrix.array.slice();
    assert.ok(state.every(Number.isFinite));
    for (let i = 0; i < snow.rose.count; i++) {
      const y = state[i * 16 + 13];
      assert.ok(y > -.3 && y < 3.5);
    }
    return state;
  };
  const formed = sample();
  for (let i = 91; i <= 186; i++) snow.step(i / 30, 1 / 30);
  assert.equal(snow.rose.brightness, 0);
  assert.notDeepEqual(snow.mesh.instanceMatrix.array, formed);
  assert.deepEqual(sample(), formed);
});
