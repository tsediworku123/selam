'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSupportStore } from '@/lib/support/store';
import type { VaultEvidenceItem } from '@/lib/vault/service';

type CaptureMode = 'none' | 'camera' | 'microphone';

type UploadStage =
  | 'idle'
  | 'hashing'
  | 'creating_session'
  | 'uploading'
  | 'verifying'
  | 'verified'
  | 'error';

type PendingLocalCopy = {
  file: File;
  previewUrl: string | null;
  capturedVia: 'camera' | 'microphone' | 'file_picker';
  sha256: string | null;
  sessionId: string | null;
  signedUploadUrl: string | null;
  progress: number;
  stage: UploadStage;
  errorMessage: string | null;
  verifiedItem: VaultEvidenceItem | null;
  localCopyDiscarded: boolean;
};

async function computeBrowserSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const digest = await window.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function uploadViaXhr(
  signedUrl: string,
  file: File,
  onProgress: (pct: number) => void,
  setXhrRef: (xhr: XMLHttpRequest | null) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    setXhrRef(xhr);
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('x-upsert', 'false');

    const formData = new FormData();
    formData.append('cacheControl', '3600');
    formData.append('', file);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      setXhrRef(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Cloud storage upload failed (status ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      setXhrRef(null);
      reject(new Error('Network connection interrupted during upload.'));
    };

    xhr.onabort = () => {
      setXhrRef(null);
      reject(new Error('Upload was paused or cancelled before completion.'));
    };

    xhr.send(formData);
  });
}

