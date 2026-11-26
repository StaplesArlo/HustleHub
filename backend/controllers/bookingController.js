const Booking = require('../models/bookingModel');
const Transaction = require('../models/transactionModel');
const Gig = require('../models/gigModel');
const { logEvent } = require('../utils/logger');

/**
 * @desc    Create a new booking (client books a gig)
 * @route   POST /api/v1/bookings
 * @access  Private (Client only)
 */
exports.createBooking = async (req, res, next) => {
  try {
    const { gigId, notes, scheduledDate } = req.body;

    // 1. Find the gig
    const gig = await Gig.findById(gigId);
    if (!gig) {
      return res.status(404).json({
        success: false,
        message: 'Gig not found',
      });
    }

    // 2. Gig must be active
    if (!gig.isActive) {
      return res.status(400).json({
        success: false,
        message: 'This gig is no longer available',
      });
    }

    // 3. Prevent freelancer from booking their own gig
    if (gig.freelancer.toString() === req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You cannot book your own gig',
      });
    }

    // 4. Price MUST come from the database, not from the request
    const price = gig.price;

    // 5. Create a pending request. A client cannot confirm a booking or create a payment.
    const booking = await Booking.create({
      client: req.user.id,
      freelancer: gig.freelancer,
      gig: gig._id,
      gigTitle: gig.title,
      price,
      notes: notes || '',
      scheduledDate: scheduledDate || new Date(),
      status: 'pending',
    });

    // 6. Populate and return. The transaction is deliberately absent until acceptance.
    await booking.populate('gig', 'title category');
    await booking.populate('freelancer', 'username email');

    logEvent(req, 'booking.created', {
      bookingId: booking._id.toString(),
      gigId: gig._id.toString(),
      freelancerId: gig.freelancer.toString(),
      status: booking.status,
      amount: price,
    });

    res.status(201).json({
      success: true,
      message: 'Booking request submitted. The freelancer must accept or reject it.',
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
};

function sendDecisionError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

async function findPendingBookingForFreelancer(req, res) {
  if (req.user.role !== 'freelancer') {
    sendDecisionError(res, 403, 'Only the freelancer assigned to this gig can decide the booking.');
    return null;
  }

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    sendDecisionError(res, 404, 'Booking not found');
    return null;
  }

  if (booking.freelancer.toString() !== req.user.id) {
    sendDecisionError(res, 403, 'You can only decide bookings for your own gigs.');
    return null;
  }

  if (booking.status !== 'pending') {
    sendDecisionError(res, 409, `This booking has already been ${booking.status}.`);
    return null;
  }

  return booking;
}

/**
 * @desc    Accept a pending booking and create its simulated payment record
 * @route   PATCH /api/v1/bookings/:id/accept
 * @access  Private (Freelancer who owns the booked gig only)
 */
exports.acceptBooking = async (req, res, next) => {
  let transaction;
  try {
    const booking = await findPendingBookingForFreelancer(req, res);
    if (!booking) return;

    transaction = await Transaction.create({
      booking: booking._id,
      client: booking.client,
      freelancer: booking.freelancer,
      gig: booking.gig,
      amount: booking.price,
      status: 'completed',
      paymentMethod: 'simulated',
      reference: Transaction.generateReference(),
      processedAt: new Date(),
    });

    booking.status = 'confirmed';
    try {
      await booking.save();
    } catch (error) {
      // Keep the booking and payment consistent if saving the new state fails.
      await Transaction.deleteOne({ _id: transaction._id });
      throw error;
    }

    logEvent(req, 'transaction.created', {
      transactionId: transaction._id.toString(),
      bookingId: booking._id.toString(),
      reference: transaction.reference,
      amount: transaction.amount,
      status: transaction.status,
    });

    res.status(200).json({
      success: true,
      message: 'Booking accepted and payment recorded.',
      data: { booking, transaction },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reject a pending booking without creating a transaction
 * @route   PATCH /api/v1/bookings/:id/reject
 * @access  Private (Freelancer who owns the booked gig only)
 */
exports.rejectBooking = async (req, res, next) => {
  try {
    const booking = await findPendingBookingForFreelancer(req, res);
    if (!booking) return;

    booking.status = 'rejected';
    await booking.save();

    logEvent(req, 'booking.rejected', {
      bookingId: booking._id.toString(),
      gigId: booking.gig.toString(),
    });

    res.status(200).json({
      success: true,
      message: 'Booking rejected.',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all bookings for the logged-in user
 * @route   GET /api/v1/bookings
 * @access  Private (Client sees own, Freelancer sees received, Admin sees all)
 */
exports.getBookings = async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === 'client') {
      filter.client = req.user.id;
    } else if (req.user.role === 'freelancer') {
      filter.freelancer = req.user.id;
    }
    // Admin: no filter (sees all)

    const bookings = await Booking.find(filter)
      .populate('gig', 'title category')
      .populate('client', 'username email')
      .populate('freelancer', 'username email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single booking
 * @route   GET /api/v1/bookings/:id
 * @access  Private (Owner only)
 */
exports.getBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('gig', 'title category description')
      .populate('client', 'username email')
      .populate('freelancer', 'username email');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // RBAC: only client, freelancer, or admin can view
    const isOwner = booking.belongsTo(req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this booking',
      });
    }

    res.status(200).json({
      success: true,
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Cancel a booking
 * @route   PATCH /api/v1/bookings/:id/cancel
 * @access  Private (Client owner only)
 */
exports.cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Only the client who made the booking can cancel
    if (booking.client.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only cancel your own bookings',
      });
    }

    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(409).json({
        success: false,
        message: `A ${booking.status} booking cannot be cancelled.`,
      });
    }

    const wasConfirmed = booking.status === 'confirmed';
    booking.status = 'cancelled';
    await booking.save();

    logEvent(req, 'booking.cancelled', {
      bookingId: booking._id.toString(),
      previousStatus: wasConfirmed ? 'confirmed' : 'pending',
    });

    // Pending bookings have no transaction. Confirmed bookings do, so cancel/refund together.
    if (wasConfirmed) {
      const transaction = await Transaction.findOneAndUpdate(
        { booking: booking._id },
        { status: 'refunded' }
      );
      if (transaction) {
        logEvent(req, 'transaction.refunded', {
          transactionId: transaction._id.toString(),
          bookingId: booking._id.toString(),
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};
