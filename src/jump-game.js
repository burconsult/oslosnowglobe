import { RECORD, RUN, TOUCHDOWN, scoreJump } from './skier.js';
import { jumpView } from './views.js';

const storageKey = 'oslo:holmenkollen:best';

export function skiJump(world, calm, retry) {
  const { up } = world;
  const $ = id => document.getElementById(id);
  const meter = $('meter'), mark = meter.querySelector('i');
  const takeoff = $('takeoff'), cue = $('cue'), best = $('best');
  let elapsed, markTime, metres, landed, high = 0;
  try { high = Math.min(145.5, Math.max(0, Number(localStorage.getItem(storageKey)) || 0)); } catch {}

  function start() {
    elapsed = -.65;
    markTime = null;
    metres = 72;
    landed = false;
    up.positionJump(0, metres);
    best.hidden = true;
    meter.hidden = false;
    mark.style.left = '0%';
    cue.textContent = 'Jump as the marker hits gold';
    takeoff.disabled = false;
    takeoff.classList.remove('now');
    takeoff.textContent = 'Jump';
  }

  function press() {
    if (landed) return retry();
    if (markTime !== null || elapsed < 0 || elapsed > RUN + .12) return;
    markTime = elapsed;
    metres = scoreJump(elapsed);
    cue.textContent = metres > RECORD ? 'Perfect takeoff!' : elapsed < RUN - .2 ? 'Early takeoff' : 'Hopp!';
    takeoff.disabled = true;
    takeoff.textContent = 'In flight';
  }

  function finish() {
    landed = true;
    const pb = markTime !== null && metres > high;
    if (pb) {
      high = metres;
      try { localStorage.setItem(storageKey, String(high)); } catch {}
    }
    cue.textContent = metres.toFixed(1) + ' m' + (markTime === null ? ' · Missed takeoff' : metres > RECORD ? ' · Hill record!' : pb ? ' · Personal best' : '');
    meter.hidden = true;
    best.hidden = false;
    best.textContent = high ? 'Best ' + high.toFixed(1) + ' m  ·  Target ' + RECORD + ' m' : 'Tap when the marker reaches gold';
    takeoff.textContent = 'Try again';
    takeoff.disabled = false;
    if (metres > RECORD) world.shake(.23, 0, false);
  }

  function advance(dt) {
    elapsed = Math.min(7.2, elapsed + dt);
    up.positionJump(Math.max(0, elapsed), metres);
    if (!landed && elapsed >= TOUCHDOWN) finish();
    if (landed) return;
    const progress = Math.min(1, Math.max(0, (markTime ?? elapsed) / RUN));
    mark.style.left = (100 * progress).toFixed(2) + '%';
    takeoff.classList.toggle('now', markTime === null && elapsed >= RUN - .21 && elapsed <= RUN + .12);
    if (markTime === null && elapsed > RUN + .12 && !takeoff.disabled) {
      cue.textContent = 'Missed the edge';
      takeoff.textContent = 'In flight';
      takeoff.disabled = true;
    }
  }

  takeoff.onclick = press;
  return { press, start, advance, view: aspect => jumpView(up.jumper, elapsed, aspect, calm) };
}
