import fs from 'fs';
import path from 'path';
import { execSync, spawnSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/share/bun-global/node_modules/playwright-core');

const FPS = 30;
const DURATION = 58.85;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 1766 frames
const CONCURRENCY = 4;

const ROOT = process.cwd();
const SCENE_HTML = path.join(ROOT, 'scripts/scene-battery.html');
const WORK_DIR = path.join(ROOT, '.playwright-cli/render_battery_4k');

function getArg(name, fallback = null) {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  return found ? found.split('=')[1] : fallback;
}

async function main() {
  const clean = process.argv.includes('--clean');
  const preview = process.argv.includes('--preview');
  const concatOnly = process.argv.includes('--concat');
  const segIndex = getArg('seg', null);
  const segSize = Number(getArg('seg-size', 255));

  const FRAMES_DIR = path.join(WORK_DIR, 'frames');
  const SEGS_DIR = path.join(WORK_DIR, 'segs');
  const mixedWav = path.join(WORK_DIR, 'final-audio.wav');
  const OUT_MP4 = path.join(ROOT, 'public/battery-20-80-4k.mp4');
  const ARTIFACT_MP4 = path.join(ROOT, '.aistudio/artifacts/battery-20-80-4k.mp4');

  if (clean) {
    fs.rmSync(WORK_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(SEGS_DIR, { recursive: true });

  if (!preview && !fs.existsSync(mixedWav)) {
    console.log('[Audio] Mixing voiceover + Vidplate studio WAV SFX...');
    execSync('node scripts/mix-sfx-battery.mjs', { stdio: 'inherit' });
  }

  if (concatOnly) {
    const segFiles = fs.readdirSync(SEGS_DIR).filter((f) => f.endsWith('.mp4')).sort();
    const listFile = path.join(SEGS_DIR, 'list.txt');
    fs.writeFileSync(listFile, segFiles.map((f) => `file '${path.join(SEGS_DIR, f)}'`).join('\n'));
    fs.mkdirSync(path.dirname(ARTIFACT_MP4), { recursive: true });

    console.log(`[Concat] Joining ${segFiles.length} 4K segments + Vidplate audio into ${OUT_MP4}...`);
    const ff = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', listFile,
        '-i', mixedWav,
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-ar', '48000',
        '-ac', '2',
        '-movflags', '+faststart',
        '-avoid_negative_ts', 'make_zero',
        '-shortest',
        OUT_MP4,
      ],
      { stdio: 'inherit' }
    );
    if (ff.status !== 0) throw new Error(`Concat FFmpeg failed: ${ff.status}`);

    fs.copyFileSync(OUT_MP4, ARTIFACT_MP4);
    fs.rmSync(WORK_DIR, { recursive: true, force: true });
    const stat = fs.statSync(OUT_MP4);
    console.log(`DONE! 4K Video saved to:\n  - ${OUT_MP4} (${(stat.size / 1024 / 1024).toFixed(2)} MB)\n  - ${ARTIFACT_MP4}`);
    return;
  }

  const html = fs.readFileSync(SCENE_HTML, 'utf8');

  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  if (preview) {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await Promise.all([
        ...[400, 500, 600, 700].map((w) => document.fonts.load(`${w} 48px Inter`)),
        ...[500, 600, 700, 800].map((w) => document.fonts.load(`${w} 96px Poppins`)),
        document.fonts.load('700 96px Caveat'),
      ]);
      await document.fonts.ready;
    });
    const prevDir = path.join(ROOT, '.playwright-cli/battery-preview');
    fs.mkdirSync(prevDir, { recursive: true });
    const sampleTimes = [1.8, 5.6, 8.0, 11.8, 16.0, 20.0, 23.6, 28.2, 37.5, 40.8, 47.4, 56.6];
    for (let i = 0; i < sampleTimes.length; i++) {
      await page.evaluate((t) => window.renderFrame(t), sampleTimes[i]);
      await page.screenshot({ path: path.join(prevDir, `p${String(i + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 90 });
    }
    await browser.close();
    console.log('Preview screenshots saved.');
    return;
  }

  const startFrame = segIndex !== null ? Number(segIndex) * segSize : 0;
  const endFrame = segIndex !== null ? Math.min(TOTAL_FRAMES, startFrame + segSize) : TOTAL_FRAMES;
  const segTag = segIndex !== null ? String(segIndex).padStart(2, '0') : '00';
  const segOut = path.join(SEGS_DIR, `seg_${segTag}.mp4`);
  const segFramesDir = path.join(FRAMES_DIR, `seg_${segTag}`);
  fs.mkdirSync(segFramesDir, { recursive: true });

  console.log(`[Segment ${segTag}] Rendering 4K (2160x3840) frames ${startFrame}..${endFrame - 1} (${CONCURRENCY} workers)...`);
  const pages = await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 2 });
      await page.setContent(html, { waitUntil: 'networkidle' });
      await page.evaluate(async () => {
        await Promise.all([
          ...[400, 500, 600, 700].map((w) => document.fonts.load(`${w} 48px Inter`)),
          ...[500, 600, 700, 800].map((w) => document.fonts.load(`${w} 96px Poppins`)),
          document.fonts.load('700 96px Caveat'),
        ]);
        await document.fonts.ready;
      });
      return page;
    })
  );

  const t0 = Date.now();
  let nextIdx = 0;
  let completed = 0;
  const count = endFrame - startFrame;

  async function worker(page) {
    while (true) {
      const localIdx = nextIdx++;
      if (localIdx >= count) break;
      const frameIdx = startFrame + localIdx;
      const outFile = path.join(segFramesDir, `f_${String(localIdx).padStart(5, '0')}.jpg`);
      if (fs.existsSync(outFile) && fs.statSync(outFile).size > 20000) {
        completed++;
        continue;
      }
      const t = frameIdx / FPS;
      await page.evaluate((timeSec) => window.renderFrame(timeSec), t);
      await page.screenshot({ path: outFile, type: 'jpeg', quality: 95 });
      completed++;
      if (completed % 60 === 0 || completed === count) {
        console.log(`  Segment ${segTag}: ${completed}/${count} frames (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }
  }

  await Promise.all(pages.map(worker));
  await browser.close();

  console.log(`[Segment ${segTag}] Encoding 4K segment MP4...`);
  const enc = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-framerate', String(FPS),
      '-i', path.join(segFramesDir, 'f_%05d.jpg'),
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level:v', '5.1',
      '-preset', 'fast',
      '-crf', '21',
      '-g', '30',
      '-bf', '2',
      '-threads', '4',
      '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-color_range', 'tv',
      segOut,
    ],
    { stdio: 'inherit' }
  );
  if (enc.status !== 0) throw new Error(`Segment encode failed: ${enc.status}`);
  fs.rmSync(segFramesDir, { recursive: true, force: true });
  console.log(`Segment ${segTag} done -> ${segOut}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
