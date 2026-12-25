import { createApp } from './app.js';

const { PORT = 3002 } = process.env;
const server = createApp().listen(PORT, (err) => {
  if (err) throw err;
  console.log(`post-service listening on ${PORT}`);
});
// Docker and Kubernetes send SIGTERM before they stop a container: finish the open requests first.
process.on('SIGTERM', () => server.close(() => process.exit(0)));
