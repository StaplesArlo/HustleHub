jest.mock('../utils/logger', () => ({ logEvent: jest.fn() }));

const { logEvent } = require('../utils/logger');
const { errorHandler } = require('../middleware/errorHandler');

// A small stand-in for Express's response object that records what the handler sends.
function fakeResponse() {
  const res = { headersSent: false, statusCode: 200, body: undefined };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
}

const req = { method: 'GET', originalUrl: '/api/v1/test' };

function handle(err) {
  const res = fakeResponse();
  const next = jest.fn();
  errorHandler(err, req, res, next);
  return { res, next };
}

describe('central error handler', () => {
  test('malformed JSON gives 400 INVALID_JSON', () => {
    const err = Object.assign(new SyntaxError('Unexpected end of JSON input'), {
      type: 'entity.parse.failed',
      status: 400,
    });

    const { res } = handle(err);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Request body is not valid JSON.',
      error: { code: 'INVALID_JSON' },
    });
  });

  test('a malformed MongoDB id gives 400 INVALID_ID instead of 500', () => {
    const err = Object.assign(new Error('Cast to ObjectId failed for value "abc" at path "_id"'), {
      name: 'CastError',
      path: '_id',
      value: 'abc',
    });

    const { res } = handle(err);

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
    expect(JSON.stringify(res.body)).not.toContain('abc');
  });

  test('a Mongoose validation error gives 422 with field messages but not the values sent', () => {
    const err = Object.assign(new Error('Gig validation failed'), {
      name: 'ValidationError',
      errors: {
        price: {
          kind: 'min',
          path: 'price',
          value: 5,
          message: 'Path `price` (5) is less than minimum allowed value (50).',
        },
        title: { kind: 'required', path: 'title', message: 'Path `title` is required.' },
      },
    });

    const { res } = handle(err);

    expect(res.statusCode).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.errors).toEqual([
      { field: 'price', message: 'price is outside the allowed range.' },
      { field: 'title', message: 'title is required.' },
    ]);
    expect(JSON.stringify(res.body)).not.toContain('(5)');
  });

  test('a duplicate key gives 409 with a code for the field and no submitted value', () => {
    const err = Object.assign(new Error('E11000 duplicate key error'), {
      code: 11000,
      keyPattern: { email: 1 },
      keyValue: { email: 'taken@example.com' },
    });

    const { res } = handle(err);

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(JSON.stringify(res.body)).not.toContain('taken@example.com');
  });

  test('our own 4xx errors keep their status and message', () => {
    const err = Object.assign(new Error('Origin not allowed.'), { statusCode: 403 });

    const { res } = handle(err);

    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({
      success: false,
      message: 'Origin not allowed.',
      error: { code: 'FORBIDDEN' },
    });
  });

  test('unexpected errors give a general 500 and the details stay in the server log', () => {
    const err = new Error('connect ECONNREFUSED 127.0.0.1:27017 in C:\\secret\\db.js');

    const { res } = handle(err);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      success: false,
      message: 'An unexpected error occurred.',
      error: { code: 'INTERNAL_ERROR' },
    });
    expect(logEvent).toHaveBeenCalledWith(req, 'error.unhandled', expect.objectContaining({
      error: expect.objectContaining({ message: err.message, stack: err.stack }),
    }));
  });

  test('hands the error back to Express if the response has already started', () => {
    const res = fakeResponse();
    res.headersSent = true;
    const next = jest.fn();
    const err = new Error('late failure');

    errorHandler(err, req, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});
