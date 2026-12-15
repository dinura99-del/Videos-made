'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Play, Pause, RotateCcw } from 'lucide-react';

type VideoProject = {
  id: string;
  slug: string;
  tabLabel: string;
  title: string;
  specs: string;
  durationLabel: string;
  durationSec: number;
  src: string;
  apiSrc: string;
  downloadName: string;
  scenes: { time: number; label: string }[];
};

const PROJECTS: VideoProject[] = [
  {
    id: 'airplane-blue-seats-4k',
    slug: 'airplane-blue-seats-4k',
    tabLabel: '4K Blue Seats (New)',
    title: 'Why Airplane Seats Are Always Blue',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Pure Inter Prompt-Motion + 23 Vidplate SFX',
    durationLabel: '47.2s',
    durationSec: 47.2,
    src: '/airplane-blue-seats-4k.mp4',
    apiSrc: '/api/video/airplane-blue-seats-4k',
    downloadName: 'airplane-blue-seats-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · 3D Cabin Matrix & Livery Flip' },
      { time: 11.0, label: '02 · Calm Aura, BPM & Porthole Climb' },
      { time: 24.0, label: '03 · Savings Vault & 420+ Row Wave' },
      { time: 30.85, label: '04 · Coffee Spill, Scuffs & Wear' },
      { time: 34.48, label: '05 · Light vs Navy & Longevity Bar' },
      { time: 41.15, label: '06 · Exterior Brand -> Calm Cabin' },
    ],
  },
  {
    id: 'qwerty-motion-4k',
    slug: 'qwerty-clean-4k',
    tabLabel: '4K QWERTY Myth',
    title: 'Why the QWERTY Keyboard Looks Like This',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Pure Inter 3D Prompt-Motion + 25 Vidplate SFX',
    durationLabel: '55.4s',
    durationSec: 55.4,
    src: '/qwerty-clean-4k.mp4',
    apiSrc: '/api/video/qwerty-clean-4k',
    downloadName: 'qwerty-clean-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · 3D Fly-Over Deck & Flip Wave' },
      { time: 8.45, label: '02 · Rotary Speedometer & 180° Rewind' },
      { time: 14.3, label: '03 · Split-Flap 1868 & 3D Hood Open' },
      { time: 20.85, label: '04 · Clean Striker Arms & Jam' },
      { time: 29.15, label: '05 · 12-Key Magnetic QWERTY Shuffle' },
      { time: 37.05, label: '06 · Domino Tip & Live FASTER Typing' },
      { time: 43.75, label: '07 · Retracting Pistons, Glass & 150 YRS' },
    ],
  },
  {
    id: 'hello-origin-4k',
    slug: 'hello-motion-4k',
    tabLabel: '4K Why "Hello"',
    title: 'Why We Say "Hello" on the Phone',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Pure white Prompt-Motion UI + Vidplate SFX',
    durationLabel: '61.1s',
    durationSec: 61.1,
    src: '/hello-motion-4k.mp4',
    apiSrc: '/api/video/hello-motion-4k',
    downloadName: 'hello-motion-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · Dynamic Island & Rejected "Hello"' },
      { time: 7.4, label: '02 · Bell "Ahoy." & Edison Switch' },
      { time: 16.9, label: '03 · Mute Call Bell · 20 ft Reach' },
      { time: 25.5, label: '04 · Depth Cascade & 1500s Scrub' },
      { time: 38.3, label: '05 · Phone Book, Calls & Habit Wave' },
      { time: 50.9, label: '06 · Bell Patent vs Edison "Hello"' },
      { time: 54.3, label: '07 · Finale — Hello. (1500s–Today)' },
    ],
  },
  {
    id: 'traffic-light-4k',
    slug: 'traffic-lights-editorial-4k',
    tabLabel: '4K Traffic Lights',
    title: 'Why Traffic Lights Are Red & Green',
    specs: '2160×3840 (4K UHD) · 30 fps · H.264 MP4 · Safe-zone captions + micro-SFX',
    durationLabel: '66.1s',
    durationSec: 66.1,
    src: '/traffic-lights-editorial-4k.mp4',
    apiSrc: '/api/video/traffic-lights-editorial-4k',
    downloadName: 'traffic-lights-editorial-4k.mp4',
    scenes: [
      { time: 0.0, label: '01 · Spectrum -> Stop & Go' },
      { time: 7.45, label: '02 · 1830s Trains, Waves & Flaw' },
      { time: 14.0, label: '03 · Fog Wavelength Physics' },
      { time: 25.55, label: '04 · 1840 Broken Red Lens' },
      { time: 39.0, label: '05 · Green Mist & Lamp Confusion' },
      { time: 52.25, label: '06 · Yellow Buffer & Blue-Green' },
      { time: 60.0, label: '07 · Light Physics Loop' },
    ],
  },
  {
    id: 'voice-short',
    slug: 'insiderforce-voice-short',
    tabLabel: 'Voice Perception',
    title: 'Why You Never Heard Your Real Voice',
    specs: '1080×1920 · 30 fps · H.264 MP4 · Sarah voiceover + micro-SFX',
    durationLabel: '51.2s',
    durationSec: 51.2,
    src: '/insiderforce-voice-short.mp4',
    apiSrc: '/api/video/insiderforce-voice-short',
    downloadName: 'insiderforce-voice-short.mp4',
    scenes: [
      { time: 0.0, label: '01 · Hook — Real Voice' },
      { time: 3.75, label: '02 · Voice Note Cringe' },
      { time: 8.05, label: '03 · Two Sound Paths' },
      { time: 11.95, label: '04 · Air vs Bone Conduction' },
      { time: 19.05, label: '05 · +12 dB Bass Boost' },
      { time: 25.75, label: '06 · Mic Filter Cutaway' },
      { time: 31.45, label: '07 · Brain Mismatch' },
      { time: 36.05, label: '08 · Recorded Network' },
      { time: 42.7, label: '09 · 5-Second Hand Test' },
    ],
  },
];

