import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createAccessTokenIssuer } from './access-token.js';

test('issues an expiring HS256 token with optional organization context', () => {
  const secret = 'test-secret-with-more-than-thirty-two-characters';
  const issueToken = createAccessTokenIssuer({
    getSecret: () => secret,
    getExpiresIn: () => '5m'
  });

  const token = issueToken({ userId: 'user-1', organizationId: 'org-1' });
  assert.deepEqual(jwt.verify(token, secret, { algorithms: ['HS256'] }).orgId, 'org-1');
  assert.equal(jwt.decode(token).sub, 'user-1');
});

test('fails explicitly when the signing secret is missing or weak', () => {
  const issueToken = createAccessTokenIssuer({ getSecret: () => 'weak' });
  assert.throws(issueToken.bind(null, { userId: 'user-1' }), {
    statusCode: 500,
    message: /sufficiently strong secret/
  });
});
