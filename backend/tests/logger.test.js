const { hashEmail, httpLogger, logEvent } = require('../utils/logger');
const express = require('express');
const request = require('supertest');

describe('structured logging safety', () => {
  test('email hashing is normalised, deterministic and does not expose the address', () => {
    process.env.LOG_HASH_SECRET = 'test-log-hash-secret';
    const first = hashEmail(' Person@Example.com ');
    const second = hashEmail('person@example.com');

    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).not.toContain('person');
  });

  test('the HTTP logger assigns and returns a request ID', async () => {
    const app = express();
    app.use(httpLogger);
    app.get('/test', (req, res) => res.json({ requestId: req.id }));

    const response = await request(app).get('/test').expect(200);

    expect(response.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/);
    expect(response.body.requestId).toBe(response.headers['x-request-id']);
  });

  test('logEvent rejects an empty event name', () => {
    expect(() => logEvent({}, '')).toThrow('A structured event name is required.');
  });
});
