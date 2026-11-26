// Central error handler. Every error in the app ends up here, so the client always receives
// the same safe JSON shape:
//   { success: false, message: '...', error: { code: '...' } }
// Stack traces, file paths and the values people submitted never leave the server.
// Unexpected errors are logged here so they can still be debugged.
const { logEvent } = require('../utils/logger');

// The code sent back when an error has a status but no code of its own.
const CODES_BY_STATUS = {
  400: 'BAD_REQUEST',
  401: 'AUTHENTICATION_REQUIRED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'VALIDATION_FAILED',
  429: 'RATE_LIMITED',
};

const sendError = (res, status, code, message, extra = {}) =>
  res.status(status).json({ success: false, message, error: { code }, ...extra });

// Mongoose's own validation messages can include the value that was sent, so each field gets a
// general message instead (the same reason Part 1 never echoes submitted values).
const describeFieldProblem = (fieldError) => {
  switch (fieldError.kind) {
    case 'required':
      return `${fieldError.path} is required.`;
    case 'min':
    case 'max':
    case 'minlength':
    case 'maxlength':
      return `${fieldError.path} is outside the allowed range.`;
    case 'enum':
      return `${fieldError.path} is not one of the allowed values.`;
    default:
      return `${fieldError.path} is not valid.`;
  }
};

const errorHandler = (err, req, res, next) => {
  // If part of the response was already sent, only Express can close the connection properly.
  if (res.headersSent) return next(err);

  // express.json() could not read the body
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Request body is not valid JSON.');
  }

  // The body is bigger than the limit set in app.js
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.');
  }

  // Mongoose could not convert a value to the right type. Usually a malformed id in the URL,
  // e.g. /api/v1/gigs/abc. Without this it would fall through to a 500.
  if (err.name === 'CastError') {
    return sendError(res, 400, 'INVALID_ID', 'The ID in the request is not valid.');
  }

  // A document broke the rules in its Mongoose schema
  if (err.name === 'ValidationError' && err.errors) {
    const errors = Object.values(err.errors).map((fieldError) => ({
      field: fieldError.path,
      message: describeFieldProblem(fieldError),
    }));
    return sendError(res, 422, 'VALIDATION_FAILED', 'Validation failed.', { errors });
  }

  // A unique index refused a duplicate, e.g. an email that is already registered. The
  // controllers check for duplicates first; this catches two requests that arrive together.
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (field) {
      return sendError(res, 409, `${field.toUpperCase()}_TAKEN`, `That ${field} is already in use.`);
    }
    return sendError(res, 409, 'DUPLICATE', 'That record already exists.');
  }

  // Errors we create ourselves with a 4xx status, for example:
  //   const error = new Error('Origin not allowed'); error.statusCode = 403; next(error);
  const status = err.statusCode || err.status;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    const code = typeof err.code === 'string' ? err.code : CODES_BY_STATUS[status] || 'REQUEST_FAILED';
    return sendError(res, status, code, err.message || 'The request could not be completed.');
  }

  // Anything else is a bug or an outage: log the details here, send a general message back.
  logEvent(req, 'error.unhandled', {
    error: {
      name: err.name,
      message: err.message,
      stack: err.stack,
    },
  });
  return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
};

module.exports = { errorHandler };
