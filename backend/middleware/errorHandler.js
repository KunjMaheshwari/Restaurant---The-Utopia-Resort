import { isValidUuid, isValidObjectId } from '../utils/id.js';
import { logger } from '../utils/logger.js';

export { isValidUuid, isValidObjectId };

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
};

export const errorHandler = (err, req, res, _next) => {
  let status = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected server error occurred.';

  if (err.name === 'MulterError') {
    status = 400;
    code = 'UPLOAD_ERROR';
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image file is too large. Maximum size is 5MB.'
        : err.message;
  } else if (err.code === 'P2002') {
    status = 409;
    code = 'DUPLICATE_KEY';
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target || 'record';
    message = `A record with this ${target} already exists.`;
  } else if (err.code === 'P2025') {
    status = 404;
    code = 'NOT_FOUND';
    message = 'Requested record was not found.';
  } else if (err.code === 'P2023' || err.code === 'P2003') {
    status = 400;
    code = 'INVALID_REFERENCE';
    message = 'Invalid identifier or referenced record.';
  } else if (err.name === 'ValidationError' || err.name === 'PrismaClientValidationError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed.';
  } else if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body.';
  } else if (status >= 500) {
    message = 'An unexpected server error occurred.';
  }

  if (status >= 500) {
    logger.error('Unhandled server error', {
      requestId: req?.requestId,
      method: req?.method,
      path: req?.originalUrl,
      error: err.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
    });
  }

  const payload = {
    success: false,
    code,
    message,
  };
  if (err.details && status < 500) {
    payload.details = err.details;
  }

  res.status(status).json(payload);
};
