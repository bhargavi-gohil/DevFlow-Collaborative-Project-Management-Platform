import { prisma as defaultPrisma } from '../config/database.js';
import { createAccessTokenIssuer } from '../utils/access-token.js';

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function createOrganizationsService({
  db = defaultPrisma,
  issueToken = createAccessTokenIssuer()
} = {}) {
  return {
    async listForUser(userId) {
      const memberships = await db.membership.findMany({
        where: { userId },
        orderBy: { organization: { name: 'asc' } },
        select: {
          role: true,
          organization: {
            select: { id: true, name: true, slug: true }
          }
        }
      });

      return memberships.map(({ organization, role }) => ({ ...organization, role }));
    },

    async selectForUser(userId, organizationId) {
      const membership = await db.membership.findUnique({
        where: { userId_organizationId: { userId, organizationId } },
        select: {
          role: true,
          organization: {
            select: { id: true, name: true, slug: true }
          }
        }
      });

      if (!membership) {
        throw httpError(403, 'You are not a member of this organization');
      }

      return {
        organization: { ...membership.organization, role: membership.role },
        token: issueToken({ userId, organizationId })
      };
    }
  };
}
