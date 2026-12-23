import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'travel-world-dev-fallback-secret';
}

export function signToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * Verifies Bearer JWT and loads the live user record (-passwordHash) so deleted
 * or re-seeded users cannot continue using stale tokens.
 */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const token = header.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Session is no longer valid' });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (
      err.name === 'TokenExpiredError' ||
      err.name === 'JsonWebTokenError' ||
      err.name === 'NotBeforeError'
    ) {
      return res.status(401).json({ error: 'Invalid or expired session token' });
    }
    return next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}
