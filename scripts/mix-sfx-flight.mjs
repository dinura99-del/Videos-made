import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = process.cwd();
const VOICE_MP3 = path.join(
  ROOT,
  'public/assets/aistudio/ef0da273-8f4a-4857-8b5c-503a6eea3b55_b5d1efc5.mp3'
);
const SFX_DIR = path.join(ROOT, '.playwright-cli/flight_assets/sfx');
const OUT_WAV = path.join(ROOT, '.playwright-cli/render_flight_4k/final-audio.wav');

// 22 precision-synced Vidplate studio WAV SFX matched to every visual motion cue
const CUES = [
  { file: 'swoosh-silk.wav',       time: 0.15,  vol: 0.18, dur: 0.70 }, // Cabin seat matrix glides in
  { file: 'blip-glass-tick.wav',   time: 2.35,  vol: 0.20, dur: 0.40 }, // Cobalt blue color wave sweeps seats
  { file: 'pop-soft.wav',          time: 5.55,  vol: 0.20, dur: 0.35 }, // Airline livery card 1 (coral)
  { file: 'pop-soft.wav',          time: 6.18,  vol: 0.20, dur: 0.35 }, // Airline livery card 2 (amber)
  { file: 'pop-soft.wav',          time: 6.75,  vol: 0.20, dur: 0.35 }, // Airline livery card 3 (emerald)
  { file: 'whoosh-light-fast.wav', time: 8.05,  vol: 0.18, dur: 0.60 }, // Brand cards sweep off, hero blue seat locks
  { file: 'blip-confirm.wav',      time: 9.75,  vol: 0.18, dur: 0.55 }, // Rule lock pulse
  { file: 'sub-drop-phone.wav',    time: 11.25, vol: 0.16, dur: 0.90 }, // Act 2: "01" springs in
  { file: 'swoosh-silk.wav',       time: 12.60, vol: 0.20, dur: 0.85 }, // Blue breathing aura calms crowded capsules
  { file: 'blip-glass-tick.wav',   time: 17.30, vol: 0.18, dur: 0.35 }, // "Calm" petal bloom
  { file: 'blip-glass-tick.wav',   time: 18.05, vol: 0.18, dur: 0.35 }, // "Trust" morph
  { file: 'pop-soft.wav',          time: 19.25, vol: 0.18, dur: 0.40 }, // Heart rate orb enters & slows 98 -> 64 BPM
  { file: 'whoosh-light-fast.wav', time: 21.10, vol: 0.20, dur: 0.85 }, // Porthole takeoff climb arc
  { file: 'sub-drop-phone.wav',    time: 24.25, vol: 0.16, dur: 0.85 }, // Act 3: "02" springs in
  { file: 'blip-confirm.wav',      time: 25.55, vol: 0.20, dur: 0.55 }, // Isometric savings columns + $ rise
  { file: 'vfx-data-burst.wav',    time: 27.85, vol: 0.14, dur: 1.40 }, // Passenger odometer 000 -> 420+ & seat bounce
  { file: 'foley-glass-clink.wav', time: 31.35, vol: 0.22, dur: 0.50 }, // Coffee drop splashes onto cushion
  { file: 'foley-paper-slide.wav', time: 32.55, vol: 0.22, dur: 0.60 }, // Scuff brush glide across cushion
  { file: 'whip-pan-right.wav',    time: 34.55, vol: 0.20, dur: 0.55 }, // Split-cushion Light vs Deep Navy comparison
  { file: 'blip-confirm.wav',      time: 36.40, vol: 0.20, dur: 0.55 }, // Stain vanishes into Deep Navy cushion
  { file: 'foley-mouse-click.wav', time: 38.55, vol: 0.20, dur: 0.25 }, // Rapid replacement vs single unbroken blue bar
  { file: 'swoosh-silk.wav',       time: 41.35, vol: 0.18, dur: 0.70 }, // Exterior bright ribbons sweep
  { file: 'impact-whoosh-hit.wav', time: 43.78, vol: 0.20, dur: 0.95 }, // Dive inside calm blue porthole finale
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
