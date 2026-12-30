import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fakeRedis } from './fake-redis.js';

const lina = { sub: 'id-1', name: 'Lina Haddad', role: 'student', jti: 'token-1' };
const sign = (options, secret = 'test') => jwt.sign(lina, secret, { expiresIn: '1d', ...options });

const redis = fakeRedis();
const app = createApp({ db: {}, redis, jwtSecret: 'test' });
// No route answers here yet, so a request that gets past the token check ends with 404.
const ask = (authorization) => {
  const req = request(app).get('/api/posts/nothing-here');
  return authorization ? req.set('Authorization', authorization) : req;
};

test('the health check answers ok, without a token', async () => {
  const res = await request(app).get('/health').expect(200);
  assert.deepEqual(res.body, { status: 'ok' });
});

test('a valid token gets through', async () => {
  await ask(`Bearer ${sign()}`).expect(404);
});

test('a missing, wrong or expired token gives 401', async () => {
  const unsigned = jwt.sign(lina, '', { algorithm: 'none' });
  for (const authorization of [undefined, 'Bearer', 'Bearer nonsense', `Bearer ${sign({}, 'another secret')}`, `Bearer ${sign({ expiresIn: -1 })}`, `Bearer ${unsigned}`]) {
    const res = await ask(authorization).expect(401);
    assert.deepEqual(res.body, { error: 'Sign in to continue' });
  }
});

test('a token that signed out gives 401', async () => {
  await redis.set('revoked:token-1', '1'); // user-service does this when Lina signs out
  await ask(`Bearer ${sign()}`).expect(401);
  await redis.del('revoked:token-1');
  await ask(`Bearer ${sign()}`).expect(404);
});

test('a broken Redis gives 500, without the details', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(redis, 'exists', async () => { throw new Error('secret details'); });
  const res = await ask(`Bearer ${sign()}`).expect(500);
  assert.deepEqual(res.body, { error: 'Something went wrong' });
});