import { Router } from 'express';
import { validateRequest } from '../middleware/validate-request.js';
import { registerController } from '../controllers/registration.controller.js';
import { registerSchema } from '../schemas/registration.schema.js';

export function createRegistrationRouter(controller = registerController) {
  const registrationRouter = Router();
  registrationRouter.post('/register', validateRequest({ body: registerSchema }), controller);
  return registrationRouter;
}

export default createRegistrationRouter();
