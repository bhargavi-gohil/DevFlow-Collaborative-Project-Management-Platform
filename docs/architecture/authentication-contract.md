# Shared API authentication contract

All protected Express routes must use the single middleware exported from
`server/src/middleware/require-auth.js`:

```js
import { requireAuth } from '../middleware/require-auth.js';
router.get('/protected-resource', requireAuth, controller);
```

## Token contract

- Header: `Authorization: Bearer <JWT>` for API clients; the same verified token
  may be supplied by the DevFlow browser's `HttpOnly` session cookie.
- Signing algorithm: HS256 only.
- `sub`: required canonical user ID; whitespace-only subjects are rejected.
- `exp`: required expiration claim.
- `orgId`: optional active-organization context only. It is not proof of
  authorization; every controller/service must re-check the user's membership
  and role in the database for the requested organization/resource.
- Signing secret: `JWT_SECRET`, validated centrally and required to contain
  at least 32 characters by the middleware.

## Request identity

After authentication, `req.user` has one shape:

```js
{
  id: string,
  name: string,
  email: string,
  organizationId?: string
}
```

The middleware reloads the user from the database on every request. Missing
users and users with `isActive === false` receive 401, so deactivation
invalidates existing tokens immediately. The `isActive` check is
forward-compatible with the account-deactivation schema migration in PR #88.

## Integration requirements

Feature PRs must not add their own JWT parsing, signature verification, user
lookup, or account-active checks. They must use this middleware and keep
resource-specific tenant membership and role checks in their services.

## DevFlow authentication and organization routes

- `POST /api/v1/auth/register` creates an account and returns the standard API
  envelope with `data.user`. Passwords must be at least 12 characters and
  include lowercase, uppercase, numeric, and symbol characters, within the
  bcrypt 72-byte limit. They are stored as bcrypt hashes using the same cost as
  password reset. Registration does not create an organization or membership.
- `POST /api/v1/auth/login` verifies credentials and returns the standard API
  envelope with `data.user`. Login and registration share a per-IP rate limit.
- Successful registration and login also set an `HttpOnly`, `SameSite=Strict`
  session cookie (with `Secure` enabled in production). `GET
  /api/v1/auth/session` restores the authenticated user after a page reload,
  and `POST /api/v1/auth/logout` clears the cookie. The browser never receives
  the token in JSON.
- `GET /api/v1/organizations` requires authentication and returns only the
  authenticated user's current memberships.
- `POST /api/v1/organizations/:organizationId/select` verifies the exact
  user/organization membership in the database before setting a new session
  cookie with `orgId` as active-organization context. A token claim never
  grants access by itself.

The browser client uses the HttpOnly cookie and never reads or stores its token.
API clients may continue using the bearer header. The React client stores only
the selected organization ID as a user-scoped preference, then compares it
with the authenticated membership response and asks the server to validate
the selection before use. After a page reload, the cookie restores the
authenticated session and the preference is revalidated before it becomes
active.
