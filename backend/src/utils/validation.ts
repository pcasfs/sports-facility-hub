import { badRequest } from './http-error.js';

export type Body = Record<string, unknown>;

// 받침 유무에 따라 조사를 고른다. 예: withJosa('닉네임', '을', '를') -> '닉네임을'
function withJosa(word: string, consonant: string, vowel: string): string {
  const last = word.charCodeAt(word.length - 1);
  const hasBatchim = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0;
  return word + (hasBatchim ? consonant : vowel);
}

// MySQL VARCHAR(n)은 글자 수 기준이므로 코드 포인트 단위로 센다.
export function charLength(value: string): number {
  return Array.from(value).length;
}

export function readBody(value: unknown): Body {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw badRequest('요청 본문이 올바르지 않습니다.');
  }
  return value as Body;
}

interface StringRule {
  min?: number;
  max: number;
  // 비밀번호처럼 앞뒤 공백도 그대로 써야 하는 값은 false
  trim?: boolean;
}

export function readString(body: Body, key: string, label: string, rule: StringRule): string {
  const raw = body[key];
  if (typeof raw !== 'string') {
    throw badRequest(`${withJosa(label, '을', '를')} 입력해 주세요.`);
  }
  const value = rule.trim === false ? raw : raw.trim();
  const min = rule.min ?? 1;
  const length = charLength(value);
  if (raw.trim().length === 0) {
    throw badRequest(`${withJosa(label, '을', '를')} 입력해 주세요.`);
  }
  if (length < min || length > rule.max) {
    const range = min === 1 ? `${rule.max}자 이하로` : `${min}~${rule.max}자로`;
    throw badRequest(`${withJosa(label, '은', '는')} ${range} 입력해 주세요.`);
  }
  return value;
}

// 값이 없거나(undefined, null) 빈 문자열이면 null을 돌려준다.
export function readOptionalString(body: Body, key: string, label: string, max: number): string | null {
  const raw = body[key];
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    throw badRequest(`${withJosa(label, '이', '가')} 올바르지 않습니다.`);
  }
  const value = raw.trim();
  if (value.length === 0) return null;
  if (charLength(value) > max) {
    throw badRequest(`${withJosa(label, '은', '는')} ${max}자 이하로 입력해 주세요.`);
  }
  return value;
}

const MAX_UNSIGNED_INT = 4294967295;

// 경로 변수나 본문의 번호를 양의 정수로 읽는다.
export function parseId(value: unknown, label: string): number {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || !/^[1-9]\d{0,9}$/.test(text) || Number(text) > MAX_UNSIGNED_INT) {
    throw badRequest(`${withJosa(label, '이', '가')} 올바르지 않습니다.`);
  }
  return Number(text);
}

export function readId(body: Body, key: string, label: string): number {
  if (body[key] === undefined || body[key] === null || body[key] === '') {
    throw badRequest(`${withJosa(label, '을', '를')} 선택해 주세요.`);
  }
  return parseId(body[key], label);
}

export function readOptionalId(body: Body, key: string, label: string): number | null {
  if (body[key] === undefined || body[key] === null || body[key] === '') return null;
  return parseId(body[key], label);
}

export function readIdList(body: Body, key: string, label: string): number[] {
  const raw = body[key];
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw badRequest(`${withJosa(label, '이', '가')} 올바르지 않습니다.`);
  }
  return [...new Set(raw.map((item) => parseId(item, label)))];
}

export const PAGE_SIZE = 20;

export function readPage(value: unknown): number {
  if (value === undefined || value === '') return 1;
  if (typeof value !== 'string' || !/^[1-9]\d{0,4}$/.test(value)) {
    throw badRequest('페이지 번호가 올바르지 않습니다.');
  }
  return Number(value);
}

// 검색어 쿼리 문자열. 없으면 null
export function readSearch(value: unknown): string | null {
  if (value === undefined) return null;
  if (typeof value !== 'string') throw badRequest('검색어가 올바르지 않습니다.');
  const keyword = value.trim();
  if (keyword.length === 0) return null;
  if (charLength(keyword) > 50) throw badRequest('검색어는 50자 이하로 입력해 주세요.');
  return keyword;
}

// LIKE 패턴에서 %, _, \를 글자 그대로 찾도록 이스케이프한다.
export function likeContains(keyword: string): string {
  return `%${keyword.replace(/[\\%_]/g, '\\$&')}%`;
}

export function paginate(page: number) {
  return { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
}

export function pageResult<T>(items: T[], page: number, total: number) {
  return {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
