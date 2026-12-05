import { createHash } from 'crypto';

export type MediaType = 'photo' | 'video' | 'audio' | 'document';
export type CaptureSource = 'camera' | 'microphone' | 'file_picker';

export const MAX_EVIDENCE_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_EVIDENCE_MIME_TYPES: Record<
  string,
  { mediaType: MediaType; maxBytes: number; extensions: string[] }
> = {
  'image/jpeg': { mediaType: 'photo', maxBytes: 20 * 1024 * 1024, extensions: ['.jpg', '.jpeg'] },
  'image/png': { mediaType: 'photo', maxBytes: 20 * 1024 * 1024, extensions: ['.png'] },
  'image/webp': { mediaType: 'photo', maxBytes: 20 * 1024 * 1024, extensions: ['.webp'] },
  'video/mp4': { mediaType: 'video', maxBytes: MAX_EVIDENCE_FILE_SIZE_BYTES, extensions: ['.mp4'] },
  'video/webm': { mediaType: 'video', maxBytes: MAX_EVIDENCE_FILE_SIZE_BYTES, extensions: ['.webm'] },
  'audio/webm': { mediaType: 'audio', maxBytes: 25 * 1024 * 1024, extensions: ['.webm'] },
  'audio/mp4': { mediaType: 'audio', maxBytes: 25 * 1024 * 1024, extensions: ['.m4a', '.mp4'] },
  'audio/mpeg': { mediaType: 'audio', maxBytes: 25 * 1024 * 1024, extensions: ['.mp3'] },
  'audio/wav': { mediaType: 'audio', maxBytes: 25 * 1024 * 1024, extensions: ['.wav'] },
  'audio/ogg': { mediaType: 'audio', maxBytes: 25 * 1024 * 1024, extensions: ['.ogg'] },
  'application/pdf': { mediaType: 'document', maxBytes: 20 * 1024 * 1024, extensions: ['.pdf'] },
};

/**
 * Strips codec parameters (e.g., "video/webm;codecs=vp8,opus" -> "video/webm").
 */
export function normalizeMimeType(rawMime: string): string {
  return rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
}

export function validateDeclaredFileMeta(params: {
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}):
  | { ok: true; normalizedMime: string; mediaType: MediaType }
  | { ok: false; error: string } {
  const normalizedMime = normalizeMimeType(params.mimeType);
  const spec = ALLOWED_EVIDENCE_MIME_TYPES[normalizedMime];
  if (!spec) {
    return {
      ok: false,
      error: 'Unsupported file type. Allowed formats: JPEG, PNG, WebP, MP4, WebM, MP3, WAV, OGG, or PDF.',
    };
  }

  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0) {
    return { ok: false, error: 'File appears to be empty.' };
  }

  if (params.sizeBytes > spec.maxBytes) {
    const limitMb = Math.round(spec.maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `File exceeds the ${limitMb} MB limit for this media type.`,
    };
  }

  if (!/^[a-f0-9]{64}$/i.test(params.sha256)) {
    return { ok: false, error: 'Invalid SHA-256 checksum format.' };
  }

  return { ok: true, normalizedMime, mediaType: spec.mediaType };
}

/**
 * Inspects file magic bytes to detect the actual binary container/type.
 */
export function detectMimeFromBuffer(
  buffer: Buffer,
  declaredMimeHint?: string
): string | null {
  if (buffer.length < 4) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // RIFF container: WEBP or WAV
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF'
  ) {
    const kind = buffer.subarray(8, 12).toString('ascii');
    if (kind === 'WEBP') return 'image/webp';
    if (kind === 'WAVE') return 'audio/wav';
  }

  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  // ISO BMFF (MP4 / M4A): ....ftyp
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (declaredMimeHint === 'audio/mp4' || brand === 'M4A ') {
      return 'audio/mp4';
    }
    return 'video/mp4';
  }

  // EBML / WebM: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return declaredMimeHint === 'audio/webm' ? 'audio/webm' : 'video/webm';
  }

  // OGG: OggS
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') {
    return 'audio/ogg';
  }

  // MP3: ID3 tag or MPEG frame sync
  if (
    buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return 'audio/mpeg';
  }

  return null;
}

/**
 * Checks if the detected binary type is compatible with the declared MIME type.
 */
export function isCompatibleMime(declaredMime: string, detectedMime: string | null): boolean {
  if (!detectedMime) return false;
  if (declaredMime === detectedMime) return true;
  if (
    (declaredMime === 'audio/webm' && detectedMime === 'video/webm') ||
    (declaredMime === 'video/webm' && detectedMime === 'audio/webm')
  ) {
    return true;
  }
  if (
    (declaredMime === 'audio/mp4' && detectedMime === 'video/mp4') ||
    (declaredMime === 'video/mp4' && detectedMime === 'audio/mp4')
  ) {
    return true;
  }
  return false;
}

export function computeSha256Hex(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}
