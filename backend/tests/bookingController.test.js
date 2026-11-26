jest.mock('../models/bookingModel', () => ({
  create: jest.fn(),
  findById: jest.fn(),
}));
jest.mock('../models/transactionModel', () => ({
  create: jest.fn(),
  deleteOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  generateReference: jest.fn(() => 'TXN-TEST-123'),
}));
jest.mock('../models/gigModel', () => ({ findById: jest.fn() }));

const Booking = require('../models/bookingModel');
const Transaction = require('../models/transactionModel');
const Gig = require('../models/gigModel');
const {
  createBooking,
  acceptBooking,
  rejectBooking,
} = require('../controllers/bookingController');

function response() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn((body) => {
    res.body = body;
    return res;
  });
  return res;
}

function pendingBooking(overrides = {}) {
  return {
    _id: 'booking1',
    client: 'client1',
    freelancer: 'freelancer1',
    gig: 'gig1',
    gigTitle: 'Secure web application',
    price: 1500,
    status: 'pending',
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('booking approval workflow', () => {
  afterEach(() => jest.clearAllMocks());

  test('a client creates a pending request and no transaction is created', async () => {
    Gig.findById.mockResolvedValue({
      _id: 'gig1',
      title: 'Secure web application',
      price: 1500,
      freelancer: { toString: () => 'freelancer1' },
      isActive: true,
    });
    const booking = pendingBooking({
      populate: jest.fn().mockResolvedValue(undefined),
    });
    Booking.create.mockResolvedValue(booking);
    const res = response();

    await createBooking(
      { body: { gigId: 'gig1' }, user: { id: 'client1', role: 'client' } },
      res,
      jest.fn(),
    );

    expect(Booking.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending' }));
    expect(Transaction.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.body.data).toEqual({ booking });
  });

  test('the owning freelancer accepts a pending booking and creates its transaction', async () => {
    const booking = pendingBooking();
    Booking.findById.mockResolvedValue(booking);
    Transaction.create.mockResolvedValue({ _id: 'transaction1', reference: 'TXN-TEST-123' });
    const res = response();

    await acceptBooking(
      { params: { id: 'booking1' }, user: { id: 'freelancer1', role: 'freelancer' } },
      res,
      jest.fn(),
    );

    expect(Transaction.create).toHaveBeenCalledWith(expect.objectContaining({
      booking: 'booking1',
      client: 'client1',
      freelancer: 'freelancer1',
      amount: 1500,
    }));
    expect(booking.status).toBe('confirmed');
    expect(booking.save).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('a client cannot accept their own booking', async () => {
    const res = response();

    await acceptBooking(
      { params: { id: 'booking1' }, user: { id: 'client1', role: 'client' } },
      res,
      jest.fn(),
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Booking.findById).not.toHaveBeenCalled();
    expect(Transaction.create).not.toHaveBeenCalled();
  });

  test('a different freelancer cannot accept the booking', async () => {
    Booking.findById.mockResolvedValue(pendingBooking());
    const res = response();

    await acceptBooking(
      { params: { id: 'booking1' }, user: { id: 'freelancer2', role: 'freelancer' } },
      res,
      jest.fn(),
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Transaction.create).not.toHaveBeenCalled();
  });

  test('the owning freelancer rejects a pending booking without a transaction', async () => {
    const booking = pendingBooking();
    Booking.findById.mockResolvedValue(booking);
    const res = response();

    await rejectBooking(
      { params: { id: 'booking1' }, user: { id: 'freelancer1', role: 'freelancer' } },
      res,
      jest.fn(),
    );

    expect(booking.status).toBe('rejected');
    expect(booking.save).toHaveBeenCalledTimes(1);
    expect(Transaction.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('a booking that was already decided cannot be accepted again', async () => {
    Booking.findById.mockResolvedValue(pendingBooking({ status: 'confirmed' }));
    const res = response();

    await acceptBooking(
      { params: { id: 'booking1' }, user: { id: 'freelancer1', role: 'freelancer' } },
      res,
      jest.fn(),
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(Transaction.create).not.toHaveBeenCalled();
  });
});
