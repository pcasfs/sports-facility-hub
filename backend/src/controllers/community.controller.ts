import type { Request, Response } from 'express';
import { currentMemberId, viewerMemberId } from '../middleware/auth.middleware.js';
import {
  changeMemberRole,
  createCommunity,
  editCommunity,
  getCommunity,
  joinCommunity,
  leaveCommunity,
  listCommunities,
  recommendCommunities,
  listMembers,
  removeCommunity,
} from '../services/community.service.js';
import { createPost, listPosts } from '../services/post.service.js';
import { parseId, readBody } from '../utils/validation.js';
import { sendData, sendNoContent } from './respond.js';

const communityId = (request: Request) => parseId(request.params.communityId, '커뮤니티 번호');

export async function getCommunities(request: Request, response: Response): Promise<void> {
  sendData(response, await listCommunities(request.query));
}

export async function getRecommendedCommunities(_request: Request, response: Response): Promise<void> {
  sendData(response, await recommendCommunities(viewerMemberId(response)));
}

export async function postCommunity(request: Request, response: Response): Promise<void> {
  sendData(response, await createCommunity(currentMemberId(response), readBody(request.body)), 201);
}

export async function getCommunityDetail(request: Request, response: Response): Promise<void> {
  sendData(response, await getCommunity(communityId(request), viewerMemberId(response)));
}

export async function patchCommunity(request: Request, response: Response): Promise<void> {
  await editCommunity(communityId(request), currentMemberId(response), readBody(request.body));
  sendNoContent(response);
}

export async function deleteCommunityById(request: Request, response: Response): Promise<void> {
  await removeCommunity(communityId(request), currentMemberId(response));
  sendNoContent(response);
}

export async function postMembership(request: Request, response: Response): Promise<void> {
  await joinCommunity(communityId(request), currentMemberId(response));
  sendNoContent(response);
}

export async function deleteMyMembership(request: Request, response: Response): Promise<void> {
  await leaveCommunity(communityId(request), currentMemberId(response));
  sendNoContent(response);
}

export async function patchMemberRole(request: Request, response: Response): Promise<void> {
  const targetId = parseId(request.params.memberId, '회원 번호');
  await changeMemberRole(communityId(request), currentMemberId(response), targetId, readBody(request.body));
  sendNoContent(response);
}

export async function getMembers(request: Request, response: Response): Promise<void> {
  sendData(response, await listMembers(communityId(request)));
}

export async function getCommunityPosts(request: Request, response: Response): Promise<void> {
  sendData(response, await listPosts(communityId(request), request.query));
}

export async function postCommunityPost(request: Request, response: Response): Promise<void> {
  sendData(response, await createPost(communityId(request), currentMemberId(response), readBody(request.body)), 201);
}
