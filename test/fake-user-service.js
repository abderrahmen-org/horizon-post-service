import { createServer } from 'node:http';
import { once } from 'node:events';

// Stands in for user-service: a small server that answers the way a test wants. It stops when the test ends.
// Gives the address of the server.
export async function fakeUserService(t, answer) {
  const server = createServer(answer).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return `http://127.0.0.1:${server.address().port}`;
}