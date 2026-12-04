import env from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, res, next) {
  next(
    new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, {
      code: 'ROUTE_NOT_FOUND',
    })
  );
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred.';
  let details = err.details || null;
  let recoverable = err.recoverable ?? statusCode < 500;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed.';
    details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    recoverable = true;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_IDENTIFIER';
    message = `Invalid identifier format for ${err.path}.`;
    recoverable = true;
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RECORD';
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `A record with that ${fields.join(', ')} already exists.`
      : 'Duplicate record conflict.';
    recoverable = true;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'AUTH_TOKEN_INVALID';
    message = err.name === 'TokenExpiredError' ? 'Session expired. Please sign in again.' : 'Invalid authentication token.';
    recoverable = true;
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds the allowed size limit.';
    recoverable = true;
  }

  if (statusCode >= 500 && env.isProd) {
    message = 'An internal server error occurred. Please try again safely.';
    details = null;
  }

  if (statusCode >= 500 && !env.isTest) {
    console.error(`[Error] ${code}:`, err.stack || err.message);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      recoverable,
      ...(details ? { details } : {}),
    },
  });
}
