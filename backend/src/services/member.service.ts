import bcrypt from 'bcryptjs';
import { badRequest, conflict, notFound } from '../utils/http-error.js';
import { withTransaction } from '../utils/transaction.js';
import { type Body, readIdList } from '../utils/validation.js';
import {
  findFavorExercises,
  findPasswordHash,
  findProfile,
  nicknameExists,
  replaceFavorExercises,
  updateAddress,
  updateNickname,
  updatePassword,
} from '../repositories/member.repository.js';
import { findJoinedCommunities } from '../repositories/community.repository.js';
import { BCRYPT_ROUNDS, duplicateMemberError } from './auth.service.js';
import { assertExercisesExist, readAddress, readNickname, readPassword } from './member-input.js';

export async function getMyProfile(memberId: number) {
  const profile = await findProfile(memberId);
  if (!profile) throw notFound('회원 정보를 찾을 수 없습니다.');
  return { ...profile, favorExercises: await findFavorExercises(memberId) };
}

export async function changeNickname(memberId: number, body: Body): Promise<void> {
  const nickname = readNickname(body);
  if (await nicknameExists(nickname, memberId)) throw conflict('이미 사용 중인 닉네임입니다.');
  try {
    await updateNickname(memberId, nickname);
  } catch (error) {
    throw duplicateMemberError(error) ?? error;
  }
}

export async function changePassword(memberId: number, body: Body): Promise<void> {
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = readPassword(body, 'newPassword');
  const hash = await findPasswordHash(memberId);
  if (!hash) throw notFound('회원 정보를 찾을 수 없습니다.');
  // 401을 쓰면 프론트엔드가 로그아웃 처리하므로 400으로 알린다.
  if (!(await bcrypt.compare(currentPassword, hash))) {
    throw badRequest('현재 비밀번호가 올바르지 않습니다.');
  }
  await updatePassword(memberId, await bcrypt.hash(newPassword, BCRYPT_ROUNDS));
}

export async function changeAddress(memberId: number, body: Body): Promise<void> {
  const address = await readAddress(body);
  await updateAddress(memberId, address.sigunguCode, address.detailAddress);
}

export async function changeFavorExercises(memberId: number, body: Body) {
  const exerciseIds = readIdList(body, 'exerciseIds', '관심 운동 종목');
  await assertExercisesExist(exerciseIds);
  await withTransaction((connection) => replaceFavorExercises(connection, memberId, exerciseIds));
  return findFavorExercises(memberId);
}

export function getMyCommunities(memberId: number) {
  return findJoinedCommunities(memberId);
}
