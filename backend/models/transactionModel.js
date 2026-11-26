const mongoose = require('mongoose');

// One transaction is created for every booking (simulated payment). It links the booking, the
// client, the freelancer and the gig, so payments and income can be reported per user and per gig.
const transactionSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'A transaction must reference a booking.'],
      unique: true, // one transaction per booking
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A transaction must have a client.'],
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A transaction must have a freelancer.'],
    },
    gig: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      required: [true, 'A transaction must have a gig.'],
    },
    // Whole Rands, copied from the gig's price in the database (never from the request)
    amount: {
      type: Number,
      required: [true, 'A transaction must have an amount.'],
      min: [0, 'Amount cannot be negative.'],
    },
    currency: {
      type: String,
      default: 'ZAR',
      uppercase: true,
      maxlength: 3,
    },
    // completed when the (simulated) payment goes through, refunded when the booking is cancelled
    status: {
      type: String,
      enum: ['completed', 'refunded'],
      default: 'completed',
    },
    paymentMethod: {
      type: String,
      enum: ['simulated', 'card', 'eft'],
      default: 'simulated',
    },
    // Human-readable payment reference, e.g. TXN-MGKZ3Q1A-8F2KQ1
    reference: {
      type: String,
      required: [true, 'A transaction must have a reference.'],
      unique: true,
    },
    processedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for reporting
transactionSchema.index({ freelancer: 1, createdAt: -1 });
transactionSchema.index({ client: 1, createdAt: -1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ processedAt: -1 });

/**
 * Generate a unique transaction reference
 * Format: TXN-<timestamp>-<random>
 */
transactionSchema.statics.generateReference = function generateReference() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TXN-${timestamp}-${random}`;
};

const Transaction = mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);

module.exports = Transaction;
