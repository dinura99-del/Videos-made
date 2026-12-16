'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Folder,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  clearCachedDriveToken,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from '@/lib/google-drive-auth';
import {
  DRIVE_FOLDER_NAME,
  VIDEO_PROJECTS,
  type VideoProject,
} from '@/lib/video-catalog';

type DriveFile = {
  id: string;
  name: string;
  webViewLink?: string;
  size?: string;
  modifiedTime?: string;
};

type PendingConfirm =
  | { kind: 'replace'; project: VideoProject; existingFile: DriveFile }
  | { kind: 'delete'; project: VideoProject; existingFile: DriveFile };

const AUTO_UPLOAD_PREF_KEY = 'shorts_drive_auto_upload_v1';

export default function GoogleDriveSyncPanel({
  activeProject,
}: {
  activeProject: VideoProject;
}) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [autoUpload, setAutoUpload] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(AUTO_UPLOAD_PREF_KEY);
    return saved === null ? true : saved === 'true';
  });

  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [driveChecked, setDriveChecked] = useState(false);
  const [folderUrl, setFolderUrl] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const autoAttemptedRef = useRef<Set<string>>(new Set());
  const isUploadingRef = useRef(false);

  const handleUnauthorized = useCallback(() => {
    clearCachedDriveToken();
    setToken(null);
    setNeedsAuth(true);
    setDriveChecked(false);
    setDriveFiles([]);
    setFolderUrl(null);
    setAuthNotice('Your Google Drive session expired. Please sign in again.');
  }, []);

  const fetchDriveStatus = useCallback(
    async (accessToken: string) => {
      setIsLoadingDrive(true);
      setSyncError(null);
      try {
        const res = await fetch('/api/drive/status', {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (!res.ok) {
          throw new Error('Could not read Google Drive folder status.');
        }
        const data = (await res.json()) as {
          folderUrl: string | null;
          files: DriveFile[];
        };
        setFolderUrl(data.folderUrl);
        setDriveFiles(data.files ?? []);
        setDriveChecked(true);
      } catch {
        setSyncError('Could not load Google Drive status. Check your connection and try refreshing.');
      } finally {
        setIsLoadingDrive(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void fetchDriveStatus(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        setDriveChecked(false);
        setDriveFiles([]);
        setFolderUrl(null);
      }
    );
    return unsubscribe;
  }, [fetchDriveStatus]);

  const filesByName = useMemo(() => {
    const map = new Map<string, DriveFile>();
    for (const f of driveFiles) {
      if (!map.has(f.name)) {
        map.set(f.name, f);
      }
    }
    return map;
  }, [driveFiles]);

  const unsyncedProjects = useMemo(
    () => VIDEO_PROJECTS.filter((p) => !filesByName.has(p.downloadName)),
    [filesByName]
  );

  const uploadProjectToDrive = useCallback(
    async (
      target: VideoProject,
      accessToken: string,
      options?: { replaceExisting?: boolean }
    ): Promise<boolean> => {
      if (isUploadingRef.current) return false;
      isUploadingRef.current = true;
      setUploadingSlug(target.slug);
      setSyncError(null);
      setSyncMessage(null);

      try {
        const res = await fetch('/api/drive/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            slug: target.slug,
            replaceExisting: options?.replaceExisting === true,
          }),
        });

        if (res.status === 401) {
          handleUnauthorized();
          return false;
        }

        const data = (await res.json()) as {
          status?: 'uploaded' | 'replaced' | 'already_uploaded';
          folderUrl?: string;
          file?: DriveFile;
          error?: string;
        };

        if (!res.ok || !data.file) {
          throw new Error(data.error || 'Upload failed.');
        }

        if (data.folderUrl) setFolderUrl(data.folderUrl);
        const uploadedFile = data.file;
        setDriveFiles((prev) => [
          uploadedFile,
          ...prev.filter((item) => item.id !== uploadedFile.id && item.name !== uploadedFile.name),
        ]);
        setSyncMessage(
          data.status === 'replaced'
            ? `Updated ${target.downloadName} in Google Drive (Drive may take 1–2 min to process 4K preview).`
            : data.status === 'already_uploaded'
              ? `${target.downloadName} is already saved in Google Drive.`
              : `Uploaded ${target.downloadName} to Google Drive (Drive may take 1–2 min to process 4K preview).`
        );
        return true;
      } catch {
        setSyncError(`Failed to upload ${target.downloadName}. Check your connection and try again.`);
        return false;
      } finally {
        isUploadingRef.current = false;
        setUploadingSlug(null);
      }
    },
    [handleUnauthorized]
  );

  // Automatic upload: when connected and Auto-upload is ON, upload any newly created video not yet in Drive
  useEffect(() => {
    if (needsAuth || !token || !driveChecked || !autoUpload || uploadingSlug) return;

    const ordered = [
      activeProject,
      ...VIDEO_PROJECTS.filter((p) => p.id !== activeProject.id),
    ];
    const nextToUpload = ordered.find(
      (p) => !filesByName.has(p.downloadName) && !autoAttemptedRef.current.has(p.slug)
    );
    if (!nextToUpload) return;

    autoAttemptedRef.current.add(nextToUpload.slug);
    const timer = window.setTimeout(() => {
      void uploadProjectToDrive(nextToUpload, token);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    activeProject,
    autoUpload,
    driveChecked,
    filesByName,
    needsAuth,
    token,
    uploadProjectToDrive,
    uploadingSlug,
  ]);

  const handleToggleAutoUpload = () => {
    const next = !autoUpload;
    setAutoUpload(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTO_UPLOAD_PREF_KEY, String(next));
    }
    if (next) {
      autoAttemptedRef.current.clear();
    }
  };

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setSyncError(null);
    try {
      const result = await signInWithGoogleDrive();
      if (!result.ok) {
        setAuthNotice(result.message);
        return;
      }
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      autoAttemptedRef.current.clear();
      await fetchDriveStatus(result.accessToken);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive();
    autoAttemptedRef.current.clear();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setDriveChecked(false);
    setDriveFiles([]);
    setFolderUrl(null);
    setSyncMessage(null);
    setSyncError(null);
  };

  const handleSyncAll = async () => {
    if (!token || uploadingSlug) return;
    for (const item of unsyncedProjects) {
      const ok = await uploadProjectToDrive(item, token);
      if (!ok) break;
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm || !token) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.kind === 'replace') {
      await uploadProjectToDrive(action.project, token, { replaceExisting: true });
      return;
    }

    setDeletingFileId(action.existingFile.id);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const res = await fetch(
        `/api/drive/files/${encodeURIComponent(action.existingFile.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not delete file from Google Drive.');
      }
      setDriveFiles((prev) => prev.filter((f) => f.id !== action.existingFile.id));
      autoAttemptedRef.current.add(action.project.slug);
      setSyncMessage(`Removed ${action.project.downloadName} from Google Drive.`);
    } catch {
      setSyncError('Failed to remove file from Google Drive. Please try again.');
    } finally {
      setDeletingFileId(null);
    }
  };

  const activeDriveFile = filesByName.get(activeProject.downloadName) ?? null;
  const isUploadingActive = uploadingSlug === activeProject.slug;

  return (
    <section
      aria-label="Google Drive Auto-Upload"
      className="mt-6 pt-5 border-t border-zinc-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Google Drive Auto-Upload
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Automatically saves new 4K videos to your &ldquo;{DRIVE_FOLDER_NAME}&rdquo; folder.
          </p>
        </div>

        {!isCheckingAuth && !needsAuth && user && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-500 truncate max-w-[180px]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out of Google Drive"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Disconnect
            </button>
          </div>
        )}
      </div>

      {isCheckingAuth ? (
        <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Checking Google Drive connection…
        </div>
      ) : needsAuth ? (
        <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-zinc-600 leading-relaxed">
            Connect Google Drive to automatically upload newly rendered videos and open them from any device.
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isLoggingIn}
            className="shrink-0 inline-flex items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isLoggingIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-zinc-600" />
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-4 h-4 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
            <span>Sign in with Google</span>
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {/* Auto-upload toggle & Drive folder bar */}
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-800 cursor-pointer select-none">
              <button
                type="button"
                role="switch"
                aria-checked={autoUpload}
                onClick={handleToggleAutoUpload}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                  autoUpload ? 'bg-zinc-900' : 'bg-zinc-300'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    autoUpload ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
              Auto-upload new videos
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {folderUrl && (
                <a
                  href={folderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  <Folder className="w-3.5 h-3.5" />
                  Open Folder
                  <ExternalLink className="w-3 h-3 text-zinc-400" />
                </a>
              )}
              {token && (
                <button
                  type="button"
                  onClick={() => void fetchDriveStatus(token)}
                  disabled={isLoadingDrive}
                  aria-label="Refresh Google Drive status"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDrive ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              )}
              {unsyncedProjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleSyncAll()}
                  disabled={Boolean(uploadingSlug)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {uploadingSlug ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  Sync all ({unsyncedProjects.length})
                </button>
              )}
            </div>
          </div>

          {/* Active Video Drive Status Row */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {isUploadingActive ? (
                <Loader2 className="w-4 h-4 animate-spin text-zinc-700 shrink-0" />
              ) : activeDriveFile ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <CloudUpload className="w-4 h-4 text-zinc-400 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 truncate">
                  {activeProject.downloadName}
                </p>
                <p className="text-xs text-zinc-500">
                  {isUploadingActive
                    ? 'Uploading 4K MP4 to Google Drive…'
                    : activeDriveFile
                      ? 'Saved in Google Drive'
                      : isLoadingDrive
                        ? 'Checking Drive folder…'
                        : 'Not uploaded to Drive yet'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeDriveFile ? (
                <>
                  <a
                    href={
                      activeDriveFile.webViewLink ||
                      `https://drive.google.com/file/d/${activeDriveFile.id}/view`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                  >
                    Open in Drive
                    <ExternalLink className="w-3 h-3 text-zinc-400" />
                  </a>
                  <button
                    type="button"
                    disabled={Boolean(uploadingSlug) || Boolean(deletingFileId)}
                    onClick={() =>
                      setPendingConfirm({
                        kind: 'replace',
                        project: activeProject,
                        existingFile: activeDriveFile,
                      })
                    }
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(uploadingSlug) || deletingFileId === activeDriveFile.id}
                    onClick={() =>
                      setPendingConfirm({
                        kind: 'delete',
                        project: activeProject,
                        existingFile: activeDriveFile,
                      })
                    }
                    aria-label="Remove video from Google Drive"
                    className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:text-red-600 hover:border-red-200 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {deletingFileId === activeDriveFile.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!token || Boolean(uploadingSlug)}
                  onClick={() => token && void uploadProjectToDrive(activeProject, token)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isUploadingActive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  Upload Now
                </button>
              )}
            </div>
          </div>

          {uploadingSlug && uploadingSlug !== activeProject.slug && (
            <p className="text-xs text-zinc-500 flex items-center gap-1.5 px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Auto-syncing {uploadingSlug}.mp4 to Google Drive…
            </p>
          )}
        </div>
      )}

      {authNotice && (
        <div
          role="alert"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          <span>{authNotice}</span>
          {needsAuth && (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={isLoggingIn}
              className="shrink-0 font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950 disabled:opacity-50 cursor-pointer"
            >
              Try again
            </button>
          )}
        </div>
      )}
      {syncError && (
        <p role="alert" className="mt-2.5 text-xs text-red-600 px-1">
          {syncError}
        </p>
      )}
      {syncMessage && !syncError && (
        <p className="mt-2.5 text-xs text-emerald-700 px-1">{syncMessage}</p>
      )}

      {/* Explicit Confirmation Modal for Replace / Delete operations on Google Drive */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5">
            <h3 id="drive-confirm-title" className="text-base font-semibold text-zinc-900">
              {pendingConfirm.kind === 'delete'
                ? 'Delete video from Google Drive?'
                : 'Replace file in Google Drive?'}
            </h3>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              {pendingConfirm.kind === 'delete'
                ? `This will permanently delete "${pendingConfirm.project.downloadName}" from your Google Drive folder "${DRIVE_FOLDER_NAME}".`
                : `This will overwrite the existing "${pendingConfirm.project.downloadName}" file in your Google Drive folder "${DRIVE_FOLDER_NAME}" with the latest version.`}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAction()}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer ${
                  pendingConfirm.kind === 'delete'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-zinc-900 hover:bg-zinc-800'
                }`}
              >
                {pendingConfirm.kind === 'delete' ? 'Delete' : 'Replace'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
