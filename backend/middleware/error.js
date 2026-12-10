const multer = require('multer');
const Sentry = require('@sentry/node');
const { reportErrorToSentry } = require('../services/monitoring');

/**
 * Central Express error handler. Hides stack traces in production.
 */
function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the maximum allowed size.' : err.message;
    return res.status(status).json({ message });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID format.' });
  }

  if (err.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0]?.message || 'Validation failed.';
    return res.status(400).json({ message: firstMsg });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate record already exists.' });
  }

  if (
    typeof err.message === 'string' &&
    (err.message.startsWith('Only image files') || err.message.startsWith('Allowed files:'))
  ) {
    return res.status(400).json({ message: err.message });
  }

  const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : err.statusCode || 500;
  if (statusCode >= 500) {
    reportErrorToSentry(err, req).catch(() => {});
  }
  res.status(statusCode).json({
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV !== 'production' ? { stack: err.stack } : {}),
  });
}

module.exports = { errorHandler };
