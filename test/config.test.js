import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config.js';

test('without JWT_SECRET, it stops with a clear message', () => {
  assert.throws(() => readConfig({}), /JWT_SECRET is missing/);
});

test('an empty JWT_SECRET counts as missing', () => {
  assert.throws(() => readConfig({ JWT_SECRET: '' }), /JWT_SECRET is missing/);
});

test('the other settings have defaults', () => {
  assert.deepEqual(readConfig({ JWT_SECRET: 'test' }), {
    port: 3002,
    mongoUrl: 'mongodb://localhost:27017',
    redisUrl: 'redis://localhost:6379',
    userServiceUrl: 'http://localhost:3001',
    jwtSecret: 'test',
  });
});

test('settings from the environment replace the defaults', () => {
  const env = {
    PORT: '4000',
    MONGO_URL: 'mongodb://mongo:27017',
    REDIS_URL: 'redis://redis:6379',
    USER_SERVICE_URL: 'http://user-service:3001',
    JWT_SECRET: 'test',
  };
  assert.deepEqual(readConfig(env), {
    port: '4000',
    mongoUrl: 'mongodb://mongo:27017',
    redisUrl: 'redis://redis:6379',
    userServiceUrl: 'http://user-service:3001',
    jwtSecret: 'test',
  });
});
