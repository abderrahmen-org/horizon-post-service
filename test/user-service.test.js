import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getConnections } from '../src/user-service.js';
import { fakeUserService } from './fake-user-service.js';

test('asks for my connections, with my own token', async (t) => {
  const requests = [];
  const url = await fakeUserService(t, (req, res) => {
    requests.push([req.method, req.url, req.headers.authorization]);
    res.end(JSON.stringify(['id-of-lina', 'id-of-sonia']));
  });
  assert.deepEqual(await getConnections(url, 'id-of-omar', 'Bearer my-token'), ['id-of-lina', 'id-of-sonia']);
  assert.deepEqual(requests, [['GET', '/api/users/id-of-omar/connections', 'Bearer my-token']]);
});

test('someone without connections gives an empty list', async (t) => {
  const url = await fakeUserService(t, (req, res) => res.end('[]'));
  assert.deepEqual(await getConnections(url, 'id-of-omar', 'Bearer my-token'), []);
});

test('an error in user-service is an error here, not an empty list', async (t) => {
  for (const status of [401, 404, 500]) {
    const url = await fakeUserService(t, (req, res) => res.writeHead(status).end('{"error":"…"}'));
    await assert.rejects(getConnections(url, 'id-of-omar', 'Bearer my-token'), {
      message: `user-service did not give the connections: it answered ${status}`,
    });
  }
});

test('an answer that is not JSON is an error', async (t) => {
  const url = await fakeUserService(t, (req, res) => res.end('<html>'));
  await assert.rejects(getConnections(url, 'id-of-omar', 'Bearer my-token'), /user-service did not give the connections/);
});

test('a user-service that is down is an error', async () => {
  await assert.rejects(getConnections('http://127.0.0.1:1', 'id-of-omar', 'Bearer my-token'), /user-service did not give the connections/);
});

test('gives up after 2 seconds', async (t) => {
  const url = await fakeUserService(t, () => {}); // never answers
  const start = Date.now();
  await assert.rejects(getConnections(url, 'id-of-omar', 'Bearer my-token'), /timeout/);
  const seconds = (Date.now() - start) / 1000;
  assert.ok(seconds > 1.9 && seconds < 3, `it took ${seconds} seconds`);
});