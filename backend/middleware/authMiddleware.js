const { verifyToken } = require('../utils/token');
const User = require('../models/userModel');

function sendAuthError(res, status, code, message) {
  return res.status(status).json({
    success: false,
    message,
    error: { code },
  });
}

async function authMiddleware(req, res, next) {
  const authorization = req.get('authorization');

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return sendAuthError(
      res,
      401,
      'AUTHENTICATION_REQUIRED',
      'A valid Bearer token is required.',
    );
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    return sendAuthError(
      res,
      401,
      'AUTHENTICATION_REQUIRED',
      'A valid Bearer token is required.',
    );
  }

  try {
    const payload = verifyToken(token);

    // Fetch user from DB to check current state
    const user = await User.findById(payload.sub);
    if (!user) {
      return sendAuthError(
        res,
        401,
        'USER_NOT_FOUND',
        'User no longer exists.',
      );
    }

    if (!user.isActive) {
      return sendAuthError(
        res,
        403,
        'ACCOUNT_DEACTIVATED',
        'Your account has been deactivated.',
      );
    }

    // Check tokenVersion (logout invalidation)
    if ((user.tokenVersion || 0) !== (payload.tokenVersion || 0)) {
      return sendAuthError(
        res,
        401,
        'TOKEN_INVALIDATED',
        'This token has been invalidated. Please log in again.',
      );
    }

    req.user = {
      id: user._id.toString(),
      username: user.username,
      usernameDisplay: user.usernameDisplay,
      email: user.email,
      role: user.role,
    };

    req.fullUser = user; // Full doc if needed downstream
    return next();
  } catch {
    return sendAuthError(
      res,
      401,
      'INVALID_TOKEN',
      'The authentication token is invalid or expired.',
    );
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return sendAuthError(
        res,
        403,
        'FORBIDDEN',
        'You do not have permission to perform this action.',
      );
    }

    return next();
  };
}

// Default export preserves existing route imports:
// const authMiddleware = require('../middleware/authMiddleware');
module.exports = authMiddleware;
module.exports.authMiddleware = authMiddleware;
module.exports.authorize = authorize;