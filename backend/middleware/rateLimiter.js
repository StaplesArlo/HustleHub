const rateLimit = require('express-rate-limit');
const { logEvent } = require('../utils/logger');

function rateLimitHandler(name) {
  return (req, res, next, options) => {
    logEvent(req, 'rate_limit.hit', {
      limiter: name,
      statusCode: options.statusCode,
      retryAfter: res.getHeader('Retry-After'),
    });
    return res.status(options.statusCode).json(options.message);
  };
}

/**
 * Rate limiter for general API endpoints.
 */
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // Limit each IP to 100 requests
  standardHeaders: true, // Returns rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disables the `X-RateLimit-*` headers
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
  handler: rateLimitHandler('general'),
});

/**
 * Stricter rate limiter for authentication endpoints to prevent brute force.
 */
const authLimiter = rateLimit({
  windowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 20, // Limit to 20 requests
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
  },
  handler: rateLimitHandler('authentication'),
});

/**
 * Booking rate limiter (NEW for Part 2)
 * Prevents booking spam
 */
const bookingLimiter = rateLimit({
  windowMs: parseInt(process.env.BOOKING_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.BOOKING_RATE_LIMIT_MAX_REQUESTS) || 10, // Limit to 10 bookings
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many bookings created. Please try again later.',
  },
  handler: rateLimitHandler('booking'),
});

module.exports = { limiter, authLimiter, bookingLimiter };
