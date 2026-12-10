import { Router } from 'express';
import { z } from 'zod';
import { createOrganizationsController } from '../controllers/organizations.controller.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { createOrganizationsService } from '../services/organizations.service.js';

export function createOrganizationsRouter(service = createOrganizationsService(), authenticate = requireAuth) {
  const router = Router();
  const controller = createOrganizationsController(service);

  router.get('/', authenticate, controller.list);
  router.post(
    '/:organizationId/select',
    authenticate,
    validateRequest({
      params: z.object({ organizationId: z.string().trim().min(1).max(128) })
    }),
    controller.select
  );

  return router;
}

export default createOrganizationsRouter();
