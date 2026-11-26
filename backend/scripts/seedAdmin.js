require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/userModel');
const { hashPassword } = require('../utils/password');
const { logger, hashEmail } = require('../utils/logger');


// Create the default admin account if it doesn't exist.
// Idempotent — safe to run on every server startup.
 
async function seedAdmin() {
  const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
  const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@hustlehub.local';
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

  if (!ADMIN_PASSWORD) {
    logger.warn({ event: 'admin.seed.skipped' }, 'ADMIN_PASSWORD is not set. Skipping admin seed.');
    return null;
  }

  try {
    const existing = await User.findOne({
      $or: [
        { username: ADMIN_USERNAME.toLowerCase() },
        { email: ADMIN_EMAIL.toLowerCase() },
      ],
    });

    if (existing) {
      logger.info({ event: 'admin.seed.exists' }, 'Admin account already exists.');
      return existing;
    }

    const hashedPassword = await hashPassword(ADMIN_PASSWORD);

    const admin = await User.create({
      username: ADMIN_USERNAME.toLowerCase(),
      usernameDisplay: ADMIN_USERNAME,
      email: ADMIN_EMAIL.toLowerCase(),
      password: hashedPassword,
      role: 'admin',
      isActive: true,
    });

    logger.info({
      event: 'admin.seed.created',
      userId: admin._id.toString(),
      emailHash: hashEmail(ADMIN_EMAIL),
    }, 'Admin account created.');
    return admin;
  } catch (error) {
    logger.error({ event: 'admin.seed.failed', err: error }, 'Failed to seed admin.');
    return null;
  }
}

// Allow running directly: node scripts/seedAdmin.js
if (require.main === module) {
  (async () => {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      await seedAdmin();
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error(err);
      process.exit(1);
    }
  })();
}

module.exports = seedAdmin;
