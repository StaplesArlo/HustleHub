const { validationResult } = require('express-validator');
const {
  usernameRules,
  emailRules,
  roleRules,
  passwordRules,
  loginEmailRules,
  loginPasswordRules,
} = require('../validation/validationSchemas');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  // only field and message are sent back, errors.array() also contains the
  // value that was submitted which for a password field is the password
  return res.status(422).json({
    success: false,
    message: 'Validation failed.',
    error: { code: 'VALIDATION_FAILED' },
    errors: errors.array().map((error) => ({
      field: error.path,
      message: error.msg,
    })),
  });
};

const validateRegister = [usernameRules, emailRules, passwordRules, roleRules, handleValidationErrors];

const validateLogin = [loginEmailRules, loginPasswordRules, handleValidationErrors];

module.exports = { validateRegister, validateLogin, handleValidationErrors };
