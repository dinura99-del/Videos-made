'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Play, Pause, RotateCcw } from 'lucide-react';
import GoogleDriveSyncPanel from '@/components/GoogleDriveSyncPanel';
import { VIDEO_PROJECTS, type VideoProject } from '@/lib/video-catalog';

const PROJECTS = VIDEO_PROJECTS;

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

          <GoogleDriveSyncPanel activeProject={project} />
        </div>
      </div>
    </main>
  );
}
