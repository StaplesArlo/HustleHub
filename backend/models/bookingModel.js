const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
    {
        client: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'A booking must belong to a client.'],
        },
        freelancer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'A booking must belong to a freelancer.'],
        },
        gig: {
            type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      required: [true, 'A booking must reference a gig'],
    },
    // Snapshot of gig details at time of booking
    // (in case gig is later edited or hidden)
    gigTitle: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: [true, 'A booking must have a price'],
      min: [0, 'Price cannot be negative'],
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'rejected', 'cancelled', 'completed'],
      // A client only requests a booking. The freelancer who owns the gig must explicitly
      // accept it before it is confirmed and before a payment record is created.
      default: 'pending',
    },
    notes: {
      type: String,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    scheduledDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for common queries
bookingSchema.index({ client: 1, createdAt: -1 });
bookingSchema.index({ freelancer: 1, createdAt: -1 });
bookingSchema.index({ gig: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ freelancer: 1, status: 1, createdAt: -1 });

/**
 * Does this booking belong to a given user (as the client or the freelancer)?
 * Works whether or not client and freelancer have been populated: a populated field is a whole
 * user document, so its _id is compared instead of the document itself.
 */
const idOf = (ref) => String(ref && ref._id ? ref._id : ref);

bookingSchema.methods.belongsTo = function (userId) {
  return idOf(this.client) === String(userId) || idOf(this.freelancer) === String(userId);
};

const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);

module.exports = Booking;
