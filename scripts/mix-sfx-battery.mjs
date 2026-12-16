import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = process.cwd();
const VOICE_MP3 = path.join(
  ROOT,
  'public/assets/aistudio/ff24ad09-97d5-45f6-bf4d-3ea99050258d_edd81847.mp3'
);
const SFX_DIR = path.join(ROOT, '.playwright-cli/battery_assets/sfx');
const OUT_WAV = path.join(ROOT, '.playwright-cli/render_battery_4k/final-audio.wav');

// 24 precision-synced Vidplate studio WAV SFX matched to exact clean 2D visual cues
const CUES = [
  { file: 'swoosh-silk.wav',       time: 0.05,  vol: 0.14, dur: 0.55 }, // Battery glides in
  { file: 'blip-confirm.wav',      time: 1.52,  vol: 0.16, dur: 0.40 }, // Hits 100%
  { file: 'swoosh-silk.wav',       time: 4.02,  vol: 0.14, dur: 0.55 }, // Switch to Peak vs Hold chart
  { file: 'blip-glass-tick.wav',   time: 5.85,  vol: 0.16, dur: 0.35 }, // Brief peak touches 100%
  { file: 'sub-drop-phone.wav',    time: 7.30,  vol: 0.13, dur: 0.70 }, // Flatlines staying at 100%
  { file: 'whoosh-light-fast.wav', time: 8.70,  vol: 0.14, dur: 0.50 }, // Act 2: Voltage gauge enters
  { file: 'riser-lift-off.wav',    time: 10.60, vol: 0.10, dur: 1.35 }, // Voltage climbs to 4.35V
  { file: 'swoosh-silk.wav',       time: 13.00, vol: 0.14, dur: 0.55 }, // Switch to Cell + Heat view
  { file: 'vfx-data-burst.wav',    time: 14.70, vol: 0.10, dur: 1.15 }, // Heat waves + chemical aging
  { file: 'whoosh-light-fast.wav', time: 18.10, vol: 0.14, dur: 0.50 }, // Act 3: Vertical battery drain
  { file: 'sub-drop-phone.wav',    time: 19.95, vol: 0.14, dur: 0.70 }, // Hits 0% empty
  { file: 'swoosh-silk.wav',       time: 21.75, vol: 0.14, dur: 0.55 }, // Act 4: 20-80% range bar
  { file: 'blip-confirm.wav',      time: 23.15, vol: 0.17, dur: 0.45 }, // Locks 20% - 80%
  { file: 'pop-soft.wav',          time: 25.25, vol: 0.15, dur: 0.30 }, // Floating pin appears
  { file: 'foley-paper-slide.wav', time: 31.65, vol: 0.15, dur: 0.45 }, // Act 5: iPhone 15+ settings
  { file: 'foley-mouse-click.wav', time: 34.05, vol: 0.20, dur: 0.20 }, // Tap Settings
  { file: 'foley-mouse-click.wav', time: 34.82, vol: 0.20, dur: 0.20 }, // Tap Battery
  { file: 'foley-mouse-click.wav', time: 35.92, vol: 0.20, dur: 0.20 }, // Tap Charging
  { file: 'blip-confirm.wav',      time: 37.55, vol: 0.18, dur: 0.45 }, // Charge Limit locks at 80%
  { file: 'swoosh-silk.wav',       time: 38.25, vol: 0.14, dur: 0.50 }, // Switch to Older iPhones
  { file: 'blip-notify.wav',       time: 39.85, vol: 0.15, dur: 0.40 }, // Optimized Battery Charging ON
  { file: 'whip-pan-right.wav',    time: 42.10, vol: 0.14, dur: 0.45 }, // Act 6: Samsung Galaxy
  { file: 'foley-mouse-click.wav', time: 44.92, vol: 0.20, dur: 0.20 }, // Tap Settings
  { file: 'foley-mouse-click.wav', time: 45.72, vol: 0.20, dur: 0.20 }, // Tap Battery
  { file: 'blip-confirm.wav',      time: 46.90, vol: 0.18, dur: 0.45 }, // Battery Protection Maximum ON
  { file: 'swoosh-silk.wav',       time: 48.12, vol: 0.14, dur: 0.55 }, // Act 7: Hidden settings list
  { file: 'pop-soft.wav',          time: 53.60, vol: 0.15, dur: 0.30 }, // Privacy toggle ON
  { file: 'pop-soft.wav',          time: 54.35, vol: 0.15, dur: 0.30 }, // Performance toggle ON
  { file: 'blip-confirm.wav',      time: 55.90, vol: 0.18, dur: 0.50 }, // Subscribe -> Subscribed ✓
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
  const fadeStart = Math.max(0.05, cue.dur - 0.10).toFixed(2);
  filters.push(
    `[${inIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${cue.dur},afade=t=out:st=${fadeStart}:d=0.10,volume=${cue.vol},adelay=${delayMs}|${delayMs}[s${idx}]`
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
