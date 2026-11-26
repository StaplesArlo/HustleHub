jest.mock('../models/gigModel', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));

const Gig = require('../models/gigModel');
const {
  listGigs,
  createGig,
  updateGig,
  deleteGig,
} = require('../controllers/gigController');

function response() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn((body) => {
    res.body = body;
    return res;
  });
  return res;
}

function listQuery(rows) {
  const query = {};
  query.populate = jest.fn(() => query);
  query.sort = jest.fn(() => query);
  query.skip = jest.fn(() => query);
  query.limit = jest.fn(() => query);
  query.lean = jest.fn(() => Promise.resolve(rows));
  return query;
}

describe('gig controller security and behaviour', () => {
  afterEach(() => jest.clearAllMocks());

  test('browse returns only active gigs and escapes search characters', async () => {
    Gig.find.mockReturnValue(listQuery([]));
    Gig.countDocuments.mockResolvedValue(0);
    const res = response();

    await listGigs(
      { query: { q: 'logo.*', page: 1, limit: 12 } },
      res,
      jest.fn(),
    );

    const filter = Gig.find.mock.calls[0][0];
    expect(filter.isActive).toBe(true);
    expect(filter.$or[0].title).toBeInstanceOf(RegExp);
    expect(filter.$or[0].title.test('logo.* package')).toBe(true);
    expect(filter.$or[0].title.test('logoZZ package')).toBe(false);
    expect(res.body.data.gigs).toEqual([]);
  });

  test('create takes the owner from the authenticated token', async () => {
    const created = { _id: 'gig1', title: 'Secure logo design' };
    Gig.create.mockResolvedValue(created);
    const res = response();

    await createGig(
      {
        user: { id: '507f1f77bcf86cd799439011', role: 'freelancer' },
        body: {
          title: 'Secure logo design',
          description: 'A complete logo and brand package.',
          category: 'design',
          price: 1200,
          deliveryTime: 5,
          freelancer: 'attacker-controlled-owner',
          isActive: false,
        },
      },
      res,
      jest.fn(),
    );

    expect(Gig.create).toHaveBeenCalledWith(expect.objectContaining({
      freelancer: '507f1f77bcf86cd799439011',
    }));
    expect(Gig.create.mock.calls[0][0]).not.toHaveProperty('isActive');
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('a freelancer cannot update another freelancer gig', async () => {
    Gig.findById.mockResolvedValue({
      _id: 'gig1',
      freelancer: '507f1f77bcf86cd799439012',
      isActive: true,
    });
    const next = jest.fn();

    await updateGig(
      {
        params: { id: 'gig1' },
        user: { id: '507f1f77bcf86cd799439011' },
        body: { title: 'Stolen title' },
      },
      response(),
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 403,
      code: 'NOT_GIG_OWNER',
    }));
  });

  test('delete is a soft delete that preserves the gig document', async () => {
    const gig = {
      _id: 'gig1',
      freelancer: '507f1f77bcf86cd799439011',
      isActive: true,
      save: jest.fn().mockResolvedValue(undefined),
    };
    Gig.findById.mockResolvedValue(gig);
    const res = response();

    await deleteGig(
      {
        params: { id: 'gig1' },
        user: { id: '507f1f77bcf86cd799439011' },
      },
      res,
      jest.fn(),
    );

    expect(gig.isActive).toBe(false);
    expect(gig.deletedAt).toBeInstanceOf(Date);
    expect(gig.save).toHaveBeenCalledTimes(1);
    expect(res.body.success).toBe(true);
  });
});
