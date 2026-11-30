import { Router } from 'express';
import {
  getLoginIdAvailability,
  getNicknameAvailability,
  postLogin,
  postSignup,
} from '../controllers/auth.controller.js';

export const authRouter = Router();

authRouter.post('/signup', postSignup);
authRouter.post('/login', postLogin);
authRouter.get('/login-id-availability', getLoginIdAvailability);
authRouter.get('/nickname-availability', getNicknameAvailability);
