const DEVELOPER_NAME = 'Max';

/**
 * Operational application error carrying an HTTP status code.
 */
export class AppError extends Error {
  /**
   * @param {string} message - Safe client-facing error message.
   * @param {number} [statusCode=500] - HTTP status code.
   */
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

/**
 * Sends a standardized successful JSON envelope.
 * @param {import('express').Response} res
 * @param {*} data
 * @param {number} [code=200]
 */
export function sendSuccess(res, data, code = 200) {
  return res.status(code).json({
    code,
    success: true,
    developer: DEVELOPER_NAME,
    data,
  });
}

/**
 * Sends a standardized error JSON envelope.
 * @param {import('express').Response} res
 * @param {string} message
 * @param {number} [code=500]
 */
export function sendError(res, message, code = 500) {
  return res.status(code).json({
    code,
    success: false,
    developer: DEVELOPER_NAME,
    message,
  });
}

/**
 * Wraps async Express route handlers and forwards rejections to error middleware.
 * @param {Function} fn
 * @returns {import('express').RequestHandler}
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Middleware factory returning HTTP 405 Method Not Allowed for unsupported methods.
 * @param {string[]} [allowedMethods=['GET']]
 * @returns {import('express').RequestHandler}
 */
export function methodNotAllowed(allowedMethods = ['GET']) {
  const allowHeader = allowedMethods.join(', ');
  return (req, res) => {
    res.set('Allow', allowHeader);
    return sendError(
      res,
      `Method ${req.method} is not allowed on ${req.originalUrl}. Allowed: ${allowHeader}`,
      405
    );
  };
}

/**
 * Validates that a query or route parameter is a non-empty string.
 * @param {*} value
 * @param {string} name
 * @returns {string}
 */
export function requireStringParam(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`Missing or empty required parameter: ${name}`, 400);
  }
  return value.trim();
}

/**
 * Parses an optional integer query parameter with bounds checking.
 * @param {*} value
 * @param {number} defaultValue
 * @param {string} name
 * @param {number} [min=0]
 * @param {number} [max=Number.MAX_SAFE_INTEGER]
 * @returns {number}
 */
export function parseIntParam(value, defaultValue, name, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new AppError(`Invalid integer parameter: ${name}`, 400);
  }

  return parsed;
}
