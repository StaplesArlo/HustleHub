const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/authMiddleware');
const { getIncomeSummary, getTaxEstimate } = require('../controllers/incomeController');
const { validateTaxQuery } = require('../validation/taxValidation');

const router = express.Router();

// Fail fast if a handler name doesn't match the controller export
[
  ['getIncomeSummary', getIncomeSummary],
  ['getTaxEstimate', getTaxEstimate],
].forEach(([name, fn]) => {
  if (typeof fn !== 'function') {
    throw new Error(`incomeRoutes: handler "${name}" is not a function — check the controller export name`);
  }
});

// Freelancers only: no token gets 401, clients and admins get 403. The role check runs before
// the validation, so a client is turned away before their query is even looked at.
router.get('/summary', authMiddleware, authorize('freelancer'), getIncomeSummary);
router.get('/tax', authMiddleware, authorize('freelancer'), validateTaxQuery, getTaxEstimate);

module.exports = router;
