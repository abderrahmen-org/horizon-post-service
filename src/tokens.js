import jwt from 'jsonwebtoken';

// Protects the routes behind it: only a request with a valid token that isn't signed out gets through.
// user-service makes the tokens. This service only checks them, with the same secret and the same Redis.
// The routes find who is asking in req.token: sub is the person's id.
export function requireToken(secret, redis) {
  return async (req, res, next) => {
    const refuse = () => res.status(401).json({ error: 'Sign in to continue' });
    const token = req.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
    try {
      req.token = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch {
      return refuse();
    }
    if (await redis.exists(`revoked:${req.token.jti}`)) return refuse();
    next();
  };
}