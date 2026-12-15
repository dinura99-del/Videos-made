import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = process.cwd();
const VOICE_MP3 = path.join(
  ROOT,
  'public/assets/aistudio/ElevenLabs_2026-12-13T17_56_51_Sarah_-_Approachable_and_Informative_pvc_s50_sim75_v4_76bb0cf7.mp3'
);
const SFX_DIR = path.join(ROOT, '.playwright-cli/hello_assets/sfx');
const OUT_WAV = path.join(ROOT, '.playwright-cli/render_hello_4k/final-audio.wav');

// Carefully matched Vidplate motion-graphics WAV cues synced to visual actions (subtle, never overpowering voice)
const CUES = [
  { file: 'pop-soft.wav',             time: 0.14,  vol: 0.28, dur: 0.6 },  // 3D handset enters
  { file: 'sub-drop-phone.wav',       time: 3.74,  vol: 0.24, dur: 1.4 },  // Crimson strikethrough on HELLO
  { file: 'swoosh-silk.wav',          time: 7.36,  vol: 0.20, dur: 0.8 },  // Slide to Bell's Ahoy waves
  { file: 'whip-pan-right.wav',       time: 13.34, vol: 0.24, dur: 0.5 },  // Whip-pan to rival Thomas Edison
  { file: 'foley-pencil-scribble.wav',time: 16.92, vol: 0.20, dur: 1.1 },  // 1877 Edison wrote
  { file: 'blip-glass-tick.wav',      time: 19.65, vol: 0.24, dur: 0.5 },  // 3D call bell muted/crossed
  { file: 'blip-notify.wav',          time: 22.18, vol: 0.20, dur: 0.9 },  // "Hello!" 20 ft wave projection
  { file: 'impact-whoosh-hit.wav',    time: 25.54, vol: 0.22, dur: 1.0 },  // "Here's the twist" kinetic snap
  { file: 'whoosh-light-fast.wav',    time: 32.96, vol: 0.18, dur: 0.5 },  // "Hallo!" echo across field
  { file: 'whoosh-light-fast.wav',    time: 34.00, vol: 0.16, dur: 0.5 },  // "Hollo!" echo across field
  { file: 'swoosh-silk.wav',          time: 38.24, vol: 0.18, dur: 0.8 },  // Transition to "So why did Edison's word win?"
  { file: 'foley-page-turn.wav',      time: 41.12, vol: 0.30, dur: 0.8 },  // 3D Phone book opens
  { file: 'vfx-data-burst.wav',       time: 46.78, vol: 0.15, dur: 1.1 },  // Millions of arrows align in wave
  { file: 'blip-glass-tick.wav',      time: 50.98, vol: 0.24, dur: 0.5 },  // "Bell had the patent."
  { file: 'blip-confirm.wav',         time: 52.58, vol: 0.24, dur: 0.7 },  // "Edison had the word."
  { file: 'swoosh-silk.wav',          time: 54.28, vol: 0.18, dur: 0.9 },  // Final serene resolution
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
