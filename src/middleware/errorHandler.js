import { AppError, sendError } from '../utils/response.js';

/**
 * Handles unmatched routes by forwarding a 404 AppError.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Endpoint not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Global Express error handling middleware.
 * Logs unexpected errors server-side and sanitizes responses.
 */
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    return;
  }

  if (!res.getHeader('Access-Control-Allow-Origin')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  let statusCode = 500;
  let message = 'Internal server error';

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err && typeof err.status === 'number' && err.status >= 400 && err.status < 600) {
    statusCode = err.status;
    message = statusCode === 400 ? 'Invalid request payload' : 'Request failed';
  } else {
    console.error(`[ErrorHandler] Unhandled error on ${req.method} ${req.originalUrl}:`, err?.message || err);
  }

  return sendError(res, message, statusCode);
}
