const { body } = require('express-validator');

// Admin is left out on purpose so nobody can register as one.
const ALLOWED_ROLES = ['client', 'freelancer'];

const usernameRules = body('username')
  .exists({ checkFalsy: true }).withMessage('Username is required.').bail()
  .isString().withMessage('Username must be text.').bail()
  .trim()
  .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters.')
  .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username may only contain letters, numbers and underscores.');

const emailRules = body('email')
  .exists({ checkFalsy: true }).withMessage('Email is required.').bail()
  .isString().withMessage('Email must be text.').bail()
  .trim()
  .isEmail().withMessage('Please provide a valid email address.')
  .normalizeEmail();

const roleRules = body('role')
  .optional()
  .isString().withMessage('Role must be text.').bail()
  .trim()
  .toLowerCase()
  .isIn(ALLOWED_ROLES)
    .withMessage(`Role must be one of: ${ALLOWED_ROLES.join(', ')}.`);

// No trim because trimming would silently change someone's password
const passwordRules = body('password')
  .exists({ checkFalsy: true }).withMessage('Password is required.').bail()
  .isString().withMessage('Password must be text.').bail()
  .isLength({ min: 15, max: 64 })
    .withMessage('Password must be 15-64 characters long.')
  .custom((value) => {
    if (Buffer.byteLength(value, 'utf8') > 72) {
      throw new Error('Password cannot exceed 72 bytes.');
    }
    return true;
  });
// Login only checks presence — applying the full password policy here would
// hand an attacker the rules.
const loginEmailRules = body('email')
  .exists({ checkFalsy: true }).withMessage('Email is required.').bail()
  .isString().withMessage('Email must be text.').bail()
  .trim()
  .isEmail().withMessage('Please provide a valid email address.')
  .normalizeEmail();

const loginPasswordRules = body('password')
  .exists({ checkFalsy: true }).withMessage('Password is required.').bail()
  .isString().withMessage('Password must be text.');

module.exports = {
  ALLOWED_ROLES,
  usernameRules,
  emailRules,
  roleRules,
  passwordRules,
  loginEmailRules,
  loginPasswordRules,
};