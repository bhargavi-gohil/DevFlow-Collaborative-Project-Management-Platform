import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { createAuthService } from './auth.service.js';

test('login verifies the password and rejects invalid or inactive accounts generically', async () => {
  const passwordHash = await bcrypt.hash('correct horse battery', 12);
  const user = {
    id: 'user-1',
    name: 'Ada',
    email: 'ada@example.test',
    passwordHash,
    isActive: true
  };
  const service = createAuthService({
    db: { user: { findUnique: async () => user } },
    issueToken: ({ userId }) => `token-${userId}`
  });

  assert.deepEqual(await service.login({
    email: ' ADA@example.test ',
    password: 'correct horse battery'
  }), {
    user: { id: 'user-1', name: 'Ada', email: 'ada@example.test' },
    token: 'token-user-1'
  });
  await assert.rejects(
    service.login({ email: 'ada@example.test', password: 'incorrect password' }),
    { statusCode: 401, message: 'Invalid email or password' }
  );
  user.isActive = false;
  await assert.rejects(
    service.login({ email: 'ada@example.test', password: 'correct horse battery' }),
    { statusCode: 401, message: 'Invalid email or password' }
  );
});

test('login uses the same generic response for an unknown account', async () => {
  const service = createAuthService({
    db: { user: { findUnique: async () => null } },
    issueToken: () => 'unused'
  });

  await assert.rejects(
    service.login({ email: 'missing@example.test', password: 'some password' }),
    { statusCode: 401, message: 'Invalid email or password' }
  );
});
