import { env } from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res) {
  return sendError(
    res,
    `Endpoint not found: ${req.method} ${req.originalUrl}`,
    404,
    'NOT_FOUND'
  );
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 'Malformed JSON payload', 400, 'INVALID_JSON');
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return sendError(res, 'Uploaded file exceeds the 5 MB size limit', 413, 'FILE_TOO_LARGE');
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return sendError(res, 'Unexpected file field in upload request', 400, 'INVALID_UPLOAD');
  }

  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  const message = err.isOperational
    ? err.message
    : statusCode >= 500
      ? 'An internal server error occurred.'
      : err.message;

  if (!env.isProd && statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);
  } else if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}: ${err.message}`);
  }

  return sendError(res, message, statusCode, code, err.isOperational ? err.details : undefined);
}
