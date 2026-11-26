const mongoose = require('mongoose');
const { sanitizeText } = require('../utils/sanitizeText');

const GIG_CATEGORIES = [
  'design',
  'writing',
  'development',
  'marketing',
  'video',
  'music',
  'business',
  'lifestyle',
  'other',
];

const gigSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      minlength: 3,
      maxlength: 100,
      set: sanitizeText,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      minlength: 20,
      maxlength: 2000,
      set: sanitizeText,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: GIG_CATEGORIES,
      lowercase: true,
      trim: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 1,
      max: 1000000,
    },
    deliveryTime: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// These indexes support the browse/search page and the freelancer's own-gigs page.
gigSchema.index({ isActive: 1, category: 1, createdAt: -1 });
gigSchema.index({ freelancer: 1, createdAt: -1 });
gigSchema.index({ title: 'text', description: 'text' });

const Gig = mongoose.models.Gig || mongoose.model('Gig', gigSchema);

module.exports = Gig;
module.exports.GIG_CATEGORIES = GIG_CATEGORIES;
