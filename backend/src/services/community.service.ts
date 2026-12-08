import { pool } from '../config/database.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/http-error.js';
import { isDuplicateOn, mysqlErrorCode } from '../utils/mysql-error.js';
import { withTransaction } from '../utils/transaction.js';
import {
  type Body,
  pageResult,
  paginate,
  parseId,
  readId,
  readOptionalString,
  readPage,
  readSearch,
  readString,
} from '../utils/validation.js';
import {
  countPosts,
  deleteCommunity,
  deleteMembership,
  findCommunities,
  findRecommendedCommunities,
  findCommunity,
  findMembers,
  findMemberRole,
  findOwnerId,
  insertCommunity,
  insertMembership,
  updateCommunity,
  updateMemberRole,
} from '../repositories/community.repository.js';
import { assertExercisesExist } from './member-input.js';
import { sigunguExists } from '../repositories/reference.repository.js';

function readCommunityInput(body: Body) {
  return {
    name: readString(body, 'communityName', '커뮤니티 이름', { max: 20 }),
    description: readOptionalString(body, 'description', '소개글', 500),
    exerciseId: readId(body, 'exerciseId', '운동 종목'),
    sigunguCode: readId(body, 'sigunguCode', '활동 시군구'),
  };
}

function duplicateNameError(error: unknown) {
  return isDuplicateOn(error, 'uk_community_name') ? conflict('이미 사용 중인 커뮤니티 이름입니다.') : undefined;
}

async function requireOwner(communityId: number, memberId: number): Promise<void> {
  const ownerId = await findOwnerId(communityId);
  if (ownerId === undefined) throw notFound('커뮤니티를 찾을 수 없습니다.');
  if (ownerId !== memberId) throw forbidden('방장만 할 수 있는 작업입니다.');
}

export async function listCommunities(query: Record<string, unknown>) {
  const page = readPage(query.page);
  const sidoCode = query.sidoCode === undefined || query.sidoCode === '' ? null : parseId(query.sidoCode, '시도');
  const sigunguCode = query.sigunguCode === undefined || query.sigunguCode === '' ? null : parseId(query.sigunguCode, '시군구');
  const exerciseId = query.exerciseId === undefined || query.exerciseId === '' ? null : parseId(query.exerciseId, '운동 종목');
  const sort = query.sort === 'members' ? 'members' : 'latest';
  const { items, total } = await findCommunities({
    sidoCode,
    sigunguCode,
    exerciseId,
    keyword: readSearch(query.q),
    sort,
    ...paginate(page),
  });
  return pageResult(items, page, total);
}

export async function recommendCommunities(memberId: number | null) {
  return findRecommendedCommunities(memberId);
}

export async function getCommunity(communityId: number, viewerId: number | null) {
  const community = await findCommunity(communityId);
  if (!community) throw notFound('커뮤니티를 찾을 수 없습니다.');
  const role = viewerId === null ? undefined : await findMemberRole(viewerId, communityId);
  const isOwner = viewerId === community.ownerId;
  return {
    ...community,
    isMember: role !== undefined,
    isOwner,
    // 방장 또는 관리자: 커뮤니티 안의 게시글·댓글을 삭제할 수 있다.
    isManager: isOwner || role === 'ADMIN',
    // 탈퇴하면 함께 삭제될 내 게시글 수
    myPostCount: role !== undefined && viewerId !== null ? await countPosts(communityId, viewerId) : 0,
  };
}

// 방장이거나 관리자(ADMIN)인지
export async function isCommunityManager(communityId: number, memberId: number): Promise<boolean> {
  if ((await findOwnerId(communityId)) === memberId) return true;
  return (await findMemberRole(memberId, communityId)) === 'ADMIN';
}

export async function createCommunity(memberId: number, body: Body): Promise<{ communityId: number }> {
  const input = readCommunityInput(body);
  await assertExercisesExist([input.exerciseId]);
  if (!(await sigunguExists(input.sigunguCode))) throw badRequest('존재하지 않는 활동 지역입니다.');
  try {
    // 커뮤니티를 만든 회원은 방장이 되고, 같은 트랜잭션에서 자동으로 가입된다.
    const communityId = await withTransaction(async (connection) => {
      const id = await insertCommunity(connection, { ...input, ownerId: memberId });
      await insertMembership(connection, memberId, id);
      return id;
    });
    return { communityId };
  } catch (error) {
    throw duplicateNameError(error) ?? error;
  }
}

export async function editCommunity(communityId: number, memberId: number, body: Body): Promise<void> {
  await requireOwner(communityId, memberId);
  const input = readCommunityInput(body);
  await assertExercisesExist([input.exerciseId]);
  if (!(await sigunguExists(input.sigunguCode))) throw badRequest('존재하지 않는 활동 지역입니다.');
  try {
    await updateCommunity(communityId, input);
  } catch (error) {
    throw duplicateNameError(error) ?? error;
  }
}

// 게시글·댓글·가입 정보는 ON DELETE CASCADE로 함께 삭제된다.
export async function removeCommunity(communityId: number, memberId: number): Promise<void> {
  await requireOwner(communityId, memberId);
  await deleteCommunity(communityId);
}

export async function joinCommunity(communityId: number, memberId: number): Promise<void> {
  if ((await findOwnerId(communityId)) === undefined) throw notFound('커뮤니티를 찾을 수 없습니다.');
  try {
    await insertMembership(pool, memberId, communityId);
  } catch (error) {
    if (mysqlErrorCode(error) === 'ER_DUP_ENTRY') throw conflict('이미 가입한 커뮤니티입니다.');
    throw error;
  }
}

// 탈퇴하면 이 커뮤니티에 쓴 게시글과 그 댓글도 CASCADE로 함께 삭제된다.
// 방장이 탈퇴하면 커뮤니티를 삭제한다(방장 위임 없음, 2026-12-03 결정).
// 가입 정보·게시글·댓글은 커뮤니티 삭제와 똑같이 CASCADE로 함께 삭제된다.
export async function leaveCommunity(communityId: number, memberId: number): Promise<void> {
  const ownerId = await findOwnerId(communityId);
  if (ownerId === undefined) throw notFound('커뮤니티를 찾을 수 없습니다.');
  if (ownerId === memberId) {
    await deleteCommunity(communityId);
    return;
  }
  if ((await deleteMembership(memberId, communityId)) === 0) {
    throw notFound('가입하지 않은 커뮤니티입니다.');
  }
}

export async function listMembers(communityId: number) {
  const ownerId = await findOwnerId(communityId);
  if (ownerId === undefined) throw notFound('커뮤니티를 찾을 수 없습니다.');
  const members = await findMembers(communityId);
  return members.map((member) => ({ ...member, isOwner: member.memberId === ownerId }));
}

// 방장이 회원을 관리자로 승격하거나 일반 회원으로 강등한다.
export async function changeMemberRole(
  communityId: number,
  requesterId: number,
  targetMemberId: number,
  body: Body,
): Promise<void> {
  await requireOwner(communityId, requesterId);
  const role = body.role;
  if (role !== 'ADMIN' && role !== 'MEMBER') {
    throw badRequest('역할은 ADMIN 또는 MEMBER만 지정할 수 있습니다.');
  }
  if (targetMemberId === requesterId) {
    throw badRequest('방장의 역할은 바꿀 수 없습니다.');
  }
  if ((await findMemberRole(targetMemberId, communityId)) === undefined) {
    throw notFound('이 커뮤니티에 가입한 회원이 아닙니다.');
  }
  await updateMemberRole(targetMemberId, communityId, role);
}
