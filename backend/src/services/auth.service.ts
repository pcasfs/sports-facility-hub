import bcrypt from 'bcryptjs';
import { conflict, unauthorized } from '../utils/http-error.js';
import { isDuplicateOn } from '../utils/mysql-error.js';
import { signAccessToken } from '../utils/token.js';
import { withTransaction } from '../utils/transaction.js';
import { type Body, readIdList, readString } from '../utils/validation.js';
import {
  findCredentialByLoginId,
  insertMember,
  loginIdExists,
  nicknameExists,
  replaceFavorExercises,
} from '../repositories/member.repository.js';
import {
  assertExercisesExist,
  readAddress,
  readBirthDate,
  readGender,
  readLoginId,
  readNickname,
  readPassword,
} from './member-input.js';

export const BCRYPT_ROUNDS = 10;

// 존재하지 않는 아이디로 로그인할 때도 비밀번호 비교 시간을 똑같이 써서,
// 응답 속도로 아이디 존재 여부를 알아내지 못하게 한다.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-password', BCRYPT_ROUNDS);

export function duplicateMemberError(error: unknown): Error | undefined {
  if (isDuplicateOn(error, 'uk_member_id')) return conflict('이미 사용 중인 아이디입니다.');
  if (isDuplicateOn(error, 'uk_member_nickname')) return conflict('이미 사용 중인 닉네임입니다.');
  return undefined;
}

export async function signup(body: Body): Promise<{ memberId: number }> {
  const loginId = readLoginId(body);
  const password = readPassword(body);
  const nickname = readNickname(body);
  const name = readString(body, 'name', '이름', { max: 50 });
  const gender = readGender(body);
  const birthDate = readBirthDate(body);
  const address = await readAddress(body);
  const favorExerciseIds = readIdList(body, 'favorExerciseIds', '관심 운동 종목');
  await assertExercisesExist(favorExerciseIds);

  if (await loginIdExists(loginId)) throw conflict('이미 사용 중인 아이디입니다.');
  if (await nicknameExists(nickname)) throw conflict('이미 사용 중인 닉네임입니다.');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const memberId = await withTransaction(async (connection) => {
      const id = await insertMember(connection, {
        loginId,
        passwordHash,
        nickname,
        name,
        gender,
        birthDate,
        ...address,
      });
      await replaceFavorExercises(connection, id, favorExerciseIds);
      return id;
    });
    return { memberId };
  } catch (error) {
    // 중복 확인과 저장 사이에 다른 사람이 같은 값으로 가입한 경우
    throw duplicateMemberError(error) ?? error;
  }
}

export async function isLoginIdAvailable(loginId: string): Promise<boolean> {
  return !(await loginIdExists(loginId));
}

export async function isNicknameAvailable(nickname: string): Promise<boolean> {
  return !(await nicknameExists(nickname));
}

export async function login(body: Body) {
  const loginId = typeof body.loginId === 'string' ? body.loginId.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const credential = loginId ? await findCredentialByLoginId(loginId) : undefined;
  const matches = await bcrypt.compare(password, credential?.passwordHash ?? DUMMY_HASH);
  if (!credential || !matches) {
    throw unauthorized('아이디 또는 비밀번호가 올바르지 않습니다.');
  }
  return {
    accessToken: signAccessToken(credential.memberId),
    member: { memberId: credential.memberId, loginId, nickname: credential.nickname },
  };
}
