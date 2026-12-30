// A music box, synthesised live: Grieg's "Morning Mood" (1875) and "Silent Night" (1818).
let ac, master, wet, windG, on = false, next = 0, idx = 0, tune = 0;
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = s => { const m = /([A-G])(#?)(\d)/.exec(s); return 440 * 2 ** ((N[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
const seq = (beat, str, bass) => ({ beat, notes: str.trim().split(/\s+/).map(t => { const [n, d] = t.split(':'); return [n, +(d || 1)]; }), bass });
const TUNES = [
  seq(.3, 'B5 G#5 F#5 E5 F#5 G#5 B5 G#5 F#5:.5 G#5:.5 F#5 E5 F#5:.5 G#5:.5 F#5:.5 G#5:.5 B5 G#5 B5 C#6 G#5 C#6 B5 G#5 F#5 E5:3 D#6 B5 A#5 G#5 A#5 B5 D#6 B5 A#5:.5 B5:.5 A#5 G#5 A#5:.5 B5:.5 A#5:.5 B5:.5 D#6 B5 D#6 F6 C6 F6 D#6 B5 A#5 G#5:3 E5 G#5 B5 E6:3 -:6', { every: 3, chords: ['E3 B3 G#4', 'E3 B3 E4', 'E3 B3 G#4', 'E3 B3 E4', 'E3 C#4 G#4', 'E3 B3 G#4', 'E3 B3 E4', 'E3 B3 G#4', 'G#3 D#4 B4', 'G#3 D#4 G#4', 'G#3 D#4 B4', 'G#3 D#4 G#4', 'G#3 D#4 B4', 'G#3 F4 C5', 'G#3 D#4 B4', 'G#3 D#4 G#4', 'E3 B3 G#4', 'E3 B3 E4'] }),
  seq(.4, 'G5:1.5 A5:.5 G5 E5:3 G5:1.5 A5:.5 G5 E5:3 D6:2 D6 B5:3 C6:2 C6 G5:3 A5:2 A5 C6:1.5 B5:.5 A5 G5:1.5 A5:.5 G5 E5:3 A5:2 A5 C6:1.5 B5:.5 A5 G5:1.5 A5:.5 G5 E5:3 D6:2 D6 F6:1.5 D6:.5 B5 C6:3 E6:3 C6 G5 E5 G5:1.5 F5:.5 D5 C5:3 -:6', { every: 3, chords: ['C3 G3 E4', 'C3 G3 E4', 'C3 G3 E4', 'C3 G3 E4', 'G3 D4 F4', 'G3 D4 F4', 'C3 G3 E4', 'C3 G3 E4', 'F3 C4 A4', 'F3 C4 A4', 'C3 G3 E4', 'C3 G3 E4', 'F3 C4 A4', 'F3 C4 A4', 'C3 G3 E4', 'C3 G3 E4', 'G3 D4 F4', 'G3 D4 F4', 'C3 G3 E4', 'C3 G3 E4', 'C3 G3 E4', 'G3 D4 F4', 'C3 G3 E4'] }),
];
function tine(f, t, v) { for (const [m, a, d] of [[1, 1, 2.6], [2.0, .22, 1.3], [5.4, .16, .28], [9.1, .06, .1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m * (1 + (Math.random() - .5) * .0015); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .003); g.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(g).connect(master); g.connect(wet); o.start(t); o.stop(t + d + .05); } }
function schedule() {
  if (!on || ac?.state !== 'running') return;
  // Rejoin at the next note after a suspended tab. Never queue missed notes in a burst.
  if (next < ac.currentTime) next = ac.currentTime + .025;
  while (next < ac.currentTime + .6) {
    const T = TUNES[tune]; let t = next, beats = 0; const [n, d] = T.notes[idx];
    if (idx === 0) { T.pos = 0; T.bar = 0; }
    if (n !== '-') tine(hz(n), t, .16);
    const from = T.pos, to = T.pos + d; for (let b = Math.ceil(from - 1e-6); b < to - 1e-6; b++) { const c = T.bass.chords[Math.floor(b / 3)]; if (c) tine(hz(c.split(' ')[b % 3]), t + (b - from) * T.beat, .055); }
    T.pos = to; next += d * T.beat * (1 + (Math.random() - .5) * .02); if (++idx >= T.notes.length) { idx = 0; tune = (tune + 1) % TUNES.length; }
  }
}
function init() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0; const cp = ac.createDynamicsCompressor(); master.connect(cp).connect(ac.destination);
  const ln = ac.sampleRate * 3.2, ir = ac.createBuffer(2, ln, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < ln; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / ln) ** 3.2; }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .35; wet.connect(cv).connect(master);
  const nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = .8; windG = ac.createGain(); windG.gain.value = 0; ns.connect(bp).connect(windG).connect(master); ns.start();
  ac.onstatechange = refresh;
  setInterval(schedule, 150);
}
let notify = () => {};
const state = () => !on ? 'muted' : ac?.state === 'running' ? 'playing' : 'waiting';
function refresh() {
  notify(state());
  schedule();
}
function resume() {
  if (!on || document.hidden || !ac || ac.state === 'running') return;
  // Browsers can leave this promise pending until a trusted user gesture.
  ac.resume().then(refresh, refresh);
}
function setEnabled(value) {
  if (value && !ac) {
    try { init(); }
    catch { ac = null; on = false; notify('unavailable'); return; }
  }
  on = value;
  if (ac) {
    const t = ac.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(on ? .8 : 0, t, on ? .08 : .025);
    if (on) {
      next = Math.max(next, t + .07);
      resume();
    }
  }
  refresh();
}
export const sound = {
  get state() { return state(); },
  connect(callback, enabled) {
    notify = callback;
    setEnabled(enabled);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ac?.suspend().catch(() => {});
      else resume();
    });
  },
  resume,
  toggle() { setEnabled(state() !== 'playing'); },
  wind(e) { if (state() === 'playing') windG.gain.setTargetAtTime(Math.min(.35, e * .35), ac.currentTime, .15); },
  ding() { if (state() === 'playing') { tine(1180, ac.currentTime + .02, .16); tine(1180, ac.currentTime + .24, .16); } },
};
