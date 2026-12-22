import { isProduction } from '../config/env.js';
import { logger } from '../utils/logger.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  let status = error.status ?? 500;
  let message = error.message ?? 'Internal server error';

  if (error.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  } else if (error.code === 11000) {
    status = 409;
    const field = Object.keys(error.keyValue ?? {})[0];
    message = field ? `Duplicate value for "${field}"` : 'Duplicate value';
  } else if (error.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
  }

  if (status >= 500) {
    logger.error(error.message, error.stack);
  }

  res.status(status).json({
    error: {
      message,
      ...(isProduction ? {} : { stack: error.stack }),
    },
  });
}
