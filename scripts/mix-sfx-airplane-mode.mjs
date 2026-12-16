import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = process.cwd();
const VOICE_MP3 = path.join(
  ROOT,
  'public/assets/aistudio/ElevenLabs_2026-12-16T12_11_47_Sarah_-_Approachable_and_Informative_pvc_s43_sim75_v4_ce8e842f.mp3'
);
const SFX_DIR = path.join(ROOT, '.playwright-cli/battery_assets/sfx');
const OUT_WAV = path.join(ROOT, '.playwright-cli/render_airplane_mode_4k/final-audio.wav');

// 28 precision-synced Vidplate studio WAV SFX matched to every clean 2D visual beat
const CUES = [
  { file: 'swoosh-silk.wav',       time: 0.05,  vol: 0.14, dur: 0.50 }, // Act 1A: Switch enters
  { file: 'foley-mouse-click.wav', time: 0.35,  vol: 0.22, dur: 0.22 }, // Airplane mode toggle clicks ON
  { file: 'swoosh-silk.wav',       time: 3.05,  vol: 0.14, dur: 0.55 }, // Act 1B: 1991 FCC shield enters
  { file: 'riser-lift-off.wav',    time: 4.45,  vol: 0.09, dur: 1.40 }, // Protective dome sweeps over towers
  { file: 'blip-confirm.wav',      time: 6.50,  vol: 0.16, dur: 0.40 }, // Check shield badge locks in
  { file: 'whoosh-light-fast.wav', time: 8.95,  vol: 0.14, dur: 0.50 }, // Act 2A: Ground scene enters
  { file: 'blip-glass-tick.wav',   time: 11.18, vol: 0.16, dur: 0.32 }, // Signal blocked X pops
  { file: 'whip-pan-right.wav',    time: 12.90, vol: 0.14, dur: 0.50 }, // Act 2B: Rise to 35,000 ft cruising altitude
  { file: 'riser-lift-off.wav',    time: 14.00, vol: 0.10, dur: 1.40 }, // Unobstructed wide reach cone opens
  { file: 'swoosh-silk.wav',       time: 16.55, vol: 0.14, dur: 0.50 }, // Act 3A: Multi-tower schematic enters
  { file: 'pop-soft.wav',          time: 17.30, vol: 0.15, dur: 0.30 }, // Primary tower links
  { file: 'blip-notify.wav',       time: 20.22, vol: 0.15, dur: 0.42 }, // All 4 towers light up hearing signal
  { file: 'swoosh-silk.wav',       time: 23.10, vol: 0.14, dur: 0.50 }, // Act 3B: Frequency reuse zones enter
  { file: 'vfx-data-burst.wav',    time: 25.65, vol: 0.11, dur: 1.15 }, // Overlapping interference wave
  { file: 'foley-paper-slide.wav', time: 27.65, vol: 0.15, dur: 0.45 }, // Act 4A: FCC card appears
  { file: 'pop-soft.wav',          time: 29.95, vol: 0.16, dur: 0.32 }, // Aviation card highlights
  { file: 'whoosh-light-fast.wav', time: 32.45, vol: 0.14, dur: 0.50 }, // Act 4B: Cockpit COM/NAV gauges enter
  { file: 'vfx-data-burst.wav',    time: 33.75, vol: 0.09, dur: 1.10 }, // Subtle COM/NAV interference ripple
  { file: 'swoosh-silk.wav',       time: 37.40, vol: 0.14, dur: 0.50 }, // Act 5: Searching signal card enters
  { file: 'blip-glass-tick.wav',   time: 39.50, vol: 0.14, dur: 0.30 }, // Radar pulse searching
  { file: 'sub-drop-phone.wav',    time: 42.30, vol: 0.13, dur: 0.65 }, // Battery drain drop
  { file: 'swoosh-silk.wav',       time: 43.80, vol: 0.14, dur: 0.50 }, // Act 6A: Crew sign illuminates
  { file: 'foley-paper-slide.wav', time: 46.15, vol: 0.15, dur: 0.45 }, // Act 6B: Honest poll enters
  { file: 'pop-soft.wav',          time: 47.90, vol: 0.15, dur: 0.30 }, // Option 1 fills
  { file: 'blip-notify.wav',       time: 50.00, vol: 0.15, dur: 0.40 }, // Option 2 fills
  { file: 'swoosh-silk.wav',       time: 51.35, vol: 0.14, dur: 0.45 }, // Act 7A: Red Subscribe pill enters
  { file: 'blip-confirm.wav',      time: 51.92, vol: 0.19, dur: 0.50 }, // Cursor taps Subscribe -> Subscribed!
  { file: 'foley-mouse-click.wav', time: 54.62, vol: 0.20, dur: 0.22 }, // Act 7B: In-Flight Wi-Fi toggle flips ON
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
