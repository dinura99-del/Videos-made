import fs from 'fs';
import path from 'path';
import { execSync, spawnSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/share/bun-global/node_modules/playwright-core');

const FPS = 30;
const DURATION = 61.15;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 1835 frames
const CONCURRENCY = 4;

const ROOT = process.cwd();
const SCENE_HTML = path.join(ROOT, 'scripts/scene-hello.html');
const ICONS_DIR = path.join(ROOT, '.playwright-cli/hello_assets/icons');
const WORK_DIR = path.join(ROOT, '.playwright-cli/render_hello_4k');

function getArg(name, fallback = null) {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  return found ? found.split('=')[1] : fallback;
}

function loadIconDataUri(filename) {
  const full = path.join(ICONS_DIR, filename);
  const b64 = fs.readFileSync(full).toString('base64');
  return `data:image/png;base64,${b64}`;
}

async function main() {
  const clean = process.argv.includes('--clean');
  const preview = process.argv.includes('--preview');
  const concatOnly = process.argv.includes('--concat');
  const segIndex = getArg('seg', null);
  const segSize = Number(getArg('seg-size', 256));

  const FRAMES_DIR = path.join(WORK_DIR, 'frames');
  const SEGS_DIR = path.join(WORK_DIR, 'segs');
  const mixedWav = path.join(WORK_DIR, 'final-audio.wav');
  const OUT_MP4 = path.join(ROOT, 'public/hello-motion-4k.mp4');
  const ARTIFACT_MP4 = path.join(ROOT, '.aistudio/artifacts/hello-motion-4k.mp4');

  if (clean) {
    fs.rmSync(WORK_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(SEGS_DIR, { recursive: true });

  if (!fs.existsSync(mixedWav)) {
    console.log('[Audio] Mixing Sarah voiceover + Vidplate studio WAV SFX...');
    execSync('node scripts/mix-sfx-hello.mjs', { stdio: 'inherit' });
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
        '-movflags', '+faststart',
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

  // Embed downloaded 3dicons.co PNGs as inline data URIs for crisp, deterministic offline rendering
  const html = fs
    .readFileSync(SCENE_HTML, 'utf8')
    .replace('__ICON_CALL__', loadIconDataUri('call-ringing.png'))
    .replace('__ICON_BELL__', loadIconDataUri('bell.png'))
    .replace('__ICON_BOOK__', loadIconDataUri('notebook.png'));

  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  if (preview) {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await document.fonts.ready; });
    const prevDir = path.join(ROOT, '.playwright-cli/hello-preview');
    fs.mkdirSync(prevDir, { recursive: true });
    const sampleTimes = [2.2, 6.1, 10.2, 20.8, 24.4, 34.4, 42.3, 49.6, 53.3, 59.5];
    for (let i = 0; i < sampleTimes.length; i++) {
      await page.evaluate((t) => window.renderFrame(t), sampleTimes[i]);
      await page.screenshot({ path: path.join(prevDir, `p${i + 1}.jpg`), type: 'jpeg', quality: 94 });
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
      await page.evaluate(async () => { await document.fonts.ready; });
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
      await page.screenshot({ path: outFile, type: 'jpeg', quality: 96 });
      completed++;
      if (completed % 64 === 0 || completed === count) {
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
      '-preset', 'fast',
      '-crf', '21',
      '-g', '30',
      '-bf', '2',
      '-threads', '4',
      '-pix_fmt', 'yuv420p',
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
