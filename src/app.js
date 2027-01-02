import express from 'express';
import { requireToken } from './tokens.js';
import { createPost, textProblem, toPost, newestPosts, toggleLike, addComment, sharePost } from './posts.js';
import { getConnections } from './user-service.js';

// Builds the HTTP app. server.js starts it with the real connections, and the tests pass in stand-ins.
export function createApp({ db, redis, jwtSecret, userServiceUrl }) {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // Every route about posts needs a token.
  app.use('/api/posts', requireToken(jwtSecret, redis));
  
  app.post('/api/posts', async (req, res) => {
    const text = req.body?.text;
    const error = textProblem(text, 1000);
    if (error) return res.status(400).json({ error });

    res.status(201).json(toPost(await createPost(db, req.token, text)));
  });

  app.get('/api/posts/feed', async (req, res) => {
    const me = req.token.sub;
    const connections = await getConnections(userServiceUrl, me, req.get('Authorization'));
    res.json(await newestPosts(db, [me, ...connections]));
  });

  app.get('/api/posts/user/:userID', async (req, res) => {
    res.json(await newestPosts(db, [req.params.userID]));
  });
  app.post('/api/posts/:id/like', async (req, res) => {
    const post = await toggleLike(db, req.params.id, req.token.sub);
    if (!post) return res.status(404).json({ error: 'This post does not exist' });

    res.json(toPost(post));
  });
  app.post('/api/posts/:id/comments', async (req, res) => {
    const text = req.body?.text;
    const error = textProblem(text, 500);
    if (error) return res.status(400).json({ error });
    const post = await addComment(db, req.params.id, req.token, text);
    if (!post) return res.status(404).json({ error: 'This post does not exist' });
    res.status(201).json(toPost(post));
  });

  app.post('/api/posts/:id/share', async (req, res) => {
    const text = req.body?.text ?? '';
    const error = textProblem(text, 1000, 0);
    if (error) return res.status(400).json({ error });
    const post = await sharePost(db, req.params.id, req.token, text);
    if (!post) return res.status(404).json({ error: 'This post does not exist' });
    res.status(201).json(toPost(post));
  });

  // New routes go above this line. Express sends every error here.
  // The details go to our logs, never to the person.
  app.use((err, req, res, next) => {
    if (err.status < 500) return res.status(400).json({ error: 'The request is not valid' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}