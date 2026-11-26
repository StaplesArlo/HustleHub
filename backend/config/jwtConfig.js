const secret = process.env.JWT_SECRET;

if (!secret || secret.length < 32) {
  throw new Error('JWT_SECRET must contain at least 32 characters.');
}

// Tokens are short-lived (1 hour by default). Logging out or being deactivated also revokes
// them straight away through tokenVersion (see authMiddleware.js).
module.exports = {
  secret,
  expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  issuer: process.env.JWT_ISSUER || 'hustlehub-plus',
  audience: process.env.JWT_AUDIENCE || 'hustlehub-plus-api',
};
