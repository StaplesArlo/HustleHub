require('dotenv').config();

const fs = require('fs');
const https = require('https');
const http = require('http');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const seedAdmin = require('./scripts/seedAdmin');
const { logger } = require('./utils/logger');

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const TLS_TERMINATED_BY_PROXY = process.env.TLS_TERMINATED_BY_PROXY === 'true';

const SSL_KEY_PATH = './config/ssl/key.pem';
const SSL_CERT_PATH = './config/ssl/cert.pem';
const sslExists = fs.existsSync(SSL_KEY_PATH) && fs.existsSync(SSL_CERT_PATH);

let server;

async function startServer() {
  // 1. Connect to MongoDB
  await connectDB();

  // 2. Seed admin (idempotent)
  await seedAdmin();

  // 3. Start HTTPS locally. Inside Docker, nginx owns the certificate and sends plain HTTP over
  // the private Compose network, so the API never copies or reads a private key in its image.
  if (TLS_TERMINATED_BY_PROXY) {
    server = http.createServer(app);
    server.listen(PORT, () => {
      logger.info({ event: 'server.started', port: Number(PORT), tlsTerminatedByProxy: true },
        `API listening on the private Docker network at port ${PORT}`);
    });
  } else if (sslExists) {
    const sslOptions = {
      key: fs.readFileSync(SSL_KEY_PATH, 'utf8'),
      cert: fs.readFileSync(SSL_CERT_PATH, 'utf8'),
    };
    server = https.createServer(sslOptions, app);
    server.listen(PORT, () => {
      logger.info({ event: 'server.started', port: Number(PORT), protocol: 'https' },
        `Secure server running at https://localhost:${PORT}`);
    });
  } else {
    if (NODE_ENV === 'production') {
      logger.fatal({ event: 'server.configuration.invalid', keyPath: SSL_KEY_PATH, certPath: SSL_CERT_PATH },
        'SSL certificates are required in production unless TLS_TERMINATED_BY_PROXY=true.');
      process.exit(1);
    }

    server = http.createServer(app);
    server.listen(PORT, () => {
      logger.warn({ event: 'server.started', port: Number(PORT), protocol: 'http' },
        `HTTP development server running at http://localhost:${PORT}`);
    });
  }
}

const shutdown = (signal) => {
  logger.info({ event: 'server.shutdown.started', signal }, 'Closing server gracefully.');

  if (!server) {
    process.exit(0);
  }

  server.close(async () => {
    try {
      await disconnectDB();
    } catch (err) {
      logger.error({ event: 'server.shutdown.database_error', err }, 'Database disconnect failed.');
    }
    logger.info({ event: 'server.shutdown.completed' }, 'Server closed successfully.');
    process.exit(0);
  });

  // Safety net: force exit if graceful shutdown hangs
  const forceExitTimer = setTimeout(() => {
    logger.fatal({ event: 'server.shutdown.timeout' }, 'Force closing after shutdown timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('uncaughtException', (error) => {
  logger.fatal({ event: 'error.uncaught_exception', err: error }, 'Uncaught exception.');
  if (server) {
    shutdown('uncaughtException');
  } else {
    process.exit(1);
  }
});

process.on('unhandledRejection', (reason) => {
  logger.fatal({ event: 'error.unhandled_rejection', err: reason }, 'Unhandled rejection.');
  if (server) {
    shutdown('unhandledRejection');
  } else {
    process.exit(1);
  }
});

startServer().catch((error) => {
  logger.fatal({ event: 'server.start.failed', err: error }, 'Failed to start server.');
  process.exit(1);
});
