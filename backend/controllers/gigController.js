const Gig = require('../models/gigModel');
const { logEvent } = require('../utils/logger');

const EDITABLE_FIELDS = ['title', 'description', 'category', 'price', 'deliveryTime'];

function requestError(statusCode, code, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function ownsGig(gig, userId) {
  const ownerId = gig.freelancer?._id ?? gig.freelancer;
  return String(ownerId) === String(userId);
}

function pickGigFields(body) {
  return EDITABLE_FIELDS.reduce((fields, key) => {
    if (Object.hasOwn(body, key)) fields[key] = body[key];
    return fields;
  }, {});
}

// GET /api/v1/gigs
exports.listGigs = async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 12;
    const filter = { isActive: true };

    if (req.query.category) filter.category = req.query.category;

    if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
      filter.price = {};
      if (req.query.minPrice !== undefined) filter.price.$gte = req.query.minPrice;
      if (req.query.maxPrice !== undefined) filter.price.$lte = req.query.maxPrice;
    }

    if (req.query.q) {
      const search = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ title: search }, { description: search }, { category: search }];
    }

    const [gigs, total] = await Promise.all([
      Gig.find(filter)
        .populate('freelancer', 'username')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Gig.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        gigs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/v1/gigs/mine (freelancers only)
exports.listMyGigs = async (req, res, next) => {
  try {
    const gigs = await Gig.find({ freelancer: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: { gigs } });
  } catch (error) {
    return next(error);
  }
};

// GET /api/v1/gigs/:id
exports.getGig = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id)
      .populate('freelancer', 'username')
      .lean();

    if (!gig) throw requestError(404, 'GIG_NOT_FOUND', 'Gig not found.');

    const mayViewInactive = req.user.role === 'admin' || ownsGig(gig, req.user.id);
    if (!gig.isActive && !mayViewInactive) {
      throw requestError(404, 'GIG_NOT_FOUND', 'Gig not found.');
    }

    return res.json({ success: true, data: { gig } });
  } catch (error) {
    return next(error);
  }
};

// POST /api/v1/gigs (freelancers only)
exports.createGig = async (req, res, next) => {
  try {
    const gig = await Gig.create({
      ...pickGigFields(req.body),
      freelancer: req.user.id,
    });

    logEvent(req, 'gig.created', {
      gigId: gig._id.toString(),
      category: gig.category,
      price: gig.price,
    });

    return res.status(201).json({
      success: true,
      message: 'Gig created successfully.',
      data: { gig },
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/v1/gigs/:id (owner only)
exports.updateGig = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id);
    if (!gig) throw requestError(404, 'GIG_NOT_FOUND', 'Gig not found.');
    if (!ownsGig(gig, req.user.id)) {
      throw requestError(403, 'NOT_GIG_OWNER', 'You can only update your own gigs.');
    }
    if (!gig.isActive) {
      throw requestError(409, 'GIG_INACTIVE', 'A deleted gig cannot be edited.');
    }

    Object.assign(gig, pickGigFields(req.body));
    await gig.save();

    logEvent(req, 'gig.updated', {
      gigId: gig._id.toString(),
      changedFields: Object.keys(pickGigFields(req.body)),
    });

    return res.json({
      success: true,
      message: 'Gig updated successfully.',
      data: { gig },
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/v1/gigs/:id (owner only). This is a soft delete so bookings keep their reference.
exports.deleteGig = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id);
    if (!gig) throw requestError(404, 'GIG_NOT_FOUND', 'Gig not found.');
    if (!ownsGig(gig, req.user.id)) {
      throw requestError(403, 'NOT_GIG_OWNER', 'You can only delete your own gigs.');
    }

    if (gig.isActive) {
      gig.isActive = false;
      gig.deletedAt = new Date();
      await gig.save();

      logEvent(req, 'gig.deleted', { gigId: gig._id.toString() });
    }

    return res.json({
      success: true,
      message: 'Gig deleted successfully.',
      data: { gig },
    });
  } catch (error) {
    return next(error);
  }
};
