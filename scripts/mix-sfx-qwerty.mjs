import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = process.cwd();
const VOICE_MP3 = path.join(
  ROOT,
  'public/assets/aistudio/15886522-7a75-4272-a1ba-8066a9a2b1ca_c4bbb1ce.mp3'
);
const SFX_DIR = path.join(ROOT, '.playwright-cli/qwerty_assets/sfx');
const OUT_WAV = path.join(ROOT, '.playwright-cli/render_qwerty_4k/final-audio.wav');

// 24 frame-locked Vidplate studio SFX cues matched to every 3D flip, mechanical strike, collision, magnetic shuffle, and glass popup
const CUES = [
  { file: 'foley-keyboard-typing.wav', time: 0.25,  vol: 0.24, dur: 3.45 }, // 3D keyboard fly-over live typing
  { file: 'whoosh-light-fast.wav',     time: 4.18,  vol: 0.20, dur: 0.55 }, // Domino collapse to 3D QWERTY cards
  { file: 'blip-glass-tick.wav',       time: 5.60,  vol: 0.22, dur: 0.40 }, // 3D card flip wave to "?"
  { file: 'pop-soft.wav',              time: 7.20,  vol: 0.20, dur: 0.45 }, // Cards wave-flip back to QWERTY
  { file: 'swoosh-silk.wav',           time: 8.42,  vol: 0.18, dur: 0.70 }, // Morph to Rotary Speedometer
  { file: 'sub-drop-phone.wav',        time: 10.10, vol: 0.16, dur: 1.25 }, // Speedometer brakes 95 -> 18 WPM
  { file: 'impact-whoosh-hit.wav',     time: 12.68, vol: 0.26, dur: 0.90 }, // 180° whip-rewind + "Backwards." flip
  { file: 'foley-mouse-click.wav',     time: 14.70, vol: 0.22, dur: 0.22 }, // Split-flap 1860 -> 1862
  { file: 'foley-mouse-click.wav',     time: 15.10, vol: 0.22, dur: 0.22 }, // Split-flap 1864
  { file: 'foley-mouse-click.wav',     time: 15.55, vol: 0.22, dur: 0.22 }, // Split-flap 1868 lock
  { file: 'blip-glass-tick.wav',       time: 16.65, vol: 0.20, dur: 0.35 }, // Round A-B-C keys cascade
  { file: 'whoosh-light-fast.wav',     time: 19.42, vol: 0.22, dur: 0.75 }, // 3D typewriter hood hinges open!
  { file: 'foley-paper-slide.wav',     time: 22.12, vol: 0.26, dur: 0.65 }, // Arm A strikes moving paper platen
  { file: 'foley-mouse-click.wav',     time: 23.22, vol: 0.26, dur: 0.30 }, // Arm B stamps paper
  { file: 'impact-metal-pipe.wav',     time: 26.08, vol: 0.28, dur: 1.25 }, // Neighboring metal arms crash & jam!
  { file: 'swoosh-silk.wav',           time: 29.18, vol: 0.18, dur: 0.70 }, // Reveal Christopher Sholes
  { file: 'vfx-data-burst.wav',        time: 31.15, vol: 0.16, dur: 1.20 }, // Magnetic 12-tile shuffle pass 1
  { file: 'whoosh-light-fast.wav',     time: 33.15, vol: 0.18, dur: 0.65 }, // Magnetic repulsion pass 2
  { file: 'blip-confirm.wav',          time: 35.15, vol: 0.22, dur: 0.65 }, // QWERTY locks cleanly into top row
  { file: 'whip-pan-right.wav',        time: 38.65, vol: 0.22, dur: 0.50 }, // "Slow" domino tips away
  { file: 'foley-keyboard-typing.wav', time: 39.48, vol: 0.24, dur: 2.85 }, // Live typing "FASTER" zero-jam symphony
  { file: 'swoosh-silk.wav',           time: 45.15, vol: 0.20, dur: 0.85 }, // Metal pistons retract downward
  { file: 'foley-glass-clink.wav',     time: 47.72, vol: 0.22, dur: 0.55 }, // 3D liquid glass taps (1)
  { file: 'foley-glass-clink.wav',     time: 48.92, vol: 0.20, dur: 0.55 }, // 3D liquid glass taps (2)
  { file: 'sub-drop-phone.wav',        time: 51.25, vol: 0.22, dur: 1.35 }, // Monumental 150 YRS finale
];

fs.mkdirSync(path.dirname(OUT_WAV), { recursive: true });

const inputs = ['-i', VOICE_MP3];
const filters = ['[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.06[v0]'];
const mixLabels = ['[v0]'];

CUES.forEach((cue, idx) => {
  const fullPath = path.join(SFX_DIR, cue.file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing Vidplate SFX asset: ${fullPath}`);
  }
  inputs.push('-i', fullPath);
  const inIdx = idx + 1;
  const delayMs = Math.round(cue.time * 1000);
  const fadeStart = Math.max(0.05, cue.dur - 0.12).toFixed(2);
  filters.push(
    `[${inIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${cue.dur},afade=t=out:st=${fadeStart}:d=0.12,volume=${cue.vol},adelay=${delayMs}|${delayMs}[s${idx}]`
  );
  mixLabels.push(`[s${idx}]`);
});

filters.push(
  `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0,alimiter=limit=0.95[out]`
);

const res = spawnSync(
  'ffmpeg',
  [
    '-y',
    ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', '[out]',
    '-c:a', 'pcm_s16le',
    '-ar', '48000',
    '-ac', '2',
    OUT_WAV,
  ],
  { stdio: 'inherit' }
);

if (res.status !== 0) {
  throw new Error(`FFmpeg SFX mix failed with code ${res.status}`);
}

const stat = fs.statSync(OUT_WAV);
console.log(`Mixed voice + ${CUES.length} Vidplate SFX cues -> ${OUT_WAV} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
