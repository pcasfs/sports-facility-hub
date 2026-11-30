import { Router } from 'express';
import {
  getMe,
  getMyCommunityList,
  patchAddress,
  patchNickname,
  patchPassword,
  putFavors,
} from '../controllers/member.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

// 모두 로그인한 회원 본인의 정보만 다룬다.
export const memberRouter = Router();

memberRouter.use(requireAuth);
memberRouter.get('/me', getMe);
memberRouter.patch('/me/nickname', patchNickname);
memberRouter.patch('/me/password', patchPassword);
memberRouter.patch('/me/address', patchAddress);
memberRouter.put('/me/favors', putFavors);
memberRouter.get('/me/communities', getMyCommunityList);