function triggerBlobSave(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function fetchMp4Blob(
  urls: string[],
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  let lastErr: unknown = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { credentials: 'include', cache: 'no-store', signal });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || contentType.includes('text/html')) {
        throw new Error(`Unexpected response from ${url} (${res.status} ${contentType})`);
      }

      const contentLength = Number(res.headers.get('content-length') || 0);
      let blob: Blob;

      if (res.body && contentLength > 0) {
        const reader = res.body.getReader();
        const chunks: Uint8Array<ArrayBuffer>[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(new Uint8Array(value));
            received += value.byteLength;
            onProgress?.(Math.min(99, Math.round((received / contentLength) * 100)));
          }
        }
        blob = new Blob(chunks, { type: 'video/mp4' });
      } else {
        blob = await res.blob();
      }

      if (blob.size < 100_000 || blob.type.includes('text/html')) {
        throw new Error(`Invalid MP4 payload from ${url} (${blob.size} bytes)`);
      }

      onProgress?.(100);
      return blob;
    } catch (err) {
      if (signal?.aborted) throw err;
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Unable to fetch MP4 video.');
}

export default function VideoPreview() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);
  const blobCacheRef = useRef<Map<string, Blob>>(new Map());
  const objectUrlCacheRef = useRef<Map<string, string>>(new Map());
  const fallbackAbortRef = useRef<AbortController | null>(null);

  const [selectedId, setSelectedId] = useState<string>(PROJECTS[0].id);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackProgress, setFallbackProgress] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const project = PROJECTS.find((p) => p.id === selectedId) ?? PROJECTS[0];
  const activeVideoSrc = resolvedUrls[project.id] ?? project.apiSrc;

  useEffect(() => {
    const urlsMap = objectUrlCacheRef.current;
    return () => {
      fallbackAbortRef.current?.abort();
      urlsMap.forEach((u) => URL.revokeObjectURL(u));
      urlsMap.clear();
    };
  }, []);

  const loadViaCredentialedBlob = useCallback(async (target: VideoProject) => {
    const existingObjUrl = objectUrlCacheRef.current.get(target.id);
    if (existingObjUrl) {
      setResolvedUrls((prev) => ({ ...prev, [target.id]: existingObjUrl }));
      setLoadError(false);
      setFallbackLoading(false);
      return;
    }

    fallbackAbortRef.current?.abort();
    const controller = new AbortController();
    fallbackAbortRef.current = controller;

    setLoadError(false);
    setFallbackLoading(true);
    setFallbackProgress(0);

    try {
      const blob = await fetchMp4Blob(
        [target.apiSrc, target.src],
        (pct) => setFallbackProgress(pct),
        controller.signal
      );
      if (controller.signal.aborted) return;

      blobCacheRef.current.set(target.id, blob);
      const objUrl = URL.createObjectURL(blob);
      objectUrlCacheRef.current.set(target.id, objUrl);
      setResolvedUrls((prev) => ({ ...prev, [target.id]: objUrl }));
      setLoadError(false);
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error(err);
      setLoadError(true);
    } finally {
      if (!controller.signal.aborted) {
        setFallbackLoading(false);
        setFallbackProgress(null);
      }
    }
  }, []);

  const handleVideoError = useCallback(() => {
    // If direct streaming fails (e.g., iframe proxy cookie/range issue), automatically switch to credentialed blob playback
    if (!activeVideoSrc.startsWith('blob:') && !fallbackLoading) {
      void loadViaCredentialedBlob(project);
      return;
    }
    setLoadError(true);
  }, [activeVideoSrc, fallbackLoading, loadViaCredentialedBlob, project]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || activeVideoSrc.startsWith('blob:') || fallbackLoading) return;
    if (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      const timer = window.setTimeout(() => {
        void loadViaCredentialedBlob(project);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [activeVideoSrc, fallbackLoading, loadViaCredentialedBlob, project, retryKey]);

  const startPlayback = async (v: HTMLVideoElement) => {
    try {
      const p = v.play();
      playPromiseRef.current = p;
      await p;
    } catch (err) {
      if (
        !(
          err instanceof DOMException &&
          (err.name === 'AbortError' || err.name === 'NotAllowedError' || err.name === 'NotSupportedError')
        )
      ) {
        console.error(err);
      }
      setPlaying(!v.paused);
    } finally {
      playPromiseRef.current = null;
    }
  };

  const pausePlayback = async (v: HTMLVideoElement) => {
    const pending = playPromiseRef.current;
    if (pending) {
      try {
        await pending;
      } catch {
        // Pending play was aborted; safe to continue pausing if needed
      }
    }
    if (!v.paused) {
      v.pause();
    }
  };

  const selectProject = (id: string) => {
    if (id === selectedId) return;
    fallbackAbortRef.current?.abort();
    const v = videoRef.current;
    if (v) {
      void pausePlayback(v);
      v.currentTime = 0;
    }
    setPlaying(false);
    setCurrentTime(0);
    setLoadError(false);
    setFallbackLoading(false);
    setFallbackProgress(null);
    setDownloadError(null);
    setSelectedId(id);
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void startPlayback(v);
    } else {
      void pausePlayback(v);
    }
  };

  const jumpTo = (sec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = sec;
    void startPlayback(v);
  };

  const retryLoad = () => {
    setLoadError(false);
    const oldUrl = objectUrlCacheRef.current.get(project.id);
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      objectUrlCacheRef.current.delete(project.id);
      blobCacheRef.current.delete(project.id);
    }
    setResolvedUrls((prev) => {
      const next = { ...prev };
      delete next[project.id];
      return next;
    });
    setRetryKey((k) => k + 1);
    void loadViaCredentialedBlob(project);
  };

  const handleDownload = async () => {
    if (downloadingId) return;
    setDownloadError(null);

    const cached = blobCacheRef.current.get(project.id);
    if (cached) {
      triggerBlobSave(cached, project.downloadName);
      return;
    }

    setDownloadingId(project.id);
    setDownloadProgress(0);
    try {
      const blob = await fetchMp4Blob([project.apiSrc, project.src], (pct) =>
        setDownloadProgress(pct)
      );
      blobCacheRef.current.set(project.id, blob);
      triggerBlobSave(blob, project.downloadName);
    } catch (err) {
      console.error(err);
      setDownloadError('Download blocked by preview session. Reload page and try MP4 again.');
    } finally {
      setDownloadingId(null);
      setDownloadProgress(null);
    }
  };

  const isDownloading = downloadingId === project.id;

  return (
    <main className="min-h-screen bg-[#F6F6F7] text-[#141416] flex items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-[360px_1fr] gap-8 items-start">
        {/* 9:16 Video Player */}
        <div className="mx-auto w-full max-w-[360px] bg-white rounded-[28px] border border-zinc-200 p-3 shadow-sm">
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[20px] bg-zinc-100">
            <video
              key={`${activeVideoSrc}-${retryKey}`}
              ref={videoRef}
              src={activeVideoSrc}
              preload="auto"
              playsInline
              controls
              controlsList="nodownload"
              onLoadedData={() => {
                setLoadError(false);
                setFallbackLoading(false);
              }}
              onError={handleVideoError}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              className="h-full w-full object-cover"
            />
            {fallbackLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-zinc-100/95 p-6 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-zinc-700" />
                <p className="text-xs font-semibold text-zinc-700">
                  Loading 4K video{fallbackProgress !== null ? ` (${fallbackProgress}%)` : '…'}
                </p>
              </div>
            )}
            {loadError && !fallbackLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-100/95 p-6 text-center">
                <p className="text-sm font-medium text-zinc-700">
                  Video failed to load.
                </p>
                <button
                  type="button"
                  onClick={retryLoad}
                  className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              disabled={fallbackLoading}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => jumpTo(0)}
              aria-label="Restart video"
              className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white p-2.5 text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {isDownloading ? `${downloadProgress ?? 0}%` : 'MP4'}
            </button>
          </div>
          {downloadError && (
            <p className="mt-2 px-1 text-xs text-red-600">
              {downloadError}
            </p>
          )}
        </div>

        {/* Scene Breakdown & Jump Controls */}
        <div className="bg-white rounded-[28px] border border-zinc-200 p-6 md:p-8 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {PROJECTS.map((item) => {
              const active = item.id === project.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectProject(item.id)}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  {item.tabLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-zinc-100">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                {project.title}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                {project.specs}
              </p>
            </div>
            <span className="rounded-lg bg-zinc-900 px-3 py-1 text-xs font-mono font-semibold text-white">
              {project.durationLabel}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {project.scenes.map((scene, idx) => {
              const nextTime = project.scenes[idx + 1]?.time ?? project.durationSec + 1;
              const isActive = currentTime >= scene.time && currentTime < nextTime;
              return (
                <button
                  key={scene.label}
                  type="button"
                  onClick={() => jumpTo(scene.time)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'border-zinc-900 bg-zinc-900 text-white font-semibold'
                      : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <span>{scene.label}</span>
                  <span className={`font-mono text-xs ${isActive ? 'text-zinc-300' : 'text-zinc-400'}`}>
                    {scene.time.toFixed(1)}s
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
