#!/usr/bin/env node
/**
 * Builds a bounce-roll `zu` sample from a single strike recording.
 *
 * The Katsugi back-skin `zu` is not a press roll (bachi held against the head while
 * it is struck) but a bachi bouncing on the head: strokes repeating rapidly,
 * accelerating, and dying away across one beat. There is no recording of that, so
 * this synthesises it by re-triggering the back-skin strike as a decaying bounce
 * train — see tools/README.md.
 *
 * Usage:
 *   node tools/make-buzz-zu.js <input audio> <output.m4a> [--key=value ...]
 *   node tools/make-buzz-zu.js masters/Katsugi-back.wav public/assets/sounds/Katsugi-back-zu.m4a
 *
 * Any tunable below can be overridden: --roll=0.5 --decayDb=-20 --wav=master.wav.
 * Requires ffmpeg on PATH; the output is mono 48 kHz AAC at 128 kbps, matching the
 * rest of public/assets/sounds.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';

const SR = 48000;

/** Tunable defaults. Seconds unless noted; the shipped sample overrides only `roll`. */
const DEFAULTS = {
  roll: 0.6, // bounces span one beat at 100 bpm
  tail: 0.12, // ring allowed after the last bounce
  interval: 0.036, // first inter-onset interval
  intervalRatio: 0.94, // bounces accelerate
  intervalFloor: 0.014, // ~70 strokes/s, a buzz and not a pitch
  ampRatio: 0.965, // per-stroke fall; the bulk of the diminuendo is decayDb
  ampJitter: 0.08, // hand, not machine
  timeJitter: 0.0015, // detunes the comb filtering of a rigid grid
  grainMin: 0.035, // grain length at zero amplitude (stick click only)
  grainSpan: 0.07, // extra grain length at full amplitude (body ring)
  decayDb: -26, // overall fall across the roll (see below)
  rmsDb: -31.5, // output level, matched to the other zu masters by RMS
  fade: 0.05, // final fade to silence
  seed: 20261209, // jitter is deterministic, so a re-run reproduces the sample
  wav: '', // optional 24-bit master to write alongside the m4a
};

/**
 * Parses `--key=value` flags over the defaults. Numeric defaults coerce their
 * overrides, so `--roll=0.5` stays a number.
 * @param {string[]} args
 * @returns {{ input: string, output: string, opts: typeof DEFAULTS }}
 */
function parseArgs(args) {
  const positional = [];
  const opts = { ...DEFAULTS };
  for (const arg of args) {
    const flag = arg.match(/^--([A-Za-z]+)=(.*)$/);
    if (!flag) {
      positional.push(arg);
      continue;
    }
    const [, key, value] = flag;
    if (!(key in opts)) throw new Error(`unknown option --${key}`);
    const coerced = typeof opts[key] === 'number' ? Number(value) : value;
    if (typeof opts[key] === 'number' && !Number.isFinite(coerced)) {
      throw new Error(`--${key} expects a number, got "${value}"`);
    }
    opts[key] = coerced;
  }
  const [input, output] = positional;
  if (!input || !output) {
    throw new Error('usage: make-buzz-zu.js <input audio> <output.m4a> [--key=value ...]');
  }
  return { input, output, opts };
}

const ffmpeg = (args) => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);

/**
 * Decodes any ffmpeg-readable file to mono 48 kHz float samples.
 * @param {string} file
 * @returns {Float32Array}
 */
function decode(file) {
  const raw = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'buzz-')), 'in.raw');
  ffmpeg(['-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', raw]);
  const buf = fs.readFileSync(raw);
  const samples = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  fs.rmSync(path.dirname(raw), { recursive: true, force: true });
  return samples;
}

/**
 * Re-triggers `src` as a decaying, accelerating bounce train.
 *
 * Two details matter. The grain shortens as the stroke quietens, because a light
 * bounce barely loads the head and so keeps the stick click while losing the body —
 * that is what makes the result read as bouncing rather than as struck. And the
 * diminuendo is imposed on the mix (`decayDb`) rather than left to the per-stroke
 * fall: the grains overlap, so overlapping tails build the energy back up and a
 * per-stroke decay alone does not actually get quieter.
 * @param {Float32Array} src - The strike recording.
 * @param {typeof DEFAULTS} o
 * @returns {{ out: Float32Array, strokes: number, lastInterval: number }}
 */
