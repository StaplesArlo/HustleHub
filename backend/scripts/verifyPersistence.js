require('dotenv').config();

const mongoose = require('mongoose');
const Booking = require('../models/bookingModel');
const Gig = require('../models/gigModel');
const Transaction = require('../models/transactionModel');
const User = require('../models/userModel');

async function verifyPersistence() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in backend/.env.');
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });

  const [users, gigs, bookings, transactions, recentBookings] = await Promise.all([
    User.countDocuments(),
    Gig.countDocuments(),
    Booking.countDocuments(),
    Transaction.countDocuments(),
    Booking.find()
      .select('gigTitle price status client freelancer createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  console.log(`MongoDB host: ${mongoose.connection.host}`);
  console.log(`MongoDB database: ${mongoose.connection.name}`);
  console.table({ users, gigs, bookings, transactions });
  console.log('Five most recent saved bookings (no passwords or tokens):');
  console.table(recentBookings.map((booking) => ({
    id: booking._id.toString(),
    gigTitle: booking.gigTitle,
    price: booking.price,
    status: booking.status,
    client: booking.client.toString(),
    freelancer: booking.freelancer.toString(),
    createdAt: booking.createdAt.toISOString(),
  })));
}

verifyPersistence()
  .catch((error) => {
    console.error(`Persistence verification failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
