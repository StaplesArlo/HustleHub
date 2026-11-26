const express = require('express');
const { getTransactions, getTransaction } = require('../controllers/transactionController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// All transaction routes require authentication. Each user only gets their own transactions:
// a client sees what they paid, a freelancer what they earned, the admin sees everything.
router.use(authMiddleware);

router.get('/', getTransactions);
router.get('/:id', getTransaction);

module.exports = router;
