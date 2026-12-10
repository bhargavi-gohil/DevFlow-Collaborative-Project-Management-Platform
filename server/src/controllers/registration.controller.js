import { registerUser } from '../services/registration.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { createAccessTokenIssuer } from '../utils/access-token.js';
import { setSessionCookie } from '../utils/session-cookie.js';

export function createRegisterController(
  register = registerUser,
  issueToken = createAccessTokenIssuer()
) {
  return async function registerHandler(req, res, next) {
    try {
      const user = await register(req.validated.body);
      setSessionCookie(res, issueToken({ userId: user.id }));
      return sendSuccess(res, {
        statusCode: 201,
        message: 'User registered successfully',
        data: { user },
      });
    } catch (error) {
      return next(error);
    }
  };
}

export const registerController = createRegisterController();
