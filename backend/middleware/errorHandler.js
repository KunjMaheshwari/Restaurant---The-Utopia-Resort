import mongoose from 'mongoose';

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
};

export const errorHandler = (err, _req, res, _next) => {
  const status = err.statusCode || (err.name === 'MulterError' ? 400 : 500);
  const message =
    err.name === 'MulterError' && err.code === 'LIMIT_FILE_SIZE'
      ? 'Image file is too large. Maximum size is 5MB.'
      : status < 500
      ? err.message
      : 'An unexpected server error occurred.';

  if (process.env.NODE_ENV !== 'test' && status >= 500) {
    console.error('[ServerError]', err);
  }

  res.status(status).json({
    success: false,
    message,
  });
};
