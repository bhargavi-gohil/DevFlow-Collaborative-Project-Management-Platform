import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createAuthRouter } from '../src/routes/auth.routes.js';
import { createRegistrationRouter } from '../src/routes/registration.routes.js';
import { createRegisterController } from '../src/controllers/registration.controller.js';
import { createOrganizationsRouter } from '../src/routes/organizations.routes.js';
import { createOrganizationsService } from '../src/services/organizations.service.js';
import { errorHandler } from '../src/middleware/error-handler.js';

const secret = 'route-tests-use-a-secret-with-over-thirty-two-characters';

async function withServer(app, run) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('registration validates input, creates a session cookie, and returns a safe user', async () => {
  const calls = [];
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createRegistrationRouter(createRegisterController(
    async (body) => {
      calls.push(body);
      return { id: 'user-1', name: body.name, email: body.email };
    },
    ({ userId }) => `access-${userId}`
  )));
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Ada', email: 'ada@example.test', password: 'short' })
    });
    assert.equal(invalid.status, 400);
    assert.equal(calls.length, 0);

    const valid = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Ada', email: 'ada@example.test', password: 'GoodPassword123!' })
    });
    assert.equal(valid.status, 201);
    const registrationPayload = await valid.json();
    assert.deepEqual(registrationPayload.data, {
      user: { id: 'user-1', name: 'Ada', email: 'ada@example.test' }
    });
    assert.match(valid.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.match(valid.headers.get('set-cookie'), /devflow_session=access-user-1/);
    assert.doesNotMatch(JSON.stringify(registrationPayload), /access-user-1/);
    assert.equal(calls.length, 1);
  });
});

test('auth routes log in, restore the session, and clear the session cookie', async () => {
  const calls = [];
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter({
    async login(body) {
      calls.push(body);
      return { user: { id: 'user-1', name: 'Ada', email: body.email }, token: 'access-token' };
    }
  }, (_req, _res, next) => next(), (req, _res, next) => {
    req.user = { id: 'user-1', name: 'Ada', email: 'ada@example.test' };
    req.authToken = 'session-token';
    next();
  }));
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' })
    });
    assert.equal(invalid.status, 400);
    assert.equal(calls.length, 0);

    const valid = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.test', password: 'password' })
    });
    assert.equal(valid.status, 200);
    assert.deepEqual((await valid.json()).data.user, {
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.test'
    });
    assert.match(valid.headers.get('set-cookie'), /devflow_session=access-token/);
    assert.equal(calls.length, 1);

    const session = await fetch(`${baseUrl}/api/v1/auth/session`);
    assert.equal(session.status, 200);
    assert.deepEqual((await session.json()).data.user, {
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.test'
    });

    const logout = await fetch(`${baseUrl}/api/v1/auth/logout`, { method: 'POST' });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  });
});

test('organization routes authenticate, list current memberships, and deny foreign selection', async () => {
  const user = { id: 'user-1', name: 'Ada', email: 'ada@example.test', isActive: true };
  const db = {
    user: { findUnique: async ({ where }) => where.id === user.id ? user : null },
    membership: {
      findMany: async ({ where }) => where.userId === user.id
        ? [{ role: 'MEMBER', organization: { id: 'org-1', name: 'Northstar', slug: 'northstar' } }]
        : [],
      findUnique: async ({ where }) => where.userId_organizationId.organizationId === 'org-1'
        ? { role: 'MEMBER', organization: { id: 'org-1', name: 'Northstar', slug: 'northstar' } }
        : null
    }
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v1/organizations', createOrganizationsRouter(
    createOrganizationsService({ db, issueToken: () => 'selected-session-token' }),
    createRequireAuth({ db, getSecret: () => secret })
  ));
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const unauthenticated = await fetch(`${baseUrl}/api/v1/organizations`);
    assert.equal(unauthenticated.status, 401);

    const token = jwt.sign({}, secret, {
      algorithm: 'HS256',
      subject: user.id,
      expiresIn: '5m'
    });
    const headers = { Authorization: `Bearer ${token}` };
    const response = await fetch(`${baseUrl}/api/v1/organizations`, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data.organizations, [{
      id: 'org-1',
      name: 'Northstar',
      slug: 'northstar',
      role: 'MEMBER'
    }]);

    const selected = await fetch(`${baseUrl}/api/v1/organizations/org-1/select`, {
      method: 'POST',
      headers
    });
    assert.equal(selected.status, 200);
    const selectionPayload = await selected.json();
    assert.deepEqual(selectionPayload.data, {
      organization: {
        id: 'org-1',
        name: 'Northstar',
        slug: 'northstar',
        role: 'MEMBER'
      }
    });
    assert.match(selected.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.match(selected.headers.get('set-cookie'), /devflow_session=selected-session-token/);
    assert.doesNotMatch(JSON.stringify(selectionPayload), /selected-session-token/);

    const denied = await fetch(`${baseUrl}/api/v1/organizations/org-foreign/select`, {
      method: 'POST',
      headers
    });
    assert.equal(denied.status, 403);
    assert.match((await denied.json()).message, /not a member/);
  });
});
