const { createHmac, randomUUID } = require('node:crypto');

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const EVENT_LEVELS = {
  'access.denied': 'warn',
  'rate_limit.hit': 'warn',
  'error.unhandled': 'error',
};

const REDACT_PATHS = [
  'authorization',
  'cookie',
  'password',
  'token',
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'details.authorization',
  'details.cookie',
  'details.password',
  'details.token',
  'details.email',
  '*.password',
  '*.token',
];

function loadPino() {
  try {
    return { pino: require('pino'), pinoHttp: require('pino-http') };
  } catch (error) {
    // Jest can still exercise the application before a fresh clone has installed dependencies.
    // A real server must fail immediately rather than silently running without Pino.
    if (process.env.NODE_ENV !== 'test') throw error;
    return null;
  }
}

const noOpLog = Object.freeze({
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {},
  fatal() {},
  child() { return this; },
});

function loggerOptions(pino) {
  return {
    level: process.env.LOG_LEVEL || 'info',
    base: {
      service: 'hustlehub-api',
      environment: process.env.NODE_ENV || 'development',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    serializers: { err: pino.stdSerializers.err },
    redact: { paths: REDACT_PATHS, remove: true },
  };
}

function createLogger(modules) {
  if (!modules) return noOpLog;

  const { pino } = modules;
  const options = loggerOptions(pino);
  const hasAxiom = Boolean(process.env.AXIOM_TOKEN && process.env.AXIOM_DATASET);

  if (!hasAxiom) return pino(options);

  const axiomOptions = {
    dataset: process.env.AXIOM_DATASET,
    token: process.env.AXIOM_TOKEN,
    axiomClient: 'hustlehub-plus/3.0',
  };
  if (process.env.AXIOM_EDGE) axiomOptions.edge = process.env.AXIOM_EDGE;

  return pino(
    options,
    pino.transport({
      targets: [
        { target: 'pino/file', level: options.level, options: { destination: 1 } },
        { target: '@axiomhq/pino', level: options.level, options: axiomOptions },
      ],
    }),
  );
}

const modules = loadPino();
const logger = createLogger(modules);

function requestId(req, res) {
  const supplied = req.headers && req.headers['x-request-id'];
  const id = typeof supplied === 'string' && REQUEST_ID_PATTERN.test(supplied)
    ? supplied
    : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}

function requestPath(req) {
  return String(req.originalUrl || req.url || '/').split('?')[0];
}

function fallbackHttpLogger(req, res, next) {
  req.id = requestId(req, res);
  req.log = noOpLog;
  res.log = noOpLog;
  next();
}

const httpLogger = modules
  ? modules.pinoHttp({
      logger,
      genReqId: requestId,
      wrapSerializers: false,
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
            path: requestPath(req),
            remoteAddress: req.ip || req.socket?.remoteAddress,
          };
        },
        res(res) {
          return { statusCode: res.statusCode };
        },
        err: modules.pino.stdSerializers.err,
      },
      customLogLevel(req, res, error) {
        if (error || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      customSuccessMessage(req, res) {
        return `${req.method} ${requestPath(req)} completed with ${res.statusCode}`;
      },
      customErrorMessage(req, res) {
        return `${req.method} ${requestPath(req)} failed with ${res.statusCode}`;
      },
    })
  : fallbackHttpLogger;

function hashEmail(email) {
  const key = process.env.LOG_HASH_SECRET || process.env.JWT_SECRET || 'hustlehub-test-only-key';
  return createHmac('sha256', key)
    .update(String(email || '').trim().toLowerCase())
    .digest('hex');
}

function logEvent(req, event, details = {}) {
  if (!event || typeof event !== 'string') {
    throw new TypeError('A structured event name is required.');
  }

  const eventLogger = req?.log || logger;
  const level = EVENT_LEVELS[event] || 'info';
  const record = {
    event,
    requestId: req?.id,
    userId: req?.user?.id,
    role: req?.user?.role,
    method: req?.method,
    path: req ? requestPath(req) : undefined,
    details,
  };

  eventLogger[level](record, event);
}

module.exports = { logger, httpLogger, logEvent, hashEmail };
