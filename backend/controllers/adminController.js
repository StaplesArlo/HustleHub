const User = require('../models/userModel');
const { logEvent } = require('../utils/logger');

const ALLOWED_ROLES = ['client', 'freelancer', 'admin'];


 // Escape regex metacharacters so user input is treated as a literal string.
 // Prevents ReDoS via crafted search terms and stops `.` and `*` from accidentally matching as wildcards.

function escapeRegex(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

 // @desc    List all users (with optional filters)
 // @route   GET /api/v1/admin/users
 // @access  Private (Admin only)
 
exports.listUsers = async (req, res, next) => {
  try {
    const { role, isActive, search } = req.query;

    const filter = {};

    if (role) {
      if (!ALLOWED_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid role. Must be one of: ${ALLOWED_ROLES.join(', ')}`,
        });
      }
      filter.role = role;
    }

    if (isActive === 'true') filter.isActive = true;
    else if (isActive === 'false') filter.isActive = false;

    if (search) {
      // Cut to 100 characters first, then escape, so the cut can never split an escape
      // sequence (a trailing backslash would make new RegExp throw and the request fail)
      const safe = escapeRegex(String(search).slice(0, 100));
      const pattern = new RegExp(safe, 'i');
      filter.$or = [{ username: pattern }, { email: pattern }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      data: users.map((u) => u.toSafeJSON()),
    });
  } catch (error) {
    return next(error);
  }
};

 // @desc    Get a single user by ID
 // @route   GET /api/v1/admin/users/:id
 // @access  Private (Admin only)

exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.status(200).json({ success: true, data: user.toSafeJSON() });
  } catch (error) {
    return next(error);
  }
};

 // @desc    Deactivate a user account
 // @route   PATCH /api/v1/admin/users/:id/deactivate
 // @access  Private (Admin only)

exports.deactivateUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account',
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!user.isActive) {
      return res.status(400).json({
        success: false,
        message: 'User is already deactivated',
      });
    }

    user.isActive = false;
    // Bump tokenVersion so any existing tokens become invalid immediately.
    // Combined with the isActive check in authMiddleware, this locks the account out on the very next request.
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save({ validateBeforeSave: false });

    logEvent(req, 'admin.user.deactivated', {
      targetUserId: user._id.toString(),
      targetRole: user.role,
    });

    return res.status(200).json({
      success: true,
      message: `User ${user.username} deactivated`,
      data: user.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @desc    Reactivate a user account
 * @route   PATCH /api/v1/admin/users/:id/activate
 * @access  Private (Admin only)
 */
exports.activateUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isActive) {
      return res.status(400).json({
        success: false,
        message: 'User is already active',
      });
    }

    user.isActive = true;
    // Intentionally do NOT reset tokenVersion — tokens issued before the
    // deactivation must remain invalid, forcing the user to log in fresh.
    await user.save({ validateBeforeSave: false });

    logEvent(req, 'admin.user.activated', {
      targetUserId: user._id.toString(),
      targetRole: user.role,
    });

    return res.status(200).json({
      success: true,
      message: `User ${user.username} activated`,
      data: user.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
};
