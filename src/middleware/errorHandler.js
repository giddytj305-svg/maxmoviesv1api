import { AppError, sendError } from '../utils/response.js';

/**
 * Handles unmatched routes by forwarding a 404 AppError.
 */
export function notFoundHandler(req, res, next) {
  next(new AppError(`Endpoint not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Global Express error handling middleware.
 * Sanitizes unexpected errors so internal details, credentials, and stack traces never leak.
 */
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    return;
  }

  let statusCode = 500;
  let message = 'Internal server error';

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err && typeof err.status === 'number' && err.status >= 400 && err.status < 600) {
    statusCode = err.status;
    message = statusCode === 400 ? 'Invalid request payload' : 'Request failed';
  }

  return sendError(res, message, statusCode, null);
}

