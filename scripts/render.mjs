// Render the same timeline as the browser without screen recording or a frame directory.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { withGlobe } from './browser.mjs';
import { STOPS, DURATION } from '../src/views.js';

const { values } = parseArgs({ options: {
  out: { type: 'string', default: 'Oslo-Winter-Tour.mp4' },
  audio: { type: 'string' },
  samples: { type: 'string', default: '4' },
  seconds: { type: 'string', default: String(DURATION) }
} });
const out = resolve(values.out);
const samples = Number(values.samples);
const seconds = Number(values.seconds);
if (!Number.isInteger(samples) || samples < 1 || samples > 12) throw Error('Choose 1 to 12 samples.');
if (!(seconds > 0 && seconds <= DURATION)) throw Error('Choose up to ' + DURATION + ' seconds.');
if (values.audio) await access(values.audio);
const fps = 30, frames = Math.round(seconds * fps);
const cuts = STOPS.slice(1).map(stop => stop.time).concat(29.4).sort((a,b) => a-b);
const args = [
  '-n', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(fps), '-i', 'pipe:0',
  ...(values.audio ? ['-i', resolve(values.audio), '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'copy'] : ['-an']),
  '-t', String(frames / fps), '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
  '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', '15', '-maxrate', '20M', '-bufsize', '40M',
  '-g', '60', '-force_key_frames', cuts.join(','), '-movflags', '+faststart', out
];

await withGlobe(async (page, load) => {
  await load('manual&tour&dpr=1');
  await page.evaluate(({ fps, samples }) => {
    const source = globe.renderer.domElement;
    const buffer = document.createElement('canvas');
    buffer.width = source.width;
    buffer.height = source.height;
    const context = buffer.getContext('2d', { alpha: false });
    let now = 0;
    window.renderExposure = frame => {
      // Accumulate a 180-degree shutter. Every sample advances real positions,
      // flare, reflections and depth of field. Never blend across an edit.
      for (let i = 0; i < samples; i++) {
        const time = (frame + (i + .5) / (samples * 2)) / fps;
        globe.frame(time - now);
        now = time;
        context.globalAlpha = 1 / (i + 1);
        context.drawImage(source, 0, 0);
      }
      return buffer.toDataURL('image/png').split(',')[1];
    };
  }, { fps, samples });
  const ffmpeg = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  let failure;
  ffmpeg.stdin.on('error', error => { failure = error; });
  const done = once(ffmpeg, 'close').then(([code]) => {
    if (code !== 0) failure = new Error('FFmpeg returned ' + code);
  }).catch(error => { failure = error; });
  const start = performance.now();
  try {
    for (let i = 0; i < frames; i++) {
      if (failure) throw failure;
      const png = await page.evaluate(n => window.renderExposure(n), i);
      if (!png || !await page.evaluate(() => !!window.globe && document.body.classList.contains('ready'))) {
        throw Error('Lost WebGL output at frame ' + i);
      }
      if (!ffmpeg.stdin.write(Buffer.from(png, 'base64'))) {
        await Promise.race([once(ffmpeg.stdin, 'drain'), done]);
      }
      if (i === 0 || (i + 1) % fps === 0) {
        const elapsed = ((performance.now() - start) / 1000).toFixed(1);
        console.log((i + 1) + '/' + frames + ' frames in ' + elapsed + 's');
      }
    }
  } finally {
    ffmpeg.stdin.end();
    await done;
  }
  if (failure) throw failure;
  console.log('Saved ' + out);
}, { width: 1920, height: 1080 });
