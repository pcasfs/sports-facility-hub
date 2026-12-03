import { Router } from 'express';
import {
  deleteCommunityById,
  deleteMyMembership,
  getCommunities,
  getRecommendedCommunities,
  getCommunityDetail,
  getCommunityPosts,
  getMembers,
  patchCommunity,
  patchMemberRole,
  postCommunity,
  postCommunityPost,
  postMembership,
} from '../controllers/community.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';

export const communityRouter = Router();

// 조회는 비회원도 가능
communityRouter.get('/', getCommunities);
communityRouter.get('/recommended', optionalAuth, getRecommendedCommunities);
communityRouter.get('/:communityId', optionalAuth, getCommunityDetail);
communityRouter.get('/:communityId/members', getMembers);
communityRouter.get('/:communityId/posts', getCommunityPosts);

// 생성·수정·삭제·가입·탈퇴·글쓰기는 로그인 필요
communityRouter.post('/', requireAuth, postCommunity);
communityRouter.patch('/:communityId', requireAuth, patchCommunity);
communityRouter.delete('/:communityId', requireAuth, deleteCommunityById);
communityRouter.post('/:communityId/members', requireAuth, postMembership);
communityRouter.delete('/:communityId/members/me', requireAuth, deleteMyMembership);
// 방장만: 관리자 승격·강등
communityRouter.patch('/:communityId/members/:memberId', requireAuth, patchMemberRole);
communityRouter.post('/:communityId/posts', requireAuth, postCommunityPost);