export default function EvidenceCaptureUploader({
  onVerified,
}: {
  onVerified?: (item: VaultEvidenceItem) => void;
}) {
  const {
    vaultSession,
    setVaultSession,
    setOneTimeKeys,
    refreshVaultEvidence,
    registerCleanupHook,
  } = useSupportStore();

  const [captureMode, setCaptureMode] = useState<CaptureMode>('none');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [label, setLabel] = useState('');
  const [pending, setPending] = useState<PendingLocalCopy | null>(null);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeXhrRef = useRef<XMLHttpRequest | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopMediaHardware = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    setCaptureMode('none');
  }, []);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const unregister = registerCleanupHook(() => {
      activeXhrRef.current?.abort();
      stopMediaHardware();
      revokePreviewUrl();
      setPending(null);
    });
    return () => {
      unregister();
      activeXhrRef.current?.abort();
      stopMediaHardware();
      revokePreviewUrl();
    };
  }, [registerCleanupHook, revokePreviewUrl, stopMediaHardware]);

  const stageLocalFile = useCallback(
    (file: File, capturedVia: 'camera' | 'microphone' | 'file_picker') => {
      revokePreviewUrl();
      const canPreview =
        file.type.startsWith('image/') ||
        file.type.startsWith('video/') ||
        file.type.startsWith('audio/');
      const url = canPreview ? URL.createObjectURL(file) : null;
      previewUrlRef.current = url;

      setPending({
        file,
        previewUrl: url,
        capturedVia,
        sha256: null,
        sessionId: null,
        signedUploadUrl: null,
        progress: 0,
        stage: 'idle',
        errorMessage: null,
        verifiedItem: null,
        localCopyDiscarded: false,
      });
    },
    [revokePreviewUrl]
  );

  async function enableCamera() {
    setPermissionError(null);
    stopMediaHardware();
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermissionError('Camera capture is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: true,
      });
      streamRef.current = stream;
      setCaptureMode('camera');
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 30);
    } catch {
      setPermissionError(
        'Camera permission was denied or unavailable. You can still select an existing file.'
      );
    }
  }

  async function enableMicrophone() {
    setPermissionError(null);
    stopMediaHardware();
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermissionError('Microphone capture is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      streamRef.current = stream;
      setCaptureMode('microphone');
    } catch {
      setPermissionError(
        'Microphone permission was denied or unavailable. You can still upload an audio file.'
      );
    }
  }

  function takePhoto() {
    const video = videoPreviewRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopMediaHardware();
        stageLocalFile(file, 'camera');
      },
      'image/jpeg',
      0.92
    );
  }

  function startRecording(kind: 'video' | 'audio') {
    const stream = streamRef.current;
    if (!stream) return;

    const mimeOptions =
      kind === 'video'
        ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
        : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];

    const supportedMime = mimeOptions.find((m) =>
      typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
    );

    const recorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime })
      : new MediaRecorder(stream);

    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.onstop = () => {
      const rawMime =
        recorder.mimeType || (kind === 'video' ? 'video/webm' : 'audio/webm');
      const baseMime = rawMime.split(';')[0] || rawMime;
      const ext = baseMime.includes('mp4')
        ? 'mp4'
        : baseMime.includes('ogg')
          ? 'ogg'
          : 'webm';
      const blob = new Blob(chunksRef.current, { type: baseMime });
      const file = new File([blob], `recording-${Date.now()}.${ext}`, {
        type: baseMime,
      });
      stopMediaHardware();
      stageLocalFile(file, kind === 'video' ? 'camera' : 'microphone');
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setIsRecording(true);
    setRecordingSeconds(0);
    timerRef.current = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }

  async function ensureActiveSessionToken(): Promise<string> {
    if (vaultSession?.sessionToken) {
      return vaultSession.sessionToken;
    }

    const res = await fetch('/api/vault', { method: 'POST' });
    const data = (await res.json()) as {
      vaultId?: string;
      accessKey?: string | null;
      recoveryKey?: string;
      sessionToken?: string;
      expiresAt?: string;
      error?: string;
    };

    if (
      !res.ok ||
      !data.vaultId ||
      !data.recoveryKey ||
      !data.sessionToken ||
      !data.expiresAt
    ) {
      throw new Error(data.error ?? 'Could not initialize private storage.');
    }

    setVaultSession({
      vaultId: data.vaultId,
      sessionToken: data.sessionToken,
      expiresAt: data.expiresAt,
    });
    setOneTimeKeys({
      accessKey: data.accessKey ?? null,
      recoveryKey: data.recoveryKey,
      kind: 'created',
    });

    return data.sessionToken;
  }

  async function uploadAndVerify(isRetry = false) {
    if (!pending) return;

    try {
      const activeToken = await ensureActiveSessionToken();

      let sha256 = pending.sha256;
      if (!sha256) {
        setPending((p) =>
          p ? { ...p, stage: 'hashing', errorMessage: null } : p
        );
        sha256 = await computeBrowserSha256(pending.file);
      }

      let sessionId = isRetry ? pending.sessionId : null;
      let signedUploadUrl = isRetry ? pending.signedUploadUrl : null;

      if (!sessionId || !signedUploadUrl) {
        setPending((p) =>
          p
            ? {
                ...p,
                sha256,
                stage: 'creating_session',
                errorMessage: null,
              }
            : p
        );

        const initRes = await fetch('/api/vault/upload-sessions', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            mimeType: pending.file.type,
            sizeBytes: pending.file.size,
            sha256,
            capturedVia: pending.capturedVia,
          }),
        });

        const initData = (await initRes.json()) as {
          sessionId?: string;
          signedUploadUrl?: string;
          error?: string;
        };

        if (!initRes.ok || !initData.sessionId || !initData.signedUploadUrl) {
          throw new Error(initData.error ?? 'Could not initiate upload.');
        }

        sessionId = initData.sessionId;
        signedUploadUrl = initData.signedUploadUrl;
      }

      setPending((p) =>
        p
          ? {
              ...p,
              sha256,
              sessionId,
              signedUploadUrl,
              stage: 'uploading',
              progress: 0,
              errorMessage: null,
            }
          : p
      );

      await uploadViaXhr(
        signedUploadUrl,
        pending.file,
        (pct) => {
          setPending((p) => (p ? { ...p, progress: pct } : p));
        },
        (xhr) => {
          activeXhrRef.current = xhr;
        }
      );

      setPending((p) =>
        p ? { ...p, stage: 'verifying', progress: 100 } : p
      );

      const verifyRes = await fetch(
        `/api/vault/upload-sessions/${sessionId}/verify`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({ label: label.trim() || undefined }),
        }
      );

      const verifyData = (await verifyRes.json()) as {
        item?: VaultEvidenceItem;
        error?: string;
      };

      if (!verifyRes.ok || !verifyData.item) {
        throw new Error(
          verifyData.error ?? 'Cloud verification rejected this upload.'
        );
      }

      setPending((p) =>
        p
          ? {
              ...p,
              stage: 'verified',
              verifiedItem: verifyData.item ?? null,
              errorMessage: null,
            }
          : p
      );

      await refreshVaultEvidence(activeToken);
      if (verifyData.item) {
        onVerified?.(verifyData.item);
      }
    } catch (err) {
      setPending((p) =>
        p
          ? {
              ...p,
              stage: 'error',
              errorMessage:
                err instanceof Error ? err.message : 'Upload failed.',
            }
          : p
      );
    }
  }

  async function discardTempLocalCopy() {
    if (!pending?.verifiedItem || !vaultSession) return;
    revokePreviewUrl();
    await fetch(`/api/vault/evidence/${pending.verifiedItem.id}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${vaultSession.sessionToken}`,
      },
      body: JSON.stringify({ localCleanupConfirmed: true }),
    });
    setPending((p) =>
      p
        ? {
            ...p,
            previewUrl: null,
            localCopyDiscarded: true,
          }
        : p
    );
    await refreshVaultEvidence();
  }

  return (
    <div className="space-y-5">
      {/* Capture Source Controls */}
      <div className="rounded-2xl border border-[#e3daf6] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#1e1433]">
              Capture or Select Evidence
            </h3>
            <p className="mt-1 text-xs text-[#5d5375]">
              Nothing records automatically. Camera and microphone activate only
              when you explicitly press a button below.
            </p>
          </div>
          <span className="rounded-full bg-[#e6f7f4] px-3 py-1 text-xs font-medium text-[#0f766e]">
            Max 50 MB · Verified SHA-256
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={enableCamera}
            className="flex items-center gap-3 rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-4 text-left transition hover:border-[#4c2889] hover:bg-[#ece4fc]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#4c2889] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-[#1e1433]">
                Camera Photo / Video
              </p>
              <p className="text-xs text-[#5d5375]">Requires camera permission</p>
            </div>
          </button>

          <button
            type="button"
            onClick={enableMicrophone}
            className="flex items-center gap-3 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4 text-left transition hover:border-[#0f766e] hover:bg-[#daf3ef]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f766e] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-[#1e1433]">
                Record Audio
              </p>
              <p className="text-xs text-[#5d5375]">Requires mic permission</p>
            </div>
          </button>

          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-[#e3daf6] bg-[#faf8fe] p-4 transition hover:border-[#4c2889] hover:bg-[#f2ecfd]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#6d48b8] text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-[#1e1433]">
                Select Existing File
              </p>
              <p className="text-xs text-[#5d5375]">
                Photo, video, audio, or PDF
              </p>
            </div>
            <input
              type="file"
              className="sr-only"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/*,application/pdf"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) {
                  stopMediaHardware();
                  stageLocalFile(chosen, 'file_picker');
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {permissionError && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            {permissionError}
          </p>
        )}

        {/* Active Camera Preview */}
        {captureMode === 'camera' && (
          <div className="mt-4 rounded-2xl border border-[#dcd0fb] bg-[#140e24] p-4 text-white">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Camera indicator is active
              </span>
              <button
                type="button"
                onClick={stopMediaHardware}
                className="rounded-full bg-white/10 px-3 py-1 text-xs hover:bg-white/20"
              >
                Close Camera
              </button>
            </div>
            <video
              ref={videoPreviewRef}
              autoPlay
              muted
              playsInline
              className="max-h-72 w-full rounded-xl bg-black object-contain"
            />
            <div className="mt-3 flex flex-wrap gap-2.5">
              {!isRecording && (
                <>
                  <button
                    type="button"
                    onClick={takePhoto}
                    className="rounded-full bg-[#4c2889] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5f35a6]"
                  >
                    Capture Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => startRecording('video')}
                    className="rounded-full bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#118b81]"
                  >
                    Start Video Recording
                  </button>
                </>
              )}
              {isRecording && (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Stop Recording ({recordingSeconds}s)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active Microphone Controls */}
        {captureMode === 'microphone' && (
          <div className="mt-4 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0f766e]">
                <span className="h-2 w-2 rounded-full bg-[#14b8a6]" />
                Microphone indicator is active
              </span>
              <button
                type="button"
                onClick={stopMediaHardware}
                className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#0f766e] ring-1 ring-[#bceae3]"
              >
                Close Microphone
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => startRecording('audio')}
                  className="rounded-full bg-[#0f766e] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0d655e]"
                >
                  Start Audio Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Stop Recording ({recordingSeconds}s)
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Staged File + Upload & Cloud Verification Pipeline */}
      {pending && (
        <div className="rounded-2xl border border-[#dcd0fb] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-[#1e1433]">
                Staged Evidence File
              </h4>
              <p className="mt-0.5 text-xs text-[#5d5375]">
                {pending.file.type || 'Unknown type'} ·{' '}
                {(pending.file.size / 1024).toFixed(1)} KB · Source:{' '}
                {pending.capturedVia.replace('_', ' ')}
              </p>
            </div>
            {pending.stage !== 'uploading' && pending.stage !== 'verifying' && (
              <button
                type="button"
                onClick={() => {
                  revokePreviewUrl();
                  setPending(null);
                }}
                className="text-xs font-medium text-[#695f80] hover:text-[#1e1433]"
              >
                Clear staged file
              </button>
            )}
          </div>

          {pending.previewUrl && !pending.localCopyDiscarded && (
            <div className="mt-3 overflow-hidden rounded-xl border border-[#ece6fa] bg-[#faf8fe] p-2">
              {pending.file.type.startsWith('image/') && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pending.previewUrl}
                  alt="Captured evidence preview"
                  className="max-h-56 rounded-lg object-contain"
                />
              )}
              {pending.file.type.startsWith('video/') && (
                <video
                  src={pending.previewUrl}
                  controls
                  className="max-h-56 w-full rounded-lg"
                />
              )}
              {pending.file.type.startsWith('audio/') && (
                <audio src={pending.previewUrl} controls className="w-full" />
              )}
            </div>
          )}

          {pending.stage !== 'verified' && (
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#4a3f66]">
                  Optional short note / label (stored only in your private vault)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Photo of injury or document page 1"
                  className="mt-1 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-3.5 py-2 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                />
              </div>

              {(pending.stage === 'uploading' ||
                pending.stage === 'verifying' ||
                pending.stage === 'hashing' ||
                pending.stage === 'creating_session') && (
                <div>
                  <div className="mb-1 flex justify-between text-xs font-medium text-[#4c2889]">
                    <span>
                      {pending.stage === 'hashing' && 'Computing SHA-256 hash...'}
                      {pending.stage === 'creating_session' &&
                        'Authorizing private upload session...'}
                      {pending.stage === 'uploading' &&
                        `Uploading to private cloud (${pending.progress}%)...`}
                      {pending.stage === 'verifying' &&
                        'Verifying cloud object, file signature, hash & scan...'}
                    </span>
                    <span>{pending.progress}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#efeafd]">
                    <div
                      className="h-full rounded-full bg-[#4c2889] transition-all duration-150"
                      style={{ width: `${pending.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {pending.stage === 'error' && pending.errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                  <p className="font-semibold">
                    Upload or verification did not complete
                  </p>
                  <p className="mt-1">{pending.errorMessage}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                {pending.stage === 'idle' && (
                  <button
                    type="button"
                    onClick={() => uploadAndVerify(false)}
                    className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3d1f70]"
                  >
                    Encrypt &amp; Upload to Private Vault
                  </button>
                )}

                {pending.stage === 'error' && (
                  <button
                    type="button"
                    onClick={() => uploadAndVerify(true)}
                    className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3d1f70]"
                  >
                    Retry Upload &amp; Verify
                  </button>
                )}

                {pending.stage === 'uploading' && (
                  <button
                    type="button"
                    onClick={() => activeXhrRef.current?.abort()}
                    className="rounded-full border border-[#dcd0fb] bg-white px-4 py-2 text-xs font-medium text-[#5d5375] hover:bg-[#faf8fe]"
                  >
                    Cancel Upload
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Post-Verification Success + Safe Local Copy Removal Offer */}
          {pending.stage === 'verified' && pending.verifiedItem && (
            <div className="mt-4 space-y-3 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#0f766e]">
                  Verified &amp; Preserved in Private Vault
                </p>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#0f766e]">
                  SHA-256 Verified · Clean
                </span>
              </div>
              <p className="font-mono text-[11px] break-all text-[#2d5753]">
                SHA-256: {pending.verifiedItem.sha256Hash}
              </p>

              {!pending.localCopyDiscarded ? (
                <div className="rounded-xl bg-white/90 p-3 text-xs text-[#2d5753]">
                  <p className="font-medium text-[#1e1433]">
                    Optional: Discard temporary in-app preview copy
                  </p>
                  <p className="mt-1">
                    Now that your file is verified in private cloud storage, you
                    can clear the temporary copy held in this app. Note: a web
                    app cannot delete files stored in your device gallery,
                    downloads folder, or browser cache.
                  </p>
                  <button
                    type="button"
                    onClick={discardTempLocalCopy}
                    className="mt-2.5 rounded-full bg-[#0f766e] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0c625b]"
                  >
                    Clear Temporary App Copy
                  </button>
                </div>
              ) : (
                <p className="text-xs font-medium text-[#0f766e]">
                  Temporary in-app copy cleared from memory.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
