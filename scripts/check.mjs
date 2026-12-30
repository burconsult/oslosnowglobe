// Exercise the actual bundled page offline, including input, downloads and WebGL.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withGlobe } from './browser.mjs';
import { STOPS } from '../src/views.js';
import { PLACES } from '../src/city.js';

await withGlobe(async (page, load) => {
  const click = selector => page.locator(selector).click({ timeout: 10000 });
  const press = key => page.keyboard.press(key);
  const frame = (dt = 0) => page.evaluate(dt => globe.frame(dt), dt);
  const mode = () => page.evaluate(() => globe.mode);
  const clock = () => page.evaluate(() => globe.tourTime);
  const time = () => page.evaluate(() => globe.up.water.material.uniforms.uT.value);
  const pause = () => page.evaluate(() => globe.paused);
  const state = selector => page.locator(selector).textContent();
  const position = () => page.evaluate(() => globe.cam.position.toArray());

  await load('manual&mood=dusk&dpr=1&still');
  await page.addStyleTag({ content: '* {animation:none !important; transition:none !important}' });
  assert.equal(await mode(), 'globe');
  for (const [id, href] of [['creator', 'https://x.com/burconsult'], ['source', 'https://github.com/burconsult/oslosnowglobe']]) {
    const link = page.locator('#' + id);
    assert.equal(await link.getAttribute('href'), href);
    assert.equal(await link.getAttribute('target'), '_blank');
    assert.equal(await link.isVisible(), true);
  }
  assert.equal(await page.locator('#landmarks button').count(), 8);
  assert.equal(await page.locator('#chapters button').count(), STOPS.length);
  assert.equal(await page.evaluate(() => globe.snow.mesh.count), 8000);
  await press('g');
  await frame(.5);
  await press('Space');
  assert.equal(await pause(), true);
  const frozen = await clock();
  await frame(.5);
  assert.equal(await clock(), frozen);
  for (const [index, stop] of STOPS.entries()) {
    await click('#chapters button:nth-child(' + (index + 1) + ')');
    await frame();
    assert.equal(await clock(), stop.time);
    assert.equal(await time(), 21.6 + stop.time);
    assert.equal(await state('#stopName'), stop.title || PLACES.find(p => p.id === stop.id).name);
    assert.equal(await page.evaluate(() => globe.up.jumper.visible), stop.id === 'jump');
    assert.equal(await pause(), true);
  }
  console.log('Passed pause, chapter navigation, light changes and ski poses');
  await press('ArrowLeft');
  await frame();
  const before = await position();
  await page.mouse.move(480, 240);
  await page.mouse.down();
  await page.mouse.move(560, 250, { steps: 6 });
  await page.mouse.up();
  await frame(.1);
  assert.notDeepEqual(await position(), before);
  await press('Space');
  await frame(.8);
  assert.equal(await pause(), false);
  await frame(.025);
  assert.equal(await clock(), 52.225);
  await page.evaluate(() => { globe.seekTour(60.65); globe.frame(0); });
  assert.ok(await page.evaluate(() => globe.snow.rose.brightness > .99));
  await page.evaluate(() => { globe.playTour(); globe.frame(0); });
  assert.equal(await page.evaluate(() => globe.snow.rose.brightness), 0);
  await press('Escape');
  await frame(2);
  assert.equal(await mode(), 'globe');
  console.log('Passed pause to orbit, resume, winter star and clean replay');

  await click('#places');
  await click('#landmarks button:nth-child(2)');
  await frame(2.4);
  for (let i = 0; i < PLACES.length; i++) {
    assert.equal(await state('#card h2'), PLACES[(i + 1) % PLACES.length].name);
    await press('ArrowRight');
    await frame(1.6);
  }
  await press('t');
  await frame(.02);
  assert.equal(await mode(), 'tram');
  const street = await position();
  await frame(.07);
  assert.notDeepEqual(await position(), street);
  await press('p');
  assert.equal(await page.locator('#develop').isVisible(), true);
  const photo = await position();
  await frame(.1);
  assert.deepEqual(await position(), photo);
  await click('#postcard');
  const greeting = 'Hilsen fra Oslo!';
  await page.fill('#greeting', greeting);
  assert.equal(await page.inputValue('#greeting'), greeting);
  const downloading = page.waitForEvent('download');
  await click('#sendPrint');
  const download = await downloading;
  const bytes = await readFile(await download.path());
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
  assert.ok(bytes.readUInt32BE(16) > 960 && bytes.readUInt32BE(20) > 540);
  await download.delete();
  await click('#closePrint');
  await press('p');
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('#develop')), false);
  console.log('Passed all places, moving tram, photography and postcard PNG export');

  await press('j');
  await frame(1.8);
  await frame(.65);
  await frame(2.315);
  await press('Space');
  assert.equal(await page.locator('#paper').evaluate(d => d.open), false);
  assert.equal(await state('#cue'), 'Perfect takeoff!');
  await frame(1.7);
  assert.match(await state('#cue'), /145\.5 m.*Hill record/);
  await click('#takeoff');
  await frame(.65);
  await frame(4.01);
  assert.match(await state('#cue'), /Missed takeoff/);
  assert.match(await state('#best'), /Best 145\.5 m/);
  await press('Escape');
  await frame(2.0);
  console.log('Passed on-time and missed jumps, retry and personal best');

  // Check the real layout. This also catches cases where an in-bounds card sits under the dock.
  for (const [width, height] of [[320,568],[390,844],[568,320],[667,375],[768,1024],[1280,720]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => globe.cam.aspect === innerWidth / innerHeight);
    await page.evaluate(() => { globe.visit('jump', true); globe.frame(0); });
    const issues = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const problems = [];
      if (rect('#card').bottom > rect('.bar').top) problems.push('overlapping card and controls');
      const bar = rect('.bar');
      for (const selector of ['#creator', '#source']) {
        const link = rect(selector);
        if (!link.width || link.bottom > innerHeight + 1 || link.left < 0 || link.right > innerWidth)
          problems.push(selector + ' outside viewport');
        if (link.top < bar.bottom - 1 && link.left < bar.right && link.right > bar.left)
          problems.push(selector + ' overlaps dock');
      }
      for (const button of document.querySelectorAll('button, #card, #tools')) {
        const r = button.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1))
          problems.push(button.id || button.textContent);
      }
      return problems;
    });
    assert.deepEqual(issues, [], width + 'x' + height + ' ' + issues);
  }
  console.log('Passed six phone, landscape, tablet and desktop layouts');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load('tour=39.6&compact&dpr=1');
  const audio = () => page.locator('#sound').getAttribute('data-audio');
  assert.ok(['playing','waiting'].includes(await audio()));
  await click('#play');
  await page.waitForFunction(() => document.querySelector('#sound').dataset.audio === 'playing');
  await press('m');
  assert.equal(await audio(), 'muted');
  await click('#chapters button:nth-child(6)');
  await page.waitForFunction(() => globe.up.water.material.uniforms.uT.value === 48.6);
  assert.equal(await pause(), true);
  assert.equal(await clock(), 27);
  assert.equal(await audio(), 'muted');
  await click('#sound');
  assert.equal(await audio(), 'playing');
  console.log('Passed default audio, first interaction, mute and unmute');
  await press('Escape');
  await page.waitForFunction(() => globe.mode === 'globe' && globe.ctl.enabled);
  await page.evaluate(() => { globe.playTour(62.94); });
  await page.waitForFunction(() => globe.mode === 'globe');
  assert.equal(await page.locator('#player').isVisible(), false);
  assert.equal(await page.locator('#tour').isVisible(), true);
  console.log('Passed live playback, paused seek, reduced motion and return to globe');
});
