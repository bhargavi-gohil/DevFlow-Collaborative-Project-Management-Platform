import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma as defaultPrisma } from '../config/database.js';
import { createAccessTokenIssuer } from '../utils/access-token.js';

const PASSWORD_HASH_ROUNDS = 12;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  randomBytes(32).toString('hex'),
  PASSWORD_HASH_ROUNDS
);

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function verifyPassword(password, encodedHash) {
  if (typeof encodedHash !== 'string' || encodedHash.length !== 60 ||
      !/^\$2[aby]\$\d{2}\$/.test(encodedHash)) return false;
  return bcrypt.compare(password, encodedHash);
}

export function createAuthService({
  db = defaultPrisma,
  issueToken = createAccessTokenIssuer()
} = {}) {
  return {
    async login({ email, password }) {
      const user = await db.user.findUnique({
        where: { email: email.trim().toLowerCase() },
        select: { id: true, name: true, email: true, passwordHash: true, isActive: true }
      });
      const passwordMatches = await verifyPassword(
        password,
        user?.passwordHash || DUMMY_PASSWORD_HASH
      );

      if (!user || user.isActive === false || !passwordMatches) {
        throw httpError(401, 'Invalid email or password');
      }

      return {
        user: { id: user.id, name: user.name, email: user.email },
        token: issueToken({ userId: user.id })
      };
    }
  };
}
