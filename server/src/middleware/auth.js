import { runWithActor } from '../context/requestContext.js';
import { User } from '../models/User.js';
import { verifyToken } from '../services/auth.service.js';

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: { message: 'Authentication required' } });
  }

  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({ error: { message: 'Session is no longer valid' } });
    }

    req.user = user;
    // Run the rest of the request inside an actor context so services can
    // attribute audit entries to this user (§5.13).
    return runWithActor(user.id, next);
  } catch {
    return res.status(401).json({ error: { message: 'Invalid or expired session' } });
  }
}
