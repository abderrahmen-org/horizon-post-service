import express from 'express';
import { requireToken } from './tokens.js';

// Builds the HTTP app. server.js starts it with the real connections, and the tests pass in stand-ins.
export function createApp({ db, redis, jwtSecret }) {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // Every route about posts needs a token.
  app.use('/api/posts', requireToken(jwtSecret, redis));

  // New routes go above this line. Express sends every error here.
  // The details go to our logs, never to the person.
  app.use((err, req, res, next) => {
    if (err.status < 500) return res.status(400).json({ error: 'The request is not valid' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}