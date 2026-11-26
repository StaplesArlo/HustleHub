const crypto = require('crypto');
const User = require('../models/userModel');
const LoginAttempt = require('../models/loginAttemptModel');
const { hashPassword, verifyPassword } = require('../utils/password');
const { generateToken } = require('../utils/token');
const { isPasswordBreached } = require('../utils/pwnedApi');
const { logEvent } = require('../utils/logger');

// A real bcrypt hash of a throwaway string. When nobody has the email, login still runs one
// bcrypt comparison against this, so a wrong email takes as long as a wrong password and the
// response time doesn't reveal which emails are registered. It protects no account, so Semgrep's
// bcrypt-hash secret rule is a false positive here and is suppressed on this line only.
const DUMMY_PASSWORD_HASH = '$2b$12$RvDosu/Smb225xGQ0Hd86.S3acF3CVsVjepBxcRW3zAYfLWZLyuGy'; // nosemgrep

// Brute-force lockout policy
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

const sendError = (res, status, code, message) =>
  res.status(status).json({ success: false, message, error: { code } });

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const hashEmail = (email) =>
  crypto.createHash('sha256').update(normalizeEmail(email)).digest('hex');

// POST /api/v1/auth/register
// The validation middleware has already checked the username, email, password policy and role
// (only client or freelancer: nobody can register as an admin).
exports.register = async (req, res, next) => {
  try {
    const { username, email, password, role = 'client' } = req.body;
    const usernameKey = String(username).trim().toLowerCase();
    const emailKey = normalizeEmail(email);

    // Duplicate check on both fields. The unique indexes in the User model are the safety net if
    // two identical requests arrive at the same moment (the error handler turns that into a 409).
    const existing = await User.findOne({ $or: [{ email: emailKey }, { username: usernameKey }] }).lean();
    if (existing) {
      if (existing.email === emailKey) {
        return sendError(res, 409, 'EMAIL_TAKEN', 'That email is already registered.');
      }
      return sendError(res, 409, 'USERNAME_TAKEN', 'That username is already taken.');
    }

    // HIBP breach check. Fail-open: if the HIBP API errors or times out, we don't block
    // registration — isPasswordBreached is expected to resolve false on failure, and this
    // try/catch is a belt-and-braces guard in case it throws.
    let breached = false;
    try {
      breached = await isPasswordBreached(password);
    } catch (err) {
      // Log but don't fail the request
      logEvent(req, 'auth.register.hibp_error', { message: err.message });
      breached = false;
    }
    if (breached) {
      return sendError(
        res,
        422,
        'PASSWORD_BREACHED',
        'This password has appeared in a data breach. Please choose a stronger one.'
      );
    }

    const user = await User.create({
      username: usernameKey,
      usernameDisplay: String(username).trim(),
      email: emailKey,
      password: await hashPassword(password),
      role,
    });

    // Recorded without the email or the password, only who was created and with which role
    logEvent(req, 'auth.register.succeeded', {
      userId: String(user._id),
      role: user.role,
    });

    return res.status(201).json({
      success: true,
      message: 'Account created. You can log in now.',
      data: { user: user.toSafeJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/v1/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const emailKey = normalizeEmail(email);
    const emailHash = hashEmail(email);

    // 1. Check for an active lockout BEFORE touching the user lookup, so a locked account
    //    behaves identically whether or not the email exists.
    const attemptRecord = await LoginAttempt.findOne({ emailHash });
    if (attemptRecord && attemptRecord.lockedUntil && attemptRecord.lockedUntil > Date.now()) {
      const minutesLeft = Math.max(1, Math.ceil((attemptRecord.lockedUntil - Date.now()) / 60000));
      res.set('Retry-After', String(minutesLeft * 60));
      return res.status(429).json({
        success: false,
        message: `Too many failed attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
        error: { code: 'LOGIN_LOCKED' },
      });
    }

    // password has select: false in the model, so it has to be asked for here
    const user = await User.findOne({ email: emailKey }).select('+password');

    // Always run one bcrypt comparison, real hash or dummy, to keep timing constant
    const passwordMatches = await verifyPassword(password, user ? user.password : DUMMY_PASSWORD_HASH);

    // 2. Failed login (unknown user OR wrong password): record the attempt atomically
    if (!user || !passwordMatches) {
      const now = Date.now();
      // Atomic increment so concurrent failures can't clobber each other. If the record is
      // currently locked we still don't extend the lock — it was already rejected above.
      const updated = await LoginAttempt.findOneAndUpdate(
        { emailHash, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date(now) } }] },
        {
          $inc: { attempts: 1 },
          $setOnInsert: {
            emailHash,
            // The TTL index deletes the record at expiresAt: 15 minutes after the first failure...
            expiresAt: new Date(now + LOCKOUT_MS),
          },
        },
        { upsert: true, new: true }
      );

      // On the 5th (or later) failure, set the lockout window
      if (updated && updated.attempts >= MAX_ATTEMPTS && !updated.lockedUntil) {
        updated.lockedUntil = new Date(now + LOCKOUT_MS);
        // ...or, once the email is locked, when the lock ends, so the lock lasts the full 15 minutes
        updated.expiresAt = updated.lockedUntil;
        await updated.save();

        logEvent(req, 'auth.login.locked', {
          emailHash,
          attempts: updated.attempts,
          lockedUntil: updated.lockedUntil,
        });
      }

      // Only a hash of the email goes into the log, never the address or the password
      logEvent(req, 'auth.login.failed', { emailHash });

      // Identical reply whether the email exists or not (prevents user enumeration)
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    // 3. Password is correct — check account state
    if (!user.isActive) {
      return sendError(res, 403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
    }

    // Success: clear the lockout counter for this email
    if (attemptRecord) {
      await LoginAttempt.deleteOne({ emailHash });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    logEvent(req, 'auth.login.succeeded', { userId: String(user._id) });

    return res.json({
      success: true,
      message: 'Logged in.',
      data: { token: generateToken(user), user: user.toSafeJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/v1/auth/me
// authMiddleware has already loaded the user from the database and checked that the account is
// active and the token hasn't been revoked, so the role here always comes from the server.
exports.getMe = async (req, res, next) => {
  try {
    const user = req.fullUser || (await User.findById(req.user.id));
    if (!user) return sendError(res, 401, 'USER_NOT_FOUND', 'User no longer exists.');

    return res.json({ success: true, data: { user: user.toSafeJSON() } });
  } catch (error) {
    return next(error);
  }
};

// POST /api/v1/auth/logout
// Every token carries the user's tokenVersion. Adding 1 to it makes every token issued before
// now fail the check in authMiddleware, so logging out really ends the session on the server,
// not just in the browser.
exports.logout = async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
    return res.json({ success: true, message: 'Logged out. This token can no longer be used.' });
  } catch (error) {
    return next(error);
  }
};

// GET /api/v1/auth/protected (kept from Part 1)
exports.protectedRoute = (req, res) => {
  res.json({
    success: true,
    message: `Hello ${req.user.usernameDisplay || req.user.username}, you accessed a protected route!`,
  });
};
