const { query } = require('express-validator');
const { handleValidationErrors } = require('../middleware/validation');
const { AGE_BANDS } = require('../utils/taxCalculator');

// GET /api/v1/income/tax?otherIncome=300000&ageBand=under65, both optional.

// R100 million is far above any real salary and keeps the sums well within safe integers.
const MAX_OTHER_INCOME = 100000000;

const otherIncomeRule = query('otherIncome')
  .optional()
  .trim()
  .isInt({ min: 0, max: MAX_OTHER_INCOME })
  .withMessage(`otherIncome must be a whole number of Rands from 0 to ${MAX_OTHER_INCOME}.`)
  .bail()
  .toInt();

const ageBandRule = query('ageBand')
  .optional()
  .trim()
  .isIn(AGE_BANDS)
  .withMessage(`ageBand must be one of: ${AGE_BANDS.join(', ')}.`);

// handleValidationErrors gives the same 422 reply as the rest of the API
const validateTaxQuery = [otherIncomeRule, ageBandRule, handleValidationErrors];

module.exports = { validateTaxQuery, MAX_OTHER_INCOME };
