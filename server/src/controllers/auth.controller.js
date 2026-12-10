import { clearSessionCookie, setSessionCookie } from '../utils/session-cookie.js';
import { sendSuccess } from '../utils/api-response.js';

export function createAuthController(service) {
  return {
    async login(req, res, next) {
      try {
        const result = await service.login(req.validated.body);
        setSessionCookie(res, result.token);
        return sendSuccess(res, {
          message: 'Signed in successfully',
          data: { user: result.user }
        });
      } catch (error) {
        return next(error);
      }
    },

    session(req, res) {
      return sendSuccess(res, {
        message: 'Session retrieved',
        data: { user: req.user }
      });
    },

    logout(_req, res) {
      clearSessionCookie(res);
      return sendSuccess(res, { message: 'Signed out successfully' });
    }
  };
}
