import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fakeDb } from './fake-db.js';
import { fakeRedis } from './fake-redis.js';
import { bearer, lina } from './people.js';

const publish = (db, data) =>
  request(createApp({ db, redis: fakeRedis(), jwtSecret: 'test' })).post('/api/posts').set('Authorization', bearer(lina)).send(data);

test('publishes a post, and answers with it as API.md describes', async () => {
  const db = fakeDb();
  const { id, createdAt, ...post } = (await publish(db, { text: 'The library is open.' }).expect(201)).body;
  assert.deepEqual(post, {
    authorId: 'id-of-lina',
    authorName: 'Lina Haddad',
    authorRole: 'student',
    text: 'The library is open.',
    likes: [],
    comments: [],
    shareCount: 0,
    sharedFrom: null,
  });
  assert.equal(id, String(db.posts[0]._id));
  assert.ok(Math.abs(Date.now() - new Date(createdAt)) < 5000);
});

test('the author comes from the token, never from the request', async () => {
  const db = fakeDb();
  const fake = { authorId: 'id-of-omar', authorName: 'Omar Said', authorRole: 'staff', likes: ['id-of-omar'], shareCount: 99 };
  const res = await publish(db, { text: 'Hello', ...fake }).expect(201);
  assert.equal(res.body.authorId, 'id-of-lina');
  assert.equal(res.body.authorName, 'Lina Haddad');
  assert.equal(res.body.authorRole, 'student');
  assert.deepEqual(res.body.likes, []);
  assert.equal(res.body.shareCount, 0);
});

test('the text stays exactly as it was written', async () => {
  const text = '  Two lines:\n<b>not bold</b> & "quotes" 🎉 ';
  const db = fakeDb();
  const res = await publish(db, { text }).expect(201);
  assert.equal(res.body.text, text);
  assert.equal(db.posts[0].text, text);
});

test('a post has 1 to 1000 characters', async () => {
  const db = fakeDb();
  for (const text of ['a', 'a'.repeat(1000)]) await publish(db, { text }).expect(201);
  const res = await publish(db, { text: 'a'.repeat(1001) }).expect(400);
  assert.deepEqual(res.body, { error: 'The text can have 1000 characters at most' });
  assert.equal(db.posts.length, 2);
});

test('text that is empty, or not text at all, gives 400', async () => {
  const db = fakeDb();
  for (const data of [undefined, {}, { text: '' }, { text: ' \n ' }, { text: 42 }, { text: null }, { text: ['Hello'] }]) {
    const res = await publish(db, data).expect(400);
    assert.deepEqual(res.body, { error: 'Write something first' });
  }
  assert.equal(db.posts.length, 0);
});

test('publishing needs a token', async () => {
  const app = createApp({ db: fakeDb(), redis: fakeRedis(), jwtSecret: 'test' });
  await request(app).post('/api/posts').send({ text: 'Hello' }).expect(401);
});