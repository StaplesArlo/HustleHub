require('dotenv').config();

const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const gigRoutes = require('./routes/gigRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const incomeRoutes = require('./routes/incomeRoutes');

const { errorHandler } = require('./middleware/errorHandler');
const { limiter, authLimiter, bookingLimiter } = require('./middleware/rateLimiter');
const { httpLogger, logEvent } = require('./utils/logger');

const app = express();
const NODE_ENV = process.env.NODE_ENV || 'development';

// Only trust the one reverse proxy hop used by Docker. Outside Docker, forwarded client IP
// headers remain untrusted so a caller cannot evade the IP-based rate limits by spoofing them.
if (process.env.TLS_TERMINATED_BY_PROXY === 'true') app.set('trust proxy', 1);

// SECURITY HEADERS
// Helmet sets the security headers on every response. The Content Security Policy only allows
// scripts, styles, images and API calls from our own origin, so injected scripts or styles from
// other sites are blocked by the browser.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  }),
);

// CORS
// Only the origins listed in CORS_ORIGIN may call the API from a browser. Any other origin gets
// a 403 from the error handler instead of a confusing 500.
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:3000', 'http://localhost:3001', 'https://localhost:3000', 'https://localhost:3001'];

const corsOptions = {
  origin(origin, callback) {
    // Requests with no Origin header (Postman, curl, same-origin GETs) are allowed
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);

    const error = new Error('Origin not allowed by CORS.');
    error.statusCode = 403;
    error.code = 'CORS_ORIGIN_NOT_ALLOWED';
    return callback(error);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true,
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));

// STRUCTURED LOGGING
// pino-http creates a request ID, returns it as X-Request-Id and logs only safe request metadata.
// It deliberately excludes request bodies, cookies, tokens and the Authorization header.
app.use(httpLogger);
app.use((req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode === 401 || res.statusCode === 403) {
      logEvent(req, 'access.denied', { statusCode: res.statusCode });
    }
  });
  next();
});

// BODY PARSING
// 100 kb is far more than any request in this app needs (the longest field is a 2000-character
// gig description), and a small limit stops someone tying up the server with huge bodies.
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// DATA SANITISATION
// mongoSanitize removes keys that start with $ or contain a dot, which blocks NoSQL operator
// injection such as { "email": { "$gt": "" } }. xss() escapes HTML in request strings and hpp()
// stops repeated query parameters (?role=a&role=b) from turning into arrays.
app.use(mongoSanitize());
app.use(xss());
app.use(hpp());

// RATE LIMITING
app.use('/api', limiter);
// The stricter limit is mounted before the auth routes, so failed attempts are counted too
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.post('/api/v1/bookings', bookingLimiter);

// STATIC FILES
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API ROUTES
// Every route except register, login and the health check needs a valid JWT. Each router
// applies authMiddleware itself, and the role checks sit on the individual routes.
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/gigs', gigRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/transactions', transactionRoutes);
app.use('/api/v1/income', incomeRoutes);

// HEALTH CHECK
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'HustleHub+ API is running',
    timestamp: new Date().toISOString(),
    environment: NODE_ENV,
    version: '2.0.0',
    endpoints: {
      auth: '/api/v1/auth',
      admin: '/api/v1/admin',
      gigs: '/api/v1/gigs',
      bookings: '/api/v1/bookings',
      transactions: '/api/v1/transactions',
      income: '/api/v1/income',
      health: '/api/health',
    },
  });
});

// THE REACT APP
// After `npm run build` in the frontend folder, Express serves the built app from the same
// HTTPS origin, so the pages get the same Helmet headers and CSP as the API.
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(path.join(frontendDist, 'index.html'))) {
  app.use(express.static(frontendDist));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
}

// 404: same JSON shape as every other error
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Resource not found',
    error: { code: 'NOT_FOUND' },
  });
});

// ERROR HANDLER (must be last)
app.use(errorHandler);

module.exports = app;
