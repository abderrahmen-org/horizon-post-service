import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fakeDb } from './fake-db.js';
import { fakeRedis } from './fake-redis.js';
import { bearer, lina, omar } from './people.js';

const sonia = { sub: 'id-of-sonia', name: 'Sonia Jaziri', role: 'teacher' };

// An app with one post by Lina.
async function appWithPost() {
  const db = fakeDb();
  const app = createApp({ db, redis: fakeRedis(), jwtSecret: 'test' });
  const send = (person, path, data) => request(app).post(path).set('Authorization', bearer(person)).send(data);
  const { body: post } = await send(lina, '/api/posts', { text: 'The library is open.' }).expect(201);
  const first = { id: post.id, authorId: lina.sub, authorName: 'Lina Haddad', text: 'The library is open.' };
  return { db, post, first, share: (person, data, id = post.id) => send(person, `/api/posts/${id}/share`, data) };
}

test('a share is a new post of mine, with the first post inside', async () => {
  const { db, post, first, share } = await appWithPost();
  const { id, createdAt, ...shared } = (await share(omar, { text: 'Good news!' }).expect(201)).body;
  assert.deepEqual(shared, {
    authorId: omar.sub,
    authorName: 'Omar Said',
    authorRole: 'staff',
    text: 'Good news!',
    likes: [],
    comments: [],
    shareCount: 0,
    sharedFrom: first,
  });
  assert.notEqual(id, post.id);
  assert.equal(db.posts.length, 2);
});

test('sharing a share points at the first post', async () => {
  const { first, share } = await appWithPost();
  const byOmar = (await share(omar, { text: 'Good news!' }).expect(201)).body;
  const bySonia = (await share(sonia, { text: 'Look' }, byOmar.id).expect(201)).body;
  const byLina = (await share(lina, { text: 'Thanks' }, bySonia.id).expect(201)).body;
  assert.deepEqual(bySonia.sharedFrom, first);
  assert.deepEqual(byLina.sharedFrom, first);
});

test('words of my own are not needed', async () => {
  const { share } = await appWithPost();
  for (const data of [undefined, {}, { text: '' }]) {
    const res = await share(omar, data).expect(201);
    assert.equal(res.body.text, '');
  }
});

test('my words have 1000 characters at most, and are text', async () => {
  const { db, share } = await appWithPost();
  await share(omar, { text: 'a'.repeat(1000) }).expect(201);
  for (const text of ['a'.repeat(1001), 42, ['Hi']]) await share(omar, { text }).expect(400);
  assert.equal(db.posts.length, 2);
});

test('an unknown post gives 404, and saves nothing', async () => {
  const { db, share } = await appWithPost();
  for (const id of ['0123456789abcdef01234567', 'nothing']) {
    const res = await share(omar, { text: 'Hi' }, id).expect(404);
    assert.deepEqual(res.body, { error: 'This post does not exist' });
  }
  assert.equal(db.posts.length, 1);
});

test('every share counts on the first post, also a share of a share', async () => {
  const { db, post, share } = await appWithPost();
  const countOf = (id) => db.posts.find((one) => String(one._id) === id).shareCount;
  const byOmar = (await share(omar, {}).expect(201)).body;
  assert.equal(countOf(post.id), 1);
  await share(sonia, {}, byOmar.id).expect(201);
  assert.equal(countOf(post.id), 2);
  assert.equal(countOf(byOmar.id), 0);
});

test('several people who share at the same moment all count', async () => {
  const { db, post, share } = await appWithPost();
  await Promise.all([omar, sonia, lina, omar, sonia].map((person) => share(person, {}).expect(201)));
  assert.equal(db.posts.find((one) => String(one._id) === post.id).shareCount, 5);
});

test('a share that is refused does not count', async () => {
  const { db, share } = await appWithPost();
  await share(omar, { text: 'a'.repeat(1001) }).expect(400);
  assert.equal(db.posts[0].shareCount, 0);
});