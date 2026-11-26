const Transaction = require('../models/transactionModel');
const { buildTaxReport, saMonthKey, taxYearOf, taxYearRange } = require('../utils/taxCalculator');

// GET /api/v1/income/summary (freelancers only)
// Worked out from the completed transactions on every request instead of storing a running
// total, so it can never drift away from the payments that were recorded.
exports.getIncomeSummary = async (req, res, next) => {
  try {
    // Always filter by the id inside the token, never by an id sent in the request, so a
    // freelancer can only ever see their own income.
    const transactions = await Transaction.find({ freelancer: req.user.id, status: 'completed' })
      .populate('gig', 'title')
      .sort({ createdAt: 1 })
      .lean();

    const gigs = new Map();
    const months = new Map();
    let totalEarned = 0;

    for (const transaction of transactions) {
      const amount = Number(transaction.amount) || 0;
      totalEarned += amount;

      // Group by gig. A gig that was soft-deleted still has its title.
      const gigId = String(transaction.gig?._id ?? transaction.gig ?? 'unknown');
      const gigRow = gigs.get(gigId) ?? {
        gigId,
        title: transaction.gig?.title ?? 'Removed gig',
        total: 0,
        count: 0,
      };
      gigRow.total += amount;
      gigRow.count += 1;
      gigs.set(gigId, gigRow);

      // Group by month as YYYY-MM in South African time, so a payment made just after midnight
      // on the 1st counts in the right month (Part 2 used UTC and got this wrong).
      const created = new Date(transaction.createdAt);
      const month = Number.isNaN(created.getTime()) ? 'unknown' : saMonthKey(created);
      const monthRow = months.get(month) ?? { month, total: 0, count: 0 };
      monthRow.total += amount;
      monthRow.count += 1;
      months.set(month, monthRow);
    }

    return res.json({
      success: true,
      data: {
        currency: 'ZAR',
        totalEarned,
        paidBookings: transactions.length,
        byGig: [...gigs.values()].sort((a, b) => b.total - a.total),
        byMonth: [...months.values()],
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/v1/income/tax?otherIncome=300000&ageBand=under65 (freelancers only)
// The maths is in utils/taxCalculator.js, this only fetches the payments. The query has already
// been checked by validation/taxValidation.js.
exports.getTaxEstimate = async (req, res, next) => {
  try {
    const now = new Date();
    const { start, end } = taxYearRange(taxYearOf(now));

    // One query for both windows: this tax year (tax) and the last 12 months (VAT)
    const twelveMonthsAgo = new Date(now);
    twelveMonthsAgo.setUTCFullYear(twelveMonthsAgo.getUTCFullYear() - 1);
    const from = twelveMonthsAgo < start ? twelveMonthsAgo : start;

    // Completed only, refunded payments aren't income
    const payments = await Transaction.find({
      freelancer: req.user.id,
      status: 'completed',
      createdAt: { $gte: from, $lt: end },
    })
      .select('amount createdAt')
      .lean();

    const report = buildTaxReport({
      payments,
      now,
      otherIncome: req.query.otherIncome ?? 0,
      ageBand: req.query.ageBand ?? 'under65',
    });

    return res.json({ success: true, data: report });
  } catch (error) {
    return next(error);
  }
};
