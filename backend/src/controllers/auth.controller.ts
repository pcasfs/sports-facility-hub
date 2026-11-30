import type { Request, Response } from 'express';
import { isLoginIdAvailable, isNicknameAvailable, login, signup } from '../services/auth.service.js';
import { readLoginId, readNickname } from '../services/member-input.js';
import { readBody } from '../utils/validation.js';
import { sendData } from './respond.js';

export async function postSignup(request: Request, response: Response): Promise<void> {
  sendData(response, await signup(readBody(request.body)), 201);
}

export async function postLogin(request: Request, response: Response): Promise<void> {
  sendData(response, await login(readBody(request.body)));
}

// GET /api/auth/login-id-availability?loginId=...
export async function getLoginIdAvailability(request: Request, response: Response): Promise<void> {
  const loginId = readLoginId({ loginId: request.query.loginId });
  sendData(response, { available: await isLoginIdAvailable(loginId) });
}

// GET /api/auth/nickname-availability?nickname=...
export async function getNicknameAvailability(request: Request, response: Response): Promise<void> {
  const nickname = readNickname({ nickname: request.query.nickname });
  sendData(response, { available: await isNicknameAvailable(nickname) });
}
