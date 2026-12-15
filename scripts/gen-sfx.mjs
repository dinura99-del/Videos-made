import fs from 'fs';

const SAMPLE_RATE = 48000;
const DURATION = 51.3;
const NUM_SAMPLES = Math.ceil(SAMPLE_RATE * DURATION);

const left = new Float32Array(NUM_SAMPLES);
const right = new Float32Array(NUM_SAMPLES);

function addSample(idx, l, r = l) {
  if (idx >= 0 && idx < NUM_SAMPLES) {
    left[idx] += l;
    right[idx] += r;
  }
}

// Crisp tactile Apple-like UI pop
function addPop(timeSec, freqStart = 520, freqEnd = 190, gain = 0.28, dur = 0.045) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const env = Math.sin(Math.min(1, p * 8) * Math.PI * 0.5) * Math.pow(1 - p, 2.8);
    const f = freqEnd + (freqStart - freqEnd) * Math.pow(1 - p, 2.2);
    const sig = Math.sin(2 * Math.PI * f * t) * env * gain;
    addSample(start + i, sig, sig);
  }
}

// Soft muted UI tick
function addTick(timeSec, pitch = 980, gain = 0.16) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(0.022 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const env = Math.pow(1 - p, 3.5);
    const sig = (Math.sin(2 * Math.PI * pitch * t) + 0.4 * Math.sin(2 * Math.PI * pitch * 1.9 * t)) * env * gain;
    addSample(start + i, sig, sig);
  }
}

// Smooth air whoosh for camera pans (band-passed noise sweep)
function addWhoosh(timeSec, dur = 0.34, gain = 0.20, pan = 0) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let b0 = 0, b1 = 0, b2 = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const env = Math.sin(p * Math.PI) * Math.pow(Math.sin(p * Math.PI), 0.7);
    const white = Math.random() * 2 - 1;
    // Simple sweeping low-pass + high-pass feel
    const cutoff = 0.04 + 0.18 * Math.sin(p * Math.PI);
    b0 += cutoff * (white - b0);
    b1 += cutoff * (b0 - b1);
    b2 += (cutoff * 0.7) * (b1 - b2);
    const hp = b2 - prev * 0.85;
    prev = b2;
    const s = hp * env * gain;
    addSample(start + i, s * (1 - Math.max(0, pan) * 0.35), s * (1 - Math.max(0, -pan) * 0.35));
  }
}

// Warm sub-bass swell ("deep, warm bass")
function addBassSwell(timeSec, dur = 2.1, gain = 0.24) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const env = Math.sin(p * Math.PI) * (p < 0.2 ? p / 0.2 : 1);
    const sig = (Math.sin(2 * Math.PI * 68 * t) + 0.45 * Math.sin(2 * Math.PI * 136 * t)) * env * gain;
    addSample(start + i, sig, sig);
  }
}

// Downward filter drop ("bass is gone")
function addDropDown(timeSec, dur = 0.55, gain = 0.18) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const f = 260 * Math.pow(0.22, p);
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const env = Math.sin(Math.min(1, p * 6) * Math.PI * 0.5) * Math.pow(1 - p, 1.8);
    addSample(start + i, Math.sin(phase) * env * gain);
  }
}

// Clean glass positive two-note chime ("Good news")
function addChime(timeSec, gain = 0.15) {
  const notes = [
    { offset: 0, freq: 587.33, dur: 0.35 },
    { offset: 0.11, freq: 880.0, dur: 0.55 },
  ];
  for (const n of notes) {
    const start = Math.floor((timeSec + n.offset) * SAMPLE_RATE);
    const len = Math.floor(n.dur * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const p = i / len;
      const env = Math.min(1, t / 0.008) * Math.pow(1 - p, 2.4);
      const sig = (Math.sin(2 * Math.PI * n.freq * t) + 0.22 * Math.sin(2 * Math.PI * n.freq * 2 * t)) * env * gain;
      addSample(start + i, sig, sig);
    }
  }
}

// Schedule InsiderForce-style micro SFX aligned to storyboard beats
// Hook pill reveal
addPop(0.12, 460, 180, 0.22);
addPop(2.35, 620, 220, 0.26);

// Scene 2: Voice note card
addWhoosh(3.72, 0.34, 0.22, 0.3);
addPop(4.02, 540, 210, 0.22);
addTick(4.92, 840, 0.18); // "cringe"
addPop(6.85, 600, 220, 0.24); // "voice note"

// Scene 3: Two ways diagram
addWhoosh(8.02, 0.36, 0.22, -0.3);
addPop(8.35, 500, 200, 0.20);
addTick(10.50, 920, 0.16);
addTick(10.82, 1080, 0.16);

// Scene 4: First air / Second bone
addWhoosh(11.95, 0.30, 0.18, 0.2);
addPop(12.15, 560, 230, 0.22);
addWhoosh(13.78, 0.32, 0.20, -0.2);
addPop(13.95, 520, 190, 0.22);
addTick(17.55, 860, 0.16);

// Scene 5: Deep warm bass + richer
addWhoosh(19.00, 0.34, 0.22, 0.0);
addBassSwell(19.35, 2.3, 0.26);
addPop(24.15, 600, 220, 0.24);

// Scene 6: Microphone / bass is gone
addWhoosh(25.72, 0.36, 0.24, 0.3);
addPop(26.05, 540, 200, 0.22);
addDropDown(29.25, 0.65, 0.24);
addPop(30.65, 420, 150, 0.24);

// Scene 7: Brain mismatch
addWhoosh(31.42, 0.32, 0.20, -0.3);
addTick(32.15, 760, 0.18);
addTick(34.60, 640, 0.18);

// Scene 8: Good news network
addWhoosh(36.02, 0.35, 0.20, 0.0);
addChime(36.28, 0.16);
addTick(38.10, 960, 0.13);
addTick(38.40, 1040, 0.13);
addTick(38.70, 1120, 0.13);
addTick(39.00, 1200, 0.13);
addPop(41.15, 620, 240, 0.24);

// Scene 9: Live test + two hands + thinner voice
addWhoosh(42.68, 0.32, 0.22, 0.2);
addPop(42.92, 680, 260, 0.26);
addPop(44.65, 540, 200, 0.20);
addTick(48.85, 1050, 0.16);
addPop(50.15, 580, 210, 0.22);

// Soft limiter & write 16-bit PCM WAV
const outPath = '/tmp/sfx.wav';
const dataBytes = NUM_SAMPLES * 4;
const buf = Buffer.alloc(44 + dataBytes);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + dataBytes, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SAMPLE_RATE, 24);
buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(dataBytes, 40);

for (let i = 0; i < NUM_SAMPLES; i++) {
  const l = Math.max(-0.98, Math.min(0.98, left[i]));
  const r = Math.max(-0.98, Math.min(0.98, right[i]));
  buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
}

fs.writeFileSync(outPath, buf);
console.log('Generated SFX WAV:', outPath, 'bytes:', buf.length);
