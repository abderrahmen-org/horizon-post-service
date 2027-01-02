import { MongoClient } from 'mongodb';
import { createClient } from 'redis';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { preparePosts } from './posts.js';

let config;
try {
  config = readConfig(process.env);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

// Connect before listening, so the service never takes a request that it can't answer.
const mongo = await new MongoClient(config.mongoUrl).connect();
const redis = createClient({ url: config.redisUrl });
// Without this listener, losing Redis for a moment would stop the service.
redis.on('error', (err) => console.error('Redis:', err.message));
await redis.connect();
console.log('connected to MongoDB and Redis');

const db = mongo.db('horizon');
await preparePosts(db);

const app = createApp({ db, redis, jwtSecret: config.jwtSecret, userServiceUrl: config.userServiceUrl });
const server = app.listen(config.port, (err) => {
  if (err) throw err;
  console.log(`post-service listening on ${config.port}`);
});

// Docker and Kubernetes send SIGTERM before they stop a container: finish the open requests first.
process.on('SIGTERM', () => {
  server.close(async () => {
    await mongo.close();
    await redis.close();
    console.log('connections closed');
    process.exit(0);
  });
});