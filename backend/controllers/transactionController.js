const Transaction = require('../models/transactionModel');

/**
 * @desc    Get all transactions for the logged-in user
 * @route   GET /api/v1/transactions
 * @access  Private
 */
exports.getTransactions = async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === 'client') {
      filter.client = req.user.id;
    } else if (req.user.role === 'freelancer') {
      filter.freelancer = req.user.id;
    }
    // Admin sees all

    const transactions = await Transaction.find(filter)
      .populate('gig', 'title')
      .populate('client', 'username')
      .populate('freelancer', 'username')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single transaction
 * @route   GET /api/v1/transactions/:id
 * @access  Private (Owner only)
 */
exports.getTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
      .populate('booking')
      .populate('gig', 'title')
      .populate('client', 'username')
      .populate('freelancer', 'username');

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    const isClient = transaction.client._id.toString() === req.user.id;
    const isFreelancer = transaction.freelancer._id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isClient && !isFreelancer && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this transaction',
      });
    }

    res.status(200).json({
      success: true,
      data: transaction,
    });
  } catch (error) {
    next(error);
  }
};

// The freelancer income summary (total, per gig and per month) is GET /api/v1/income/summary,
// in incomeController.js.
