const mongoose = require('mongoose');
const { logger } = require('../utils/logger');

/**
 * Connect to MongoDB (Atlas). server.js calls this before it starts listening, so the API never
 * accepts requests it can't serve.
 */
const connectDB = async () => {
  const MONGODB_URI = process.env.MONGODB_URI;

  // Every model is a Mongoose model now, so there is nothing to fall back to: without a
  // connection string each request would just hang for 10 seconds and fail.
  if (!MONGODB_URI) {
    logger.fatal({ event: 'database.configuration.missing' },
      'MONGODB_URI is not set, so the API cannot reach the database.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    logger.info({
      event: 'database.connected',
      host: conn.connection.host,
      database: conn.connection.name,
    }, 'MongoDB connected.');

    mongoose.connection.on('error', (err) => {
      logger.error({ event: 'database.error', err }, 'MongoDB connection error.');
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn({ event: 'database.disconnected' }, 'MongoDB disconnected.');
    });

    return conn;
  } catch (error) {
    logger.fatal({ event: 'database.connection_failed', err: error }, 'MongoDB connection failed.');
    process.exit(1);
  }
};

/**
 * Graceful shutdown of MongoDB connection
 */
const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
    logger.info({ event: 'database.closed' }, 'MongoDB connection closed.');
  } catch (error) {
    logger.error({ event: 'database.close_failed', err: error }, 'Error closing MongoDB connection.');
  }
};

module.exports = { connectDB, disconnectDB };
