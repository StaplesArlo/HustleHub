const jwt = require('jsonwebtoken');
const jwtConfig = require('../config/jwtConfig');

const JWT_ALGORITHM = 'HS256';

function ensureJwtConfig() {
  if (typeof jwtConfig.secret !== 'string' || jwtConfig.secret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }
}

 // Generate a signed JWT for the given user.
 // Accepts both Mongoose documents (_id) and plain objects (id).

function generateToken(user) {
  ensureJwtConfig();

  if (!user) {
    throw new TypeError('Cannot generate a token without a user object.');
  }

  // Mongoose documents expose `_id`; in-memory objects use `id`.
  const userId = user._id || user.id;

  if (!userId) {
    throw new TypeError('Cannot generate a token without a user id.');
  }

  const payload = {
    username: user.username,
    role: user.role,
    tokenVersion: user.tokenVersion || 0,
  };

  const options = {
    algorithm: JWT_ALGORITHM,
    expiresIn: jwtConfig.expiresIn || '1h',
    subject: String(userId),
  };

  if (jwtConfig.issuer) options.issuer = jwtConfig.issuer;
  if (jwtConfig.audience) options.audience = jwtConfig.audience;

  return jwt.sign(payload, jwtConfig.secret, options);
}


 // Verify a JWT and return its decoded payload.
 // Throws if the token is invalid, expired, or fails issuer/audience checks.

function verifyToken(token) {
  ensureJwtConfig();

  const options = {
    algorithms: [JWT_ALGORITHM],
  };

  if (jwtConfig.issuer) options.issuer = jwtConfig.issuer;
  if (jwtConfig.audience) options.audience = jwtConfig.audience;

  return jwt.verify(token, jwtConfig.secret, options);
}

module.exports = {
  generateToken,
  verifyToken,
};