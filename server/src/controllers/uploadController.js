import crypto from 'crypto';
import { getStorageBucket } from '../config/firebase.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { sanitizeFilename } from '../utils/sanitize.js';
import { requireDb, serverTimestamp } from '../services/firestoreService.js';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateMagicBytes(buffer, mimetype) {
  if (!buffer || buffer.length < 4) return false;
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimetype === 'image/gif') {
    return buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46;
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
      buffer.slice(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export async function uploadImageAsset(req, res, next) {
  try {
    if (!req.file) {
      return next(new AppError('Please attach an image file to upload.', 400, 'FILE_REQUIRED'));
    }

    if (!ALLOWED_IMAGE_MIME_TYPES.has(req.file.mimetype)) {
      return next(
        new AppError('Only JPEG, PNG, WEBP, and GIF images are allowed.', 400, 'INVALID_FILE_TYPE')
      );
    }

    if (!validateMagicBytes(req.file.buffer, req.file.mimetype)) {
      return next(
        new AppError('File signature does not match declared image type.', 400, 'INVALID_FILE_SIGNATURE')
      );
    }

    const bucket = getStorageBucket();
    if (!bucket) {
      return next(
        new AppError(
          'Firebase Storage is not configured on the server. Set FIREBASE_STORAGE_BUCKET in server/.env.',
          503,
          'STORAGE_NOT_CONFIGURED'
        )
      );
    }

    const safeName = sanitizeFilename(req.file.originalname);
    const objectPath = `users/${req.user.uid}/assets/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;
    const file = bucket.file(objectPath);

    await file.save(req.file.buffer, {
      metadata: {
        contentType: req.file.mimetype,
        cacheControl: 'public, max-age=31536000',
        metadata: {
          ownerId: req.user.uid,
          originalName: safeName,
        },
      },
      resumable: false,
    });

    const [signedUrl] = await file.getSignedUrl({
      action: 'read',
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const db = requireDb();
    const assetRecord = {
      userId: req.user.uid,
      filename: safeName,
      storagePath: objectPath,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      url: signedUrl,
      projectId: req.body.projectId || null,
      draftId: req.body.draftId || null,
      createdAt: serverTimestamp(),
    };
    const ref = await db.collection('assets').add(assetRecord);

    return sendSuccess(
      res,
      { id: ref.id, ...assetRecord, createdAt: new Date().toISOString() },
      'Image uploaded securely.',
      201
    );
  } catch (error) {
    return next(error);
  }
}

export async function deleteImageAsset(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('assets').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Asset not found.', 404, 'ASSET_NOT_FOUND'));
    }
    const asset = snap.data();
    if (asset.userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }

    const bucket = getStorageBucket();
    if (bucket && asset.storagePath) {
      await bucket.file(asset.storagePath).delete({ ignoreNotFound: true });
    }
    await ref.delete();
    return sendSuccess(res, { id: req.params.id }, 'Asset deleted.');
  } catch (error) {
    return next(error);
  }
}
