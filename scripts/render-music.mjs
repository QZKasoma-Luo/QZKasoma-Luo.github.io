// `npm run music`: plays the score in scripts/music/ into public/music/countdown.mp3. Needs ffmpeg.
//
// The minute is a circle, and a piece of it is added at both ends of the file. The player loops
// exactly 60 seconds from the inside, so no encoder or decoder can put a gap into the loop.
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { SECONDS, wav } from './music/dsp.mjs';
import { mixdown } from './music/desk.mjs';
import { play } from './music/score.mjs';

/** Seconds added before and after. The same number is in src/music/player.ts. */
const LEAD = 2;
const out = 'public/music/countdown.mp3';

const ffmpeg = (args, input) => {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { input, maxBuffer: 2 ** 28 });
  if (run.error || run.status) throw run.error ?? new Error(run.stderr.toString());
  return run.stderr.toString();
};

mkdirSync('public/music', { recursive: true });
const file = wav(mixdown(play()), -LEAD, SECONDS + LEAD);
ffmpeg(['-y', '-loglevel', 'error', '-i', 'pipe:0', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '160k', '-compression_level', '0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-id3v2_version', '0', out], file);
const report = ffmpeg(['-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-']), read = (key) => report.slice(report.lastIndexOf('Summary')).match(new RegExp(`${key}:\\s+(-?[\\d.]+)`))?.[1];
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KB, ${read('I')} LUFS, range ${read('LRA')} LU, peak ${read('Peak')} dB`);
