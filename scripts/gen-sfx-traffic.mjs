import fs from 'fs';

const SAMPLE_RATE = 48000;
const DURATION = 66.2;
const NUM_SAMPLES = Math.ceil(SAMPLE_RATE * DURATION);

const left = new Float32Array(NUM_SAMPLES);
const right = new Float32Array(NUM_SAMPLES);

function addSample(idx, l, r = l) {
  if (idx >= 0 && idx < NUM_SAMPLES) {
    left[idx] += l;
    right[idx] += r;
  }
}

function addPop(timeSec, freqStart = 540, freqEnd = 200, gain = 0.26, dur = 0.045) {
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

function addTick(timeSec, pitch = 1050, gain = 0.17) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(0.020 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const env = Math.pow(1 - p, 3.6);
    const sig = (Math.sin(2 * Math.PI * pitch * t) + 0.35 * Math.sin(2 * Math.PI * pitch * 2.1 * t)) * env * gain;
    addSample(start + i, sig, sig);
  }
}

function addWhoosh(timeSec, dur = 0.36, gain = 0.21, pan = 0) {
  const start = Math.floor(timeSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let b0 = 0, b1 = 0, b2 = 0, prev = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const env = Math.sin(p * Math.PI) * Math.pow(Math.sin(p * Math.PI), 0.7);
    const white = Math.random() * 2 - 1;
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

// Glass crack / shatter crisp transient ("If a red lens broke")
function addGlassCrack(timeSec, gain = 0.24) {
  const freqs = [2400, 3650, 4820, 6100];
  freqs.forEach((f, idx) => {
    const offset = idx * 0.025;
    const start = Math.floor((timeSec + offset) * SAMPLE_RATE);
    const len = Math.floor(0.14 * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const p = i / len;
      const env = Math.pow(1 - p, 4.2);
      const sig = (Math.sin(2 * Math.PI * f * t) + 0.4 * (Math.random() * 2 - 1) * Math.pow(1 - p, 6)) * env * (gain * 0.55);
      addSample(start + i, sig, sig);
    }
  });
}

function addChime(timeSec, gain = 0.15) {
  const notes = [
    { offset: 0, freq: 523.25, dur: 0.42 },
    { offset: 0.12, freq: 783.99, dur: 0.65 },
  ];
  for (const n of notes) {
    const start = Math.floor((timeSec + n.offset) * SAMPLE_RATE);
    const len = Math.floor(n.dur * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const p = i / len;
      const env = Math.min(1, t / 0.008) * Math.pow(1 - p, 2.4);
      const sig = (Math.sin(2 * Math.PI * n.freq * t) + 0.2 * Math.sin(2 * Math.PI * n.freq * 2 * t)) * env * gain;
      addSample(start + i, sig, sig);
    }
  }
}

// Schedule Traffic Light Physics micro-SFX
addPop(0.15, 500, 190, 0.22);
addTick(2.15, 1120, 0.17); // cursor click Red
addTick(4.40, 1240, 0.17); // cursor click Green

// Scene 2: Workflow nodes
addWhoosh(7.42, 0.36, 0.22, 0.25);
addPop(7.85, 520, 210, 0.20);
addPop(10.05, 580, 230, 0.20);
addPop(11.30, 640, 240, 0.22);

// Scene 3: Wavelength chart
addWhoosh(13.98, 0.36, 0.22, -0.25);
addPop(14.40, 480, 180, 0.20);
addTick(22.35, 1180, 0.18); // eye target lock

// Scene 4: Railway toggle & broken lens
addWhoosh(25.52, 0.36, 0.22, 0.3);
addTick(27.40, 940, 0.18); // toggle click
addGlassCrack(32.25, 0.26); // red lens broke!
addPop(35.85, 420, 160, 0.22);

// Scene 5: Green flood & fog chart
addWhoosh(38.98, 0.36, 0.24, -0.2);
addPop(39.35, 580, 240, 0.22);
addTick(49.85, 920, 0.14);
addTick(50.30, 1020, 0.14);

// Scene 6: Yellow buffer + Blue-Green slider
addWhoosh(52.22, 0.36, 0.22, 0.2);
addPop(53.95, 620, 250, 0.24); // Yellow added
addTick(57.20, 1080, 0.16);
addTick(58.40, 1220, 0.18); // Blue-green calibrated

// Scene 7: Orbital Finale
addWhoosh(59.98, 0.38, 0.20, 0.0);
addChime(60.20, 0.16);

const outPath = '/tmp/sfx_traffic.wav';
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
console.log('Generated Traffic SFX WAV:', outPath, 'bytes:', buf.length);
