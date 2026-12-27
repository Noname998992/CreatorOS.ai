export function sendSuccess(res, data = null, message = 'Success', statusCode = 200, meta = undefined) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export function sendError(res, message = 'Something went wrong', statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
  const payload = {
    success: false,
    error: {
      code,
      message,
    },
  };
  if (details !== undefined && details !== null) {
    payload.error.details = details;
  }
  return res.status(statusCode).json(payload);
}
