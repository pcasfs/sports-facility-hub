import { badRequest } from '../utils/http-error.js';
import { type Body, readOptionalId, readOptionalString, readString } from '../utils/validation.js';
import { countExistingExercises, sigunguExists } from '../repositories/reference.repository.js';

// 회원가입과 정보 수정에서 함께 쓰는 입력 규칙 (docs/community_spec.md 회원가입과 로그인)

export function readLoginId(body: Body): string {
  const loginId = readString(body, 'loginId', '아이디', { min: 4, max: 20 });
  if (!/^[a-z0-9]+$/.test(loginId)) {
    throw badRequest('아이디는 영문 소문자와 숫자만 사용할 수 있습니다.');
  }
  return loginId;
}

export function readNickname(body: Body): string {
  return readString(body, 'nickname', '닉네임', { min: 2, max: 20 });
}

export function readPassword(body: Body, key = 'password'): string {
  const password = readString(body, key, '비밀번호', { min: 8, max: 64, trim: false });
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw badRequest('비밀번호는 영문과 숫자를 모두 포함해야 합니다.');
  }
  // bcrypt는 72바이트 뒤를 잘라 버리므로 그보다 길면 막는다.
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw badRequest('비밀번호가 너무 깁니다.');
  }
  return password;
}

// 한국 시간 기준 오늘 날짜 (YYYY-MM-DD)
function todayInKorea(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 생년월일은 선택 입력. 비어 있으면 null
export function readBirthDate(body: Body): string | null {
  const value = body.birthDate;
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw badRequest('생년월일을 YYYY-MM-DD 형식으로 입력해 주세요.');
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw badRequest('존재하지 않는 날짜입니다.');
  }
  if (value < '1900-01-01' || value > todayInKorea()) {
    throw badRequest('생년월일은 1900-01-01부터 오늘까지만 입력할 수 있습니다.');
  }
  return value;
}

// 성별은 선택 입력. 비어 있으면 null
export function readGender(body: Body): 'M' | 'F' | null {
  if (body.gender === undefined || body.gender === null || body.gender === '') return null;
  if (body.gender !== 'M' && body.gender !== 'F') {
    throw badRequest('성별이 올바르지 않습니다.');
  }
  return body.gender;
}

// 거주지는 선택 입력. 상세 주소만 단독으로 넣을 수는 없다.
export async function readAddress(body: Body): Promise<{ sigunguCode: number | null; detailAddress: string | null }> {
  const sigunguCode = readOptionalId(body, 'sigunguCode', '시군구');
  const detailAddress = readOptionalString(body, 'detailAddress', '상세 주소', 200);
  if (sigunguCode === null && detailAddress !== null) {
    throw badRequest('상세 주소를 입력하려면 시도와 시군구를 먼저 선택해 주세요.');
  }
  if (sigunguCode !== null && !(await sigunguExists(sigunguCode))) {
    throw badRequest('존재하지 않는 시군구입니다.');
  }
  return { sigunguCode, detailAddress };
}

export async function assertExercisesExist(exerciseIds: number[]): Promise<void> {
  if ((await countExistingExercises(exerciseIds)) !== exerciseIds.length) {
    throw badRequest('존재하지 않는 운동 종목이 포함되어 있습니다.');
  }
}
