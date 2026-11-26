const { body } = require('express-validator');
const { handleValidationErrors } = require('../middleware/validation');

/**
 * Validation rules for creating a booking. Only these fields are read by the controller; a
 * price or amount in the body is ignored because the price always comes from the gig in the
 * database.
 */
const validateBooking = [
  body('gigId')
    .trim()
    .notEmpty()
    .withMessage('Gig ID is required')
    .bail()
    .isMongoId()
    .withMessage('Invalid Gig ID format'),

  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
    .escape(),

  body('scheduledDate')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date must be a valid date')
    .toDate(),

  // Same 422 reply shape as every other validation error in the API
  handleValidationErrors,
];

module.exports = { validateBooking };
