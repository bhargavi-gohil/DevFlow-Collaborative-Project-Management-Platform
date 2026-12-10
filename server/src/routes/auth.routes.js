import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { createAuthController } from '../controllers/auth.controller.js';
import { createAuthService } from '../services/auth.service.js';
import { validateRequest } from '../middleware/validate-request.js';
import { optionalAuth } from '../middleware/require-auth.js';

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false
});

export function createAuthRouter(
  service = createAuthService(),
  limiter = authRateLimit,
  authenticate = optionalAuth
) {
  const router = Router();
  const controller = createAuthController(service);

  router.post('/login', limiter, validateRequest({ body: credentialsSchema }), controller.login);
  router.get('/session', authenticate, controller.session);
  router.post('/logout', controller.logout);

  return router;
}

export default createAuthRouter();
