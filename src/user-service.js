const TWO_SECONDS = 2000;

// Asks user-service for the ids of someone's connections, with that person's own token.
// Any problem becomes an error. An empty list would look as if the person had no connections.
export async function getConnections(userServiceUrl, id, authorization) {
  try {
    const res = await fetch(`${userServiceUrl}/api/users/${id}/connections`, {
      headers: { authorization },
      signal: AbortSignal.timeout(TWO_SECONDS),
    });
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    return await res.json();
  } catch (err) {
    throw new Error(`user-service did not give the connections: ${err.message}`, { cause: err });
  }
}