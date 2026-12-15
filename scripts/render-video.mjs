import fs from 'fs';
import path from 'path';
import { execSync, spawnSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/share/bun-global/node_modules/playwright-core');

const FPS = 30;
const DURATION = 51.20;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 1536 frames
const CONCURRENCY = 4;

const ROOT = process.cwd();
const AUDIO_MP3 = path.join(
  ROOT,
  'public/assets/aistudio/ElevenLabs_2026-12-12T11_45_55_Sarah_-_Approachable_and_Informative_pvc_s46_sim75_v4_5899bb82.mp3'
);
const SCENE_HTML = path.join(ROOT, 'scripts/scene.html');
const WORK_DIR = path.join(ROOT, '.playwright-cli/render_work');

function getArg(name, fallback = null) {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  return found ? found.split('=')[1] : fallback;
}

async function main() {
  const is4k = process.argv.includes('--4k');
  const clean = process.argv.includes('--clean');
  const concatOnly = process.argv.includes('--concat');
  const segIndex = getArg('seg', null);
  const segSize = Number(getArg('seg-size', 256));

  const scaleFactor = is4k ? 2 : 1;
  const imgExt = is4k ? 'jpg' : 'png';
  const FRAMES_DIR = path.join(WORK_DIR, is4k ? 'frames_4k' : 'frames_1080');
  const SEGS_DIR = path.join(WORK_DIR, is4k ? 'segs_4k' : 'segs_1080');
  const mixedWav = path.join(WORK_DIR, 'final-audio.wav');
  const OUT_MP4 = path.join(
    ROOT,
    is4k ? 'public/insiderforce-voice-short-4k.mp4' : 'public/insiderforce-voice-short.mp4'
  );
  const ARTIFACT_MP4 = path.join(
    ROOT,
    is4k
      ? '.aistudio/artifacts/insiderforce-voice-short-4k.mp4'
      : '.aistudio/artifacts/insiderforce-voice-short.mp4'
  );

  if (clean) {
    fs.rmSync(WORK_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(SEGS_DIR, { recursive: true });

  // Ensure mixed audio exists
  if (!fs.existsSync(mixedWav)) {
    console.log('[Audio] Synthesizing studio micro-SFX & mixing audio...');
    execSync('node scripts/gen-sfx.mjs', { stdio: 'inherit' });
    execSync(
      `ffmpeg -y -i "${AUDIO_MP3}" -i /tmp/sfx.wav -filter_complex "[0:a]aresample=48000,volume=1.05[v];[1:a]aresample=48000,volume=0.18[s];[v][s]amix=inputs=2:duration=first:normalize=0[out]" -map "[out]" -c:a pcm_s16le "${mixedWav}" -loglevel error`,
      { stdio: 'inherit' }
    );
  }

  // Concat segments + mux audio into final MP4
  if (concatOnly) {
    const segFiles = fs
      .readdirSync(SEGS_DIR)
      .filter((f) => f.endsWith('.mp4'))
      .sort();
    const listFile = path.join(SEGS_DIR, 'list.txt');
    fs.writeFileSync(listFile, segFiles.map((f) => `file '${path.join(SEGS_DIR, f)}'`).join('\n'));
    fs.mkdirSync(path.dirname(ARTIFACT_MP4), { recursive: true });

    console.log(`[Concat] Joining ${segFiles.length} segments + audio into ${OUT_MP4}...`);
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
    console.log(`DONE! Video saved to:\n  - ${OUT_MP4} (${(stat.size / 1024 / 1024).toFixed(2)} MB)\n  - ${ARTIFACT_MP4}`);
    return;
  }

  // Determine frame range for this segment (or full)
  const startFrame = segIndex !== null ? Number(segIndex) * segSize : 0;
  const endFrame = segIndex !== null ? Math.min(TOTAL_FRAMES, startFrame + segSize) : TOTAL_FRAMES;
  const segTag = segIndex !== null ? String(segIndex).padStart(2, '0') : '00';
  const segOut = path.join(SEGS_DIR, `seg_${segTag}.mp4`);
  const segFramesDir = path.join(FRAMES_DIR, `seg_${segTag}`);
  fs.mkdirSync(segFramesDir, { recursive: true });

  console.log(
    `[Segment ${segTag}] Rendering ${is4k ? '4K (2160x3840)' : '1080p'} frames ${startFrame}..${endFrame - 1} (${CONCURRENCY} workers)...`
  );
  const html = fs.readFileSync(SCENE_HTML, 'utf8');
  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  const pages = await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      const page = await browser.newPage({
        viewport: { width: 1080, height: 1920 },
        deviceScaleFactor: scaleFactor,
      });
      await page.setContent(html, { waitUntil: 'networkidle' });
      await page.evaluate(async () => {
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
      const outFile = path.join(segFramesDir, `f_${String(localIdx).padStart(5, '0')}.${imgExt}`);
      if (fs.existsSync(outFile) && fs.statSync(outFile).size > 20000) {
        completed++;
        continue;
      }
      const t = frameIdx / FPS;
      await page.evaluate((timeSec) => window.renderFrame(timeSec), t);
      if (is4k) {
        await page.screenshot({ path: outFile, type: 'jpeg', quality: 96 });
      } else {
        await page.screenshot({ path: outFile, type: 'png' });
      }
      completed++;
      if (completed % 60 === 0 || completed === count) {
        console.log(`  Segment ${segTag}: ${completed}/${count} frames (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }
  }

  await Promise.all(pages.map(worker));
  await browser.close();

  console.log(`[Segment ${segTag}] Encoding segment MP4...`);
  const enc = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-framerate', String(FPS),
      '-i', path.join(segFramesDir, `f_%05d.${imgExt}`),
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', is4k ? '15' : '16',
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
