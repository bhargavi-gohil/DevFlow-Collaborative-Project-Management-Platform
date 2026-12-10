import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrganizationsService } from './organizations.service.js';

test('lists only the authenticated user memberships', async () => {
  let query;
  const service = createOrganizationsService({
    db: {
      membership: {
        async findMany(args) {
          query = args;
          return [{
            role: 'ADMIN',
            organization: { id: 'org-1', name: 'Northstar', slug: 'northstar' }
          }];
        }
      }
    },
    issueToken: () => 'unused'
  });

  assert.deepEqual(await service.listForUser('user-1'), [{
    id: 'org-1',
    name: 'Northstar',
    slug: 'northstar',
    role: 'ADMIN'
  }]);
  assert.deepEqual(query.where, { userId: 'user-1' });
});

test('rejects organization selection when the user has no matching membership', async () => {
  let tokenIssued = false;
  const service = createOrganizationsService({
    db: { membership: { findUnique: async () => null } },
    issueToken: () => { tokenIssued = true; return 'unused'; }
  });

  await assert.rejects(service.selectForUser('user-1', 'org-foreign'), {
    statusCode: 403,
    message: 'You are not a member of this organization'
  });
  assert.equal(tokenIssued, false);
});

test('selection issues organization context only after checking membership', async () => {
  const tokenArgs = [];
  const service = createOrganizationsService({
    db: {
      membership: {
        findUnique: async ({ where }) => {
          assert.deepEqual(where.userId_organizationId, {
            userId: 'user-1',
            organizationId: 'org-1'
          });
          return {
            role: 'OWNER',
            organization: { id: 'org-1', name: 'Northstar', slug: 'northstar' }
          };
        }
      }
    },
    issueToken: (args) => { tokenArgs.push(args); return 'selected-token'; }
  });

  assert.deepEqual(await service.selectForUser('user-1', 'org-1'), {
    organization: {
      id: 'org-1',
      name: 'Northstar',
      slug: 'northstar',
      role: 'OWNER'
    },
    token: 'selected-token'
  });
  assert.deepEqual(tokenArgs, [{ userId: 'user-1', organizationId: 'org-1' }]);
});
