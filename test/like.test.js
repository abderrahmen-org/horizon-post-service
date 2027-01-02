import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fakeDb } from './fake-db.js';
import { fakeRedis } from './fake-redis.js';
import { bearer, lina, omar } from './people.js';

// An app with one post by Lina.
async function appWithPost() {
  const app = createApp({ db: fakeDb(), redis: fakeRedis(), jwtSecret: 'test' });
  const send = (person, path, data) => request(app).post(path).set('Authorization', bearer(person)).send(data);
  const { body: post } = await send(lina, '/api/posts', { text: 'Hello' }).expect(201);
  return { post, like: (person, id = post.id) => send(person, `/api/posts/${id}/like`) };
}

test('likes a post, and answers with the whole post', async () => {
  const { post, like } = await appWithPost();
  const res = await like(omar).expect(200);
  assert.deepEqual(res.body, { ...post, likes: [omar.sub] });
});

test('a second time takes the like back, a third time likes again', async () => {
  const { like } = await appWithPost();
  assert.deepEqual((await like(omar)).body.likes, [omar.sub]);
  assert.deepEqual((await like(omar)).body.likes, []);
  assert.deepEqual((await like(omar)).body.likes, [omar.sub]);
});

test('taking my like back leaves the likes of others', async () => {
  const { like } = await appWithPost();
  await like(omar);
  await like(lina);
  assert.deepEqual((await like(omar)).body.likes, [lina.sub]);
});

test('two people who like at the same moment both count', async () => {
  const { like } = await appWithPost();
  await Promise.all([like(omar).expect(200), like(lina).expect(200)]);
  const res = await like({ ...omar, sub: 'id-of-sonia' }).expect(200);
  assert.deepEqual(res.body.likes.toSorted(), [lina.sub, omar.sub, 'id-of-sonia'].toSorted());
});

test('an unknown post gives 404', async () => {
  const { like } = await appWithPost();
  for (const id of ['0123456789abcdef01234567', 'nothing']) {
    const res = await like(omar, id).expect(404);
    assert.deepEqual(res.body, { error: 'This post does not exist' });
  }
});