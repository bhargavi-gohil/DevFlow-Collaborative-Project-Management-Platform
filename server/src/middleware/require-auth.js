import jwt from 'jsonwebtoken';
import { prisma as defaultPrisma } from '../config/database.js';
import { clearSessionCookie } from '../utils/session-cookie.js';

const MIN_JWT_SECRET_LENGTH = 32;
const SESSION_COOKIE_NAME = 'devflow_session';

function getSessionCookie(cookieHeader = '') {
  const prefix = `${SESSION_COOKIE_NAME}=`;
  const cookie = cookieHeader.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : '';
}

function unauthorized(res, message = 'Authentication required') {
  return res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message });
}

/**
 * Shared auth for protected routes: HS256, mandatory exp, canonical sub,
 * current database user, and no authorization based on token org context.
 */
export function createRequireAuth({
  db = defaultPrisma,
  getSecret = () => process.env.JWT_SECRET,
  optional = false
} = {}) {
  function rejectAuthentication(req, res, next, message) {
    if (!optional) return unauthorized(res, message);
    req.user = null;
    if (getSessionCookie(req.headers.cookie)) clearSessionCookie(res);
    return next();
  }

  return async function requireAuth(req, res, next) {
    const authorization = req.headers.authorization || '';
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    const token = match
      ? match[1]
      : authorization
        ? ''
        : getSessionCookie(req.headers.cookie);
    if (!token) return rejectAuthentication(req, res, next);

    const secret = getSecret();
    if (typeof secret !== 'string' || secret.length < MIN_JWT_SECRET_LENGTH) {
      const error = new Error('Server authentication is not configured with a sufficiently strong secret');
      error.statusCode = 500;
      return next(error);
    }

    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch {
      return rejectAuthentication(req, res, next, 'Invalid or expired authentication token');
    }

    if (!payload || typeof payload !== 'object' ||
        typeof payload.sub !== 'string' || payload.sub.trim().length === 0 ||
        !Number.isInteger(payload.exp)) {
      return rejectAuthentication(req, res, next, 'Invalid or expired authentication token');
    }

    try {
      const user = await db.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.isActive === false) {
        return rejectAuthentication(
          req,
          res,
          next,
          user ? 'This account has been deactivated' : 'Invalid or expired authentication token'
        );
      }
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        ...(typeof payload.orgId === 'string' && payload.orgId.trim().length > 0
          ? { organizationId: payload.orgId }
          : {})
      };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export const requireAuth = createRequireAuth();
export const optionalAuth = createRequireAuth({ optional: true });
