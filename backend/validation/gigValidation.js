const { body, param, query } = require('express-validator');
const { handleValidationErrors } = require('../middleware/validation');
const { GIG_CATEGORIES } = require('../models/gigModel');
const { sanitizeText } = require('../utils/sanitizeText');

const titleRule = (optional = false) => {
  let rule = body('title');
  if (optional) rule = rule.optional();
  else rule = rule.exists({ checkNull: true }).withMessage('Title is required.').bail();

  return rule
    .isString().withMessage('Title must be text.').bail()
    .customSanitizer(sanitizeText)
    .notEmpty().withMessage('Title is required.').bail()
    .isLength({ min: 3, max: 100 }).withMessage('Title must be between 3 and 100 characters.');
};

const descriptionRule = (optional = false) => {
  let rule = body('description');
  if (optional) rule = rule.optional();
  else rule = rule.exists({ checkNull: true }).withMessage('Description is required.').bail();

  return rule
    .isString().withMessage('Description must be text.').bail()
    .customSanitizer(sanitizeText)
    .notEmpty().withMessage('Description is required.').bail()
    .isLength({ min: 20, max: 2000 })
    .withMessage('Description must be between 20 and 2000 characters.');
};

const categoryRule = (optional = false) => {
  let rule = body('category');
  if (optional) rule = rule.optional();
  else rule = rule.exists({ checkFalsy: true }).withMessage('Category is required.').bail();

  return rule
    .isString().withMessage('Category must be text.').bail()
    .trim()
    .toLowerCase()
    .isIn(GIG_CATEGORIES)
    .withMessage(`Category must be one of: ${GIG_CATEGORIES.join(', ')}.`);
};

const priceRule = (optional = false) => {
  let rule = body('price');
  if (optional) rule = rule.optional();
  else rule = rule.exists({ checkNull: true }).withMessage('Price is required.').bail();

  return rule
    .isFloat({ min: 1, max: 1000000 })
    .withMessage('Price must be between 1 and 1000000.')
    .toFloat();
};

const deliveryTimeRule = (optional = false) => {
  let rule = body('deliveryTime');
  if (optional) rule = rule.optional();
  else rule = rule.exists({ checkNull: true }).withMessage('Delivery time is required.').bail();

  return rule
    .isInt({ min: 1, max: 365 })
    .withMessage('Delivery time must be a whole number between 1 and 365 days.')
    .toInt();
};

const requireAtLeastOneUpdate = body().custom((value) => {
  const allowedFields = ['title', 'description', 'category', 'price', 'deliveryTime'];
  if (!value || !allowedFields.some((field) => Object.hasOwn(value, field))) {
    throw new Error('At least one gig field must be supplied.');
  }
  return true;
});

const validateGigId = [
  param('id').isMongoId().withMessage('Gig ID must be a valid MongoDB ID.'),
  handleValidationErrors,
];

const validateCreateGig = [
  titleRule(),
  descriptionRule(),
  categoryRule(),
  priceRule(),
  deliveryTimeRule(),
  handleValidationErrors,
];

const validateUpdateGig = [
  requireAtLeastOneUpdate,
  titleRule(true),
  descriptionRule(true),
  categoryRule(true),
  priceRule(true),
  deliveryTimeRule(true),
  handleValidationErrors,
];

const validateBrowseGigs = [
  query('q')
    .optional()
    .isString().withMessage('Search must be text.').bail()
    .customSanitizer(sanitizeText)
    .isLength({ max: 100 }).withMessage('Search must not exceed 100 characters.'),
  query('category')
    .optional()
    .isString().withMessage('Category must be text.').bail()
    .trim()
    .toLowerCase()
    .isIn(GIG_CATEGORIES)
    .withMessage(`Category must be one of: ${GIG_CATEGORIES.join(', ')}.`),
  query('minPrice')
    .optional()
    .isFloat({ min: 0, max: 1000000 }).withMessage('Minimum price is invalid.')
    .toFloat(),
  query('maxPrice')
    .optional()
    .isFloat({ min: 0, max: 1000000 }).withMessage('Maximum price is invalid.')
    .toFloat()
    .custom((maxPrice, { req }) => {
      if (req.query.minPrice !== undefined && maxPrice < Number(req.query.minPrice)) {
        throw new Error('Maximum price must be greater than or equal to minimum price.');
      }
      return true;
    }),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive whole number.').toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50.')
    .toInt(),
  handleValidationErrors,
];

module.exports = {
  validateGigId,
  validateCreateGig,
  validateUpdateGig,
  validateBrowseGigs,
};
