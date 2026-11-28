import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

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
  } else if (err.name === 'ValidationError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    const firstIssue = Object.values(err.errors || {})[0];
    message = firstIssue?.message || 'Validation failed.';
  } else if (err.name === 'CastError') {
    status = 400;
    code = 'INVALID_ID';
    message = `Invalid ${err.path || 'identifier'} format.`;
  } else if (err.code === 11000) {
    status = 409;
    code = 'DUPLICATE_KEY';
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    message = `A record with this ${field} already exists.`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    code = 'UNAUTHORIZED';
    message = 'Session expired or invalid. Please sign in again.';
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
