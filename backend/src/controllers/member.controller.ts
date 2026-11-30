import type { Request, Response } from 'express';
import { currentMemberId } from '../middleware/auth.middleware.js';
import {
  changeAddress,
  changeFavorExercises,
  changeNickname,
  changePassword,
  getMyCommunities,
  getMyProfile,
} from '../services/member.service.js';
import { readBody } from '../utils/validation.js';
import { sendData, sendNoContent } from './respond.js';

export async function getMe(_request: Request, response: Response): Promise<void> {
  sendData(response, await getMyProfile(currentMemberId(response)));
}

export async function patchNickname(request: Request, response: Response): Promise<void> {
  await changeNickname(currentMemberId(response), readBody(request.body));
  sendNoContent(response);
}

export async function patchPassword(request: Request, response: Response): Promise<void> {
  await changePassword(currentMemberId(response), readBody(request.body));
  sendNoContent(response);
}

export async function patchAddress(request: Request, response: Response): Promise<void> {
  await changeAddress(currentMemberId(response), readBody(request.body));
  sendNoContent(response);
}

export async function putFavors(request: Request, response: Response): Promise<void> {
  sendData(response, await changeFavorExercises(currentMemberId(response), readBody(request.body)));
}

export async function getMyCommunityList(_request: Request, response: Response): Promise<void> {
  sendData(response, await getMyCommunities(currentMemberId(response)));
}
