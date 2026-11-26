const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  listGigs,
  listMyGigs,
  getGig,
  createGig,
  updateGig,
  deleteGig,
} = require('../controllers/gigController');
const {
  validateGigId,
  validateCreateGig,
  validateUpdateGig,
  validateBrowseGigs,
} = require('../validation/gigValidation');

const router = express.Router();
const freelancerOnly = authMiddleware.authorize('freelancer');

// Part 2 requires every route except auth and health to have a valid JWT.
router.use(authMiddleware);

router.get('/', validateBrowseGigs, listGigs);
router.get('/mine', freelancerOnly, listMyGigs);
router.post('/', freelancerOnly, validateCreateGig, createGig);
router.get('/:id', validateGigId, getGig);
router.patch('/:id', freelancerOnly, validateGigId, validateUpdateGig, updateGig);
router.delete('/:id', freelancerOnly, validateGigId, deleteGig);

module.exports = router;
