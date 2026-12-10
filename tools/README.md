# tools/

One-off asset generators. Not part of the app bundle, not imported by `src/` — run by
hand with Node when a recording needs rebuilding, and committed so the asset in
`public/assets/sounds` can be reproduced rather than re-derived by ear.

## `make-buzz-zu.js`

Builds a bounce-roll `zu` from a single strike recording.

The Katsugi back-skin `zu` is a bachi bouncing on the head — strokes repeating
rapidly, accelerating, dying away across one beat — not the press roll (bachi held
against the head while it is struck) that the front skin uses. No recording of the
bounce exists, so this synthesises one by re-triggering the back-skin strike as a
decaying bounce train:

- intervals shrink geometrically (`--intervalRatio`) down to a floor
  (`--intervalFloor`, ~70 strokes/s — a buzz, not a pitch);
- each grain is shorter the quieter its stroke (`--grainMin`/`--grainSpan`), because a
  light bounce barely loads the head and so keeps the stick click but loses the body;
- the diminuendo is imposed on the mix (`--decayDb`), not left to the per-stroke fall:
  grains overlap, so overlapping tails rebuild the energy and per-stroke decay alone
  does not actually get quieter;
- jitter in level and time is seeded (`--seed`), so a re-run reproduces the sample
  byte for byte.

Output is levelled by **RMS** (`--rmsDb`), not peak: a sustained buzz with the same
peak as a single strike reads as much quieter than one. Encoding matches the rest of
`public/assets/sounds` — mono 48 kHz AAC, 128 kbps. Needs `ffmpeg` on `PATH`.

The shipped sample, as generated — a 0.4 s roll, one beat at 150 bpm, shorter than the
0.6 s default:

```bash
node tools/make-buzz-zu.js \
  public/assets/sounds/Katsugi-back.m4a \
  public/assets/sounds/Katsugi-back-zu.m4a \
  --roll=0.4
```

That is 18 strokes over 0.52 s with the tail, peaking at −12.7 dB. Every other tunable
in `DEFAULTS` keeps its default there, and each takes a `--key=value` override —
`--roll` (roll length; 0.6 s is one beat at 100 bpm), `--decayDb=-20`,
`--intervalFloor=0.012`, `--wav=master.wav` to keep a 24-bit master beside the m4a.

The committed `Katsugi-back-zu.m4a` was built from the 24-bit master `Katsugi-back.wav`,
which is not in the repo (the wav masters are kept outside it). Re-running the command
above against the tracked `Katsugi-back.m4a` instead gives the same roll from a lossy
source — identical stroke count, timing and level, with the two renders differing by
−48.2 dB RMS against a −31.6 dB signal — so the generator stays reproducible from the
repo alone, and only an exact byte match needs the master.
