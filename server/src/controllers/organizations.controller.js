import { setSessionCookie } from '../utils/session-cookie.js';
import { sendSuccess } from '../utils/api-response.js';

export function createOrganizationsController(service) {
  return {
    async list(req, res, next) {
      try {
        const organizations = await service.listForUser(req.user.id);
        return sendSuccess(res, {
          message: 'Organizations retrieved',
          data: { organizations }
        });
      } catch (error) {
        return next(error);
      }
    },

    async select(req, res, next) {
      try {
        const result = await service.selectForUser(
          req.user.id,
          req.validated.params.organizationId
        );
        setSessionCookie(res, result.token);
        return sendSuccess(res, {
          message: 'Organization selected',
          data: { organization: result.organization }
        });
      } catch (error) {
        return next(error);
      }
    }
  };
}
