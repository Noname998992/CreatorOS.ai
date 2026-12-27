import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../utils/appError.js';
import {
  ALLOWED_CAPTION_VIDEO_MIME_TYPES,
  MAX_CAPTION_VIDEO_BYTES,
  cleanupCaptionVideoFile,
  validateCaptionVideoSignatureFromPath,
} from '../utils/captionVideo.js';
import {
  chatRequestSchema,
  captionRequestSchema,
  hookRequestSchema,
  scriptRequestSchema,
  ideasRequestSchema,
  analyzeRequestSchema,
} from '../validators/aiValidation.js';
import { renameConversationSchema } from '../validators/workspaceValidation.js';
import {
  handleChat,
  listConversations,
  getConversationMessages,
  renameConversation,
  deleteConversation,
  handleCaptions,
  handleHooks,
  handleScripts,
  handleIdeas,
  handleAnalyze,
} from '../controllers/aiController.js';

const router = Router();

const captionVideoUpload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (_req, file, callback) => {
      const extension = file.mimetype === 'video/mp4'
        ? '.mp4'
        : file.mimetype === 'video/quicktime'
          ? '.mov'
          : '.webm';
      callback(null, `creatoros-caption-${randomUUID()}${extension}`);
    },
  }),
  limits: { fileSize: MAX_CAPTION_VIDEO_BYTES, files: 1, fields: 1 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_CAPTION_VIDEO_MIME_TYPES.has(file.mimetype)) {
      return callback(
        new AppError('Upload an MP4, MOV, or WebM video.', 400, 'INVALID_FILE_TYPE')
      );
    }
    return callback(null, true);
  },
});

function uploadCaptionVideo(req, res, next) {
  captionVideoUpload.single('video')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('Video must be 500 MB or smaller.', 413, 'VIDEO_TOO_LARGE'));
    }
    return next(error);
  });
}

function parseCaptionMultipartPayload(req, _res, next) {
  if (!req.is('multipart/form-data')) return next();

  const rawPayload = req.body?.payload;
  if (typeof rawPayload !== 'string') {
    return next(new AppError('Caption request details are required.', 400, 'INVALID_CAPTION_REQUEST'));
  }

  let payload;
  try {
    payload = JSON.parse(rawPayload);
  } catch {
    return next(new AppError('Caption request details are invalid JSON.', 400, 'INVALID_CAPTION_REQUEST'));
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return next(new AppError('Caption request details must be an object.', 400, 'INVALID_CAPTION_REQUEST'));
  }

  if (req.file && (typeof payload.topic !== 'string' || !payload.topic.trim())) {
    payload.topic = 'Analyze the attached video';
  }

  req.body = payload;
  return next();
}

function validateCaptionVideo(req, _res, next) {
  if (!req.file) return next();
  validateCaptionVideoSignatureFromPath(req.file.path, req.file.mimetype)
    .then((isValid) => {
      if (!isValid) {
        return next(
          new AppError('Video file signature does not match its declared type.', 400, 'INVALID_FILE_SIGNATURE')
        );
      }
      return next();
    })
    .catch(next);
}

function runMiddleware(middleware, req, res) {
  return new Promise((resolve, reject) => {
    middleware(req, res, (error) => (error ? reject(error) : resolve()));
  });
}

async function handleCaptionRequest(req, res, next) {
  let requestError;
  try {
    await runMiddleware(validateCaptionVideo, req, res);
    await runMiddleware(parseCaptionMultipartPayload, req, res);
    await runMiddleware(validateBody(captionRequestSchema), req, res);
    await handleCaptions(req, res, next);
  } catch (error) {
    requestError = error;
  }

  try {
    await cleanupCaptionVideoFile(req.file?.path);
  } catch (error) {
    console.error('[Caption Upload] Failed to remove temporary video:', error);
    return next(new AppError('Could not remove the temporary video upload.', 500, 'VIDEO_CLEANUP_FAILED'));
  }

  if (requestError) return next(requestError);
}

router.use(requireAuth);

// AI Chat & Conversation Management
router.post('/chat', aiLimiter, validateBody(chatRequestSchema), handleChat);
router.get('/conversations', listConversations);
router.get('/conversations/:id', getConversationMessages);
router.patch('/conversations/:id', validateBody(renameConversationSchema), renameConversation);
router.delete('/conversations/:id', deleteConversation);

// Dedicated AI Generation Tools
router.post(
  '/captions',
  aiLimiter,
  uploadCaptionVideo,
  handleCaptionRequest
);
router.post('/hooks', aiLimiter, validateBody(hookRequestSchema), handleHooks);
router.post('/scripts', aiLimiter, validateBody(scriptRequestSchema), handleScripts);
router.post('/ideas', aiLimiter, validateBody(ideasRequestSchema), handleIdeas);
router.post('/analyze', aiLimiter, validateBody(analyzeRequestSchema), handleAnalyze);

export default router;
