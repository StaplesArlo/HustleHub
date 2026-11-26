// The Transaction model is swapped for a stand-in so the income maths can be checked
// without a database.
jest.mock('../models/transactionModel', () => ({ find: jest.fn() }));

const Transaction = require('../models/transactionModel');
const { getIncomeSummary, getTaxEstimate } = require('../controllers/incomeController');

// Imitates Transaction.find(...).populate(...).sort(...).lean() returning these rows.
function queryReturning(rows) {
  const query = {
    populate: jest.fn(() => query),
    sort: jest.fn(() => query),
    select: jest.fn(() => query),
    lean: jest.fn(() => Promise.resolve(rows)),
  };
  return query;
}

function fakeResponse() {
  const res = {};
  res.json = jest.fn((payload) => {
    res.body = payload;
    return res;
  });
  return res;
}

describe('income summary', () => {
  afterEach(() => jest.clearAllMocks());

  test('adds up only the completed transactions of this freelancer, per gig and per month', async () => {
    Transaction.find.mockReturnValue(
      queryReturning([
        { amount: 6250, gig: { _id: 'g1', title: 'Logo design' }, createdAt: '2026-09-28T10:00:00.000Z' },
        { amount: 6250, gig: { _id: 'g1', title: 'Logo design' }, createdAt: '2026-10-02T09:00:00.000Z' },
        { amount: 850, gig: { _id: 'g2', title: 'CV review' }, createdAt: '2026-10-05T14:30:00.000Z' },
      ]),
    );
    const res = fakeResponse();
    const next = jest.fn();

    await getIncomeSummary({ user: { id: 'f1', role: 'freelancer' } }, res, next);

    expect(Transaction.find).toHaveBeenCalledWith({ freelancer: 'f1', status: 'completed' });
    expect(next).not.toHaveBeenCalled();
    expect(res.body).toEqual({
      success: true,
      data: {
        currency: 'ZAR',
        totalEarned: 13350,
        paidBookings: 3,
        byGig: [
          { gigId: 'g1', title: 'Logo design', total: 12500, count: 2 },
          { gigId: 'g2', title: 'CV review', total: 850, count: 1 },
        ],
        byMonth: [
          { month: '2026-09', total: 6250, count: 1 },
          { month: '2026-10', total: 7100, count: 2 },
        ],
      },
    });
  });

  test('groups months in South African time, not UTC', async () => {
    // 23:30 UTC on 30 September is 01:30 on 1 October in South Africa
    Transaction.find.mockReturnValue(
      queryReturning([
        { amount: 500, gig: { _id: 'g1', title: 'Logo design' }, createdAt: '2026-09-30T23:30:00.000Z' },
      ]),
    );
    const res = fakeResponse();

    await getIncomeSummary({ user: { id: 'f1', role: 'freelancer' } }, res, jest.fn());

    expect(res.body.data.byMonth).toEqual([{ month: '2026-10', total: 500, count: 1 }]);
  });

  test('returns zeros and empty lists when there is no income yet', async () => {
    Transaction.find.mockReturnValue(queryReturning([]));
    const res = fakeResponse();

    await getIncomeSummary({ user: { id: 'f2', role: 'freelancer' } }, res, jest.fn());

    expect(res.body.data).toEqual({
      currency: 'ZAR',
      totalEarned: 0,
      paidBookings: 0,
      byGig: [],
      byMonth: [],
    });
  });

  test('passes database errors to the central error handler', async () => {
    const failure = new Error('database unavailable');
    Transaction.find.mockReturnValue({
      populate() {
        return this;
      },
      sort() {
        return this;
      },
      lean: () => Promise.reject(failure),
    });
    const res = fakeResponse();
    const next = jest.fn();

    await getIncomeSummary({ user: { id: 'f1', role: 'freelancer' } }, res, next);

    expect(next).toHaveBeenCalledWith(failure);
    expect(res.json).not.toHaveBeenCalled();
  });
});

describe('tax estimate', () => {
  // Only the date is faked (23:00 on 31 October 2026, South African time), so the tax year and
  // the months elapsed are the same whenever the tests run.
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-10-31T21:00:00.000Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  test('asks the database only for this freelancer\'s completed payments since the window opened', async () => {
    Transaction.find.mockReturnValue(queryReturning([]));

    await getTaxEstimate({ user: { id: 'f1', role: 'freelancer' }, query: {} }, fakeResponse(), jest.fn());

    const filter = Transaction.find.mock.calls[0][0];
    expect(filter.freelancer).toBe('f1');
    expect(filter.status).toBe('completed');
    // 12 months back from 31 October 2026 is earlier than 1 March 2026, so the window opens then
    expect(filter.createdAt.$gte.toISOString()).toBe('2025-10-31T21:00:00.000Z');
    // ...and closes at midnight on 1 March 2027, South African time
    expect(filter.createdAt.$lt.toISOString()).toBe('2027-02-28T22:00:00.000Z');
  });

  test('works out the README example: R300 000 salary, R40 000 earned', async () => {
    Transaction.find.mockReturnValue(
      queryReturning([
        { amount: 15000, createdAt: '2026-03-02T10:00:00.000Z' },
        { amount: 25000, createdAt: '2026-10-15T10:00:00.000Z' },
      ]),
    );
    const res = fakeResponse();
    const next = jest.fn();

    await getTaxEstimate(
      { user: { id: 'f1', role: 'freelancer' }, query: { otherIncome: 300000, ageBand: 'under65' } },
      res,
      next,
    );

    expect(next).not.toHaveBeenCalled();
    expect(res.body.success).toBe(true);
    expect(res.body.data.taxYear.label).toBe('2026/27');
    expect(res.body.data.earnedSoFar).toBe(40000);
    expect(res.body.data.estimate).toMatchObject({
      projectedAnnual: 60000,
      taxForYear: 15600,
      setAsidePer100: 26,
      taxOnEarnedSoFar: 10400,
    });
  });

  test('uses no other income and the under-65 rebate when the query is empty', async () => {
    Transaction.find.mockReturnValue(queryReturning([{ amount: 40000, createdAt: '2026-06-01T10:00:00.000Z' }]));
    const res = fakeResponse();

    await getTaxEstimate({ user: { id: 'f1', role: 'freelancer' }, query: {} }, res, jest.fn());

    expect(res.body.data.inputs).toEqual({ otherIncome: 0, ageBand: 'under65' });
    expect(res.body.data.estimate.taxForYear).toBe(0); // R60 000 a year is below R99 000
    expect(res.body.data.estimate.belowThreshold).toBe(true);
  });

  test('passes database errors to the central error handler', async () => {
    const failure = new Error('database unavailable');
    Transaction.find.mockReturnValue({ select() { return this; }, lean: () => Promise.reject(failure) });
    const res = fakeResponse();
    const next = jest.fn();

    await getTaxEstimate({ user: { id: 'f1', role: 'freelancer' }, query: {} }, res, next);

    expect(next).toHaveBeenCalledWith(failure);
    expect(res.json).not.toHaveBeenCalled();
  });
});