function buildRoll(src, o) {
  let peak = 0;
  for (let i = 0; i < src.length; i++) peak = Math.max(peak, Math.abs(src[i]));
  if (peak === 0) throw new Error('input is silent');

  let onset = 0;
  for (let i = 0; i < src.length; i++) {
    if (Math.abs(src[i]) > peak * 0.01) {
      onset = i;
      break;
    }
  }
  // Start a touch before the onset so the transient is intact.
  const grainStart = Math.max(0, onset - 32);

  let seed = o.seed;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

  const total = Math.round((o.roll + o.tail) * SR);
  const out = new Float32Array(total);
  let t = 0;
  let interval = o.interval;
  let amp = 1;
  let strokes = 0;

  while (t < o.roll) {
    const a = Math.max(0, amp * (1 + rnd() * o.ampJitter));
    const start = Math.round(Math.max(0, t + rnd() * o.timeJitter) * SR);
    const len = Math.min(
      src.length - grainStart,
      Math.round((o.grainMin + o.grainSpan * Math.min(1, a)) * SR)
    );
    const fadeLen = Math.max(1, Math.round(len * 0.4));
    for (let i = 0; i < len; i++) {
      const at = start + i;
      if (at >= total) break;
      const w = i < len - fadeLen ? 1 : (len - i) / fadeLen;
      out[at] += src[grainStart + i] * a * w;
    }
    strokes++;
    t += interval;
    interval = Math.max(o.intervalFloor, interval * o.intervalRatio);
    amp *= o.ampRatio;
  }

  for (let i = 0; i < total; i++) {
    const u = Math.min(1, i / (o.roll * SR));
    out[i] *= Math.pow(10, (o.decayDb * u) / 20);
  }

  // Level by RMS, not peak: a sustained buzz with the same peak as a single strike
  // reads as much quieter than one.
  let sq = 0;
  for (let i = 0; i < total; i++) sq += out[i] * out[i];
  const gain = Math.pow(10, o.rmsDb / 20) / Math.sqrt(sq / total);
  const fade = Math.round(o.fade * SR);
  for (let i = 0; i < total; i++) {
    const w = i < total - fade ? 1 : (total - i) / fade;
    out[i] *= gain * w;
  }

  return { out, strokes, lastInterval: interval };
}

function main() {
  const { input, output, opts } = parseArgs(process.argv.slice(2));
  const { out, strokes, lastInterval } = buildRoll(decode(input), opts);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buzz-'));
  const rawOut = path.join(tmpDir, 'out.raw');
  fs.writeFileSync(rawOut, Buffer.from(out.buffer, out.byteOffset, out.byteLength));
  const fromRaw = ['-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', rawOut];
  ffmpeg([...fromRaw, '-ac', '1', '-ar', String(SR), '-c:a', 'aac', '-b:a', '128k', output]);
  if (opts.wav) ffmpeg([...fromRaw, '-c:a', 'pcm_s24le', opts.wav]);
  fs.rmSync(tmpDir, { recursive: true, force: true });

  let peak = 0;
  let sq = 0;
  for (let i = 0; i < out.length; i++) {
    peak = Math.max(peak, Math.abs(out[i]));
    sq += out[i] * out[i];
  }
  const db = (v) => (20 * Math.log10(v)).toFixed(1);
  console.log(
    `${output}: ${strokes} strokes, ${(out.length / SR).toFixed(3)}s, ` +
      `last interval ${(lastInterval * 1000).toFixed(1)}ms, ` +
      `peak ${db(peak)}dB, rms ${db(Math.sqrt(sq / out.length))}dB`
  );
}

// A bad path or a missing ffmpeg is a user error, not a crash: report it as one line.
try {
  main();
} catch (err) {
  console.error(`make-buzz-zu: ${err.message}`);
  process.exit(1);
}
