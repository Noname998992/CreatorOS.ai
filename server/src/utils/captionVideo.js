import { open, unlink } from 'node:fs/promises';

export const MAX_CAPTION_VIDEO_BYTES = 500 * 1024 * 1024;

export const ALLOWED_CAPTION_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

export function validateCaptionVideoSignature(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer)) return false;

  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
    return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
  }

  if (mimeType === 'video/webm') {
    return buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }

  return false;
}

export async function validateCaptionVideoSignatureFromPath(filePath, mimeType) {
  const file = await open(filePath, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    return validateCaptionVideoSignature(header.subarray(0, bytesRead), mimeType);
  } finally {
    await file.close();
  }
}

export async function cleanupCaptionVideoFile(filePath) {
  if (!filePath) return;
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
