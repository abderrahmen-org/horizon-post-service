import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fakeDb } from './fake-db.js';
import { fakeRedis } from './fake-redis.js';
import { bearer, lina, omar } from './people.js';

// An app with one post by Lina.
async function appWithPost() {
  const db = fakeDb();
  const app = createApp({ db, redis: fakeRedis(), jwtSecret: 'test' });
  const send = (person, path, data) => request(app).post(path).set('Authorization', bearer(person)).send(data);
  const { body: post } = await send(lina, '/api/posts', { text: 'Hello' }).expect(201);
  return { db, post, comment: (person, data, id = post.id) => send(person, `/api/posts/${id}/comments`, data) };
}

test('adds a comment with my name and the time, and answers with the whole post', async () => {
  const { post, comment } = await appWithPost();
  const { comments, ...rest } = (await comment(omar, { text: 'Thanks!' }).expect(201)).body;
  const { comments: none, ...before } = post;
  assert.deepEqual(rest, before);
  assert.equal(comments.length, 1);
  const { id, createdAt, ...saved } = comments[0];
  assert.deepEqual(saved, { authorId: omar.sub, authorName: 'Omar Said', text: 'Thanks!' });
  assert.ok(typeof id === 'string' && id.length > 0);
  assert.ok(Math.abs(Date.now() - new Date(createdAt)) < 5000);
});

test('the same person can comment twice, and the oldest comes first', async () => {
  const { comment } = await appWithPost();
  await comment(omar, { text: 'Same' }).expect(201);
  await comment(lina, { text: 'Other' }).expect(201);
  const { comments } = (await comment(omar, { text: 'Same' }).expect(201)).body;
  assert.deepEqual(comments.map((one) => one.text), ['Same', 'Other', 'Same']);
  assert.equal(new Set(comments.map((one) => one.id)).size, 3); // each has an id of its own
});

test('the author comes from the token, never from the request', async () => {
  const { comment } = await appWithPost();
  const { comments } = (await comment(omar, { text: 'Hi', authorId: lina.sub, authorName: 'Lina Haddad' }).expect(201)).body;
  assert.equal(comments[0].authorId, omar.sub);
  assert.equal(comments[0].authorName, 'Omar Said');
});

test('a comment has 1 to 500 characters', async () => {
  const { db, comment } = await appWithPost();
  for (const text of ['a', 'a'.repeat(500)]) await comment(omar, { text }).expect(201);
  for (const data of [undefined, {}, { text: '  ' }, { text: 42 }, { text: 'a'.repeat(501) }]) {
    const res = await comment(omar, data).expect(400);
    assert.equal(typeof res.body.error, 'string');
  }
  assert.equal(db.posts[0].comments.length, 2);
});

test('an unknown post gives 404', async () => {
  const { comment } = await appWithPost();
  for (const id of ['0123456789abcdef01234567', 'nothing']) {
    const res = await comment(omar, { text: 'Hi' }, id).expect(404);
    assert.deepEqual(res.body, { error: 'This post does not exist' });
  }
});