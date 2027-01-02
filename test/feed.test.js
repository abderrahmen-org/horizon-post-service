import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { preparePosts } from '../src/posts.js';
import { fakeDb } from './fake-db.js';
import { fakeRedis } from './fake-redis.js';
import { fakeUserService } from './fake-user-service.js';
import { bearer, lina, omar } from './people.js';

const minute = (n) => new Date(Date.UTC(2027, 0, 1, 12, n));

// Omar reads. He is connected with Lina, unless the test says something else.
async function omarReads(t, posts, answer = (req, res) => res.end(JSON.stringify([lina.sub]))) {
  const db = fakeDb();
  for (const [authorId, text, createdAt] of posts) db.posts.push({ _id: new ObjectId(), authorId, text, createdAt });
  const app = createApp({ db, redis: fakeRedis(), jwtSecret: 'test', userServiceUrl: await fakeUserService(t, answer) });
  return (path) => request(app).get(path).set('Authorization', bearer(omar));
}
const texts = (res) => res.body.map((post) => post.text);

test('my feed has my posts and those of my connections, newest first', async (t) => {
  const read = await omarReads(t, [
    [lina.sub, 'first', minute(1)],
    [omar.sub, 'third', minute(3)],
    ['id-of-a-stranger', 'not for Omar', minute(4)],
    [lina.sub, 'second', minute(2)],
  ]);
  assert.deepEqual(texts(await read('/api/posts/feed').expect(200)), ['third', 'second', 'first']);
});

test('without connections, my feed has only my own posts', async (t) => {
  const posts = [[lina.sub, 'by Lina', minute(1)], [omar.sub, 'by me', minute(2)]];
  const read = await omarReads(t, posts, (req, res) => res.end('[]'));
  assert.deepEqual(texts(await read('/api/posts/feed').expect(200)), ['by me']);
});

test('asks user-service for my own connections, with my own token', async (t) => {
  const requests = [];
  const read = await omarReads(t, [], (req, res) => {
    requests.push([req.url, req.headers.authorization]);
    res.end('[]');
  });
  const { request: sent } = await read('/api/posts/feed').expect(200);
  assert.deepEqual(requests, [[`/api/users/${omar.sub}/connections`, sent.header.Authorization]]);
});

test('when user-service has a problem, my feed is an error and not empty', async (t) => {
  t.mock.method(console, 'error', () => {});
  const read = await omarReads(t, [[omar.sub, 'by me', minute(1)]], (req, res) => res.writeHead(500).end());
  const res = await read('/api/posts/feed').expect(500);
  assert.deepEqual(res.body, { error: 'Something went wrong' });
});

test("one person's posts are only theirs, newest first, also without a connection", async (t) => {
  const read = await omarReads(t, [
    ['id-of-a-stranger', 'old', minute(1)],
    ['id-of-a-stranger', 'new', minute(2)],
    [lina.sub, 'by Lina', minute(3)],
  ]);
  assert.deepEqual(texts(await read('/api/posts/user/id-of-a-stranger').expect(200)), ['new', 'old']);
  assert.deepEqual(texts(await read('/api/posts/user/nobody').expect(200)), []);
});

test('both give the 50 newest posts at most', async (t) => {
  const read = await omarReads(t, Array.from({ length: 55 }, (_, i) => [lina.sub, `post ${i}`, minute(i)]));
  const newest = Array.from({ length: 50 }, (_, i) => `post ${54 - i}`);
  assert.deepEqual(texts(await read('/api/posts/feed').expect(200)), newest);
  assert.deepEqual(texts(await read(`/api/posts/user/${lina.sub}`).expect(200)), newest);
});

test('the posts look as API.md describes, with a text id', async (t) => {
  const read = await omarReads(t, [[lina.sub, 'hello', minute(1)]]);
  const [post] = (await read('/api/posts/feed').expect(200)).body;
  assert.match(post.id, /^[0-9a-f]{24}$/);
  assert.equal(post._id, undefined);
  assert.equal(post.createdAt, '2027-01-01T12:01:00.000Z');
});

test('asks MongoDB for an index on the author and the date', async () => {
  const calls = [];
  await preparePosts({ collection: (name) => ({ createIndex: (...args) => calls.push([name, ...args]) }) });
  assert.deepEqual(calls, [['posts', { authorId: 1, createdAt: -1, _id: -1 }]]);
});