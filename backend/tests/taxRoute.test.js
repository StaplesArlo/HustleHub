const request = require('supertest');

// The whole route is tested through the real app: token check, role check, query validation and
// the controller. Only the two models are swapped for stand-ins, so no database is needed.
jest.mock('../models/userModel', () => ({ findById: jest.fn() }));
jest.mock('../models/transactionModel', () => ({ find: jest.fn() }));

const freelancer = {
  _id: 'f1',
  username: 'thandi_designs',
  email: 'thandi@example.com',
  role: 'freelancer',
  isActive: true,
  tokenVersion: 0,
};
const client = { ...freelancer, _id: 'c1', username: 'sipho_client', email: 'sipho@example.com', role: 'client' };

describe('GET /api/v1/income/tax', () => {
  let app;
  let User;
  let Transaction;
  let freelancerToken;
  let clientToken;

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-secret-that-is-longer-than-thirty-two-characters';
    jest.resetModules();
    app = require('../app');
    User = require('../models/userModel');
    Transaction = require('../models/transactionModel');
    const { generateToken } = require('../utils/token');
    freelancerToken = generateToken(freelancer);
    clientToken = generateToken(client);
  });

  beforeEach(() => {
    User.findById.mockImplementation(async (id) => ({ f1: freelancer, c1: client })[id] ?? null);
    Transaction.find.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([{ amount: 25000, createdAt: new Date().toISOString() }]),
    });
  });

  afterEach(() => jest.clearAllMocks());

  const getTax = (query = '', token = freelancerToken) => {
    const call = request(app).get(`/api/v1/income/tax${query}`);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  test('refuses a request without a token (401)', async () => {
    const res = await getTax('', null).expect(401);
    expect(res.body).toMatchObject({ success: false, error: { code: 'AUTHENTICATION_REQUIRED' } });
    expect(Transaction.find).not.toHaveBeenCalled();
  });

  test('refuses a client (403) before looking at the query', async () => {
    const res = await getTax('?ageBand=not-a-band', clientToken).expect(403);
    expect(res.body).toMatchObject({ success: false, error: { code: 'FORBIDDEN' } });
    expect(Transaction.find).not.toHaveBeenCalled();
  });

  test.each([
    ['?ageBand=teenager', 'ageBand'],
    ['?otherIncome=-1', 'otherIncome'],
    ['?otherIncome=abc', 'otherIncome'],
    ['?otherIncome=1000.50', 'otherIncome'],
    ['?otherIncome=100000001', 'otherIncome'],
    ['?otherIncome[$gt]=0', 'otherIncome'],
  ])('rejects %s with 422 and names the field', async (query, field) => {
    const res = await getTax(query).expect(422);
    expect(res.body).toMatchObject({ success: false, error: { code: 'VALIDATION_FAILED' } });
    expect(res.body.errors.map((error) => error.field)).toContain(field);
    expect(Transaction.find).not.toHaveBeenCalled();
  });

  test('gives a freelancer their estimate, with defaults for an empty query (200)', async () => {
    const res = await getTax().expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.inputs).toEqual({ otherIncome: 0, ageBand: 'under65' });
    expect(res.body.data.earnedSoFar).toBe(25000);
    expect(res.body.data.byMonth).toHaveLength(12);
    expect(res.body.data.brackets).toHaveLength(7);
    expect(Transaction.find).toHaveBeenCalledWith(
      expect.objectContaining({ freelancer: 'f1', status: 'completed' }),
    );
  });

  test('turns the query into numbers before the maths runs (200)', async () => {
    const res = await getTax('?otherIncome=300000&ageBand=65to74').expect(200);
    expect(res.body.data.inputs).toEqual({ otherIncome: 300000, ageBand: '65to74' });
    expect(res.body.data.estimate.taxWithoutHustle).toBeGreaterThan(0);
  });

  test('accepts the highest allowed other income, R100 million (200)', async () => {
    const res = await getTax('?otherIncome=100000000').expect(200);
    expect(res.body.data.inputs.otherIncome).toBe(100000000);
    expect(res.body.data.estimate.marginalRate).toBe(0.45);
  });
});
