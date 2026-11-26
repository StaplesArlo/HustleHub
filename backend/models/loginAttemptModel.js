const mongoose = require('mongoose');

// One record per email that has failed to log in. The email is stored as a SHA-256 hash, never as the address.
const loginAttemptSchema = new mongoose.Schema({
  emailHash: { type: String, required: true, unique: true },
  attempts: { type: Number, default: 0 },
  lockedUntil: { type: Date, default: null },
  // When MongoDB may delete the record: 15 minutes after the first failure, or the end of the lock
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

// TTL index: MongoDB deletes each record once its expiresAt time has passed
loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('LoginAttempt', loginAttemptSchema);
