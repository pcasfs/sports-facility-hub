import {
  type FacilityDetailRow,
  type FacilityFilter,
  findApplyMethods,
  findClosedDays,
  findFacilities,
  findFacility,
  findFacilitySports,
} from '../repositories/facility.repository.js';
import { badRequest, notFound } from '../utils/http-error.js';
import { pageResult, paginate, parseId, readPage, readSearch } from '../utils/validation.js';

type Query = Record<string, unknown>;

// 쿼리 문자열 값. 없거나 빈 문자열이면 null
function queryText(query: Query, key: string): string | null {
  const value = query[key];
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string') throw badRequest('검색 조건이 올바르지 않습니다.');
  return value;
}

function optionalId(query: Query, key: string, label: string): number | null {
  const value = queryText(query, key);
  return value === null ? null : parseId(value, label);
}

// 'HH:MM' → 'HH:MM:00'. 끝 시각은 자정 '24:00'도 허용한다.
function readTime(query: Query, key: string, allowMidnight: boolean): string | null {
  const value = queryText(query, key);
  if (value === null) return null;
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(value) || (allowMidnight && value === '24:00');
  if (!valid) throw badRequest('이용 시간은 HH:MM 형식으로 입력해 주세요.');
  return `${value}:00`;
}

function readFilter(query: Query): Omit<FacilityFilter, 'limit' | 'offset'> {
  const paidText = queryText(query, 'paid');
  if (paidText !== null && paidText !== 'free' && paidText !== 'paid') {
    throw badRequest('유료 사용 여부가 올바르지 않습니다.');
  }

  const onlineText = queryText(query, 'online');
  if (onlineText !== null && onlineText !== 'true') throw badRequest('인터넷 예약 조건이 올바르지 않습니다.');

  const openDayText = queryText(query, 'openDay');
  let openDay: FacilityFilter['openDay'] = null;
  if (openDayText === 'everyday') openDay = 'everyday';
  else if (openDayText !== null) {
    if (!/^[1-8]$/.test(openDayText)) throw badRequest('이용 요일이 올바르지 않습니다.');
    openDay = Number(openDayText);
  }

  const hoursType = queryText(query, 'hoursType') ?? 'weekday';
  if (hoursType !== 'weekday' && hoursType !== 'weekend') throw badRequest('운영시간 구분이 올바르지 않습니다.');
  const from = readTime(query, 'from', false);
  const to = readTime(query, 'to', true);
  if (from !== null && to !== null && from >= to) {
    throw badRequest('이용 시작 시각은 끝 시각보다 빨라야 합니다.');
  }

  return {
    sidoCode: optionalId(query, 'sidoCode', '시도'),
    sigunguCode: optionalId(query, 'sigunguCode', '시군구'),
    exerciseId: queryText(query, 'exerciseId') === 'none' ? 'none' : optionalId(query, 'exerciseId', '운동 종목'),
    keyword: readSearch(query.q),
    paid: paidText === null ? null : paidText === 'paid',
    online: onlineText === 'true',
    openDay,
    hours: from === null && to === null ? null : { type: hoursType, from, to },
  };
}

export async function listFacilities(query: Query) {
  const page = readPage(query.page);
  const { items, total } = await findFacilities({ ...readFilter(query), ...paginate(page) });
  return pageResult(items, page, total);
}

// ---------------------------------------------------------------------------
// 예약 안내
// ---------------------------------------------------------------------------

export interface ReservationInfo {
  online: boolean;
  url: string | null;
  guide: string;
}

// '방문·전화' + '로', '방문' + '으로' (받침이 있고 ㄹ이 아니면 '으로')
function withRo(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 ? code % 28 : 0;
  return word + (batchim !== 0 && batchim !== 8 ? '으로' : '로');
}

const OFFLINE_ORDER = ['방문', '전화', '팩스', '이메일', '우편', '공문'];

export function buildReservation(
  facility: Pick<FacilityDetailRow, 'onlineReservation' | 'reservationUrl' | 'homepageUrl' | 'phone'>,
  applyMethods: string[],
): ReservationInfo {
  const contact = facility.phone ? ` 문의 전화: ${facility.phone}` : '';
  if (facility.onlineReservation) {
    return {
      online: true,
      url: facility.reservationUrl ?? facility.homepageUrl,
      guide: '공식 예약 사이트에서 인터넷으로 예약할 수 있습니다.',
    };
  }

  const offline = OFFLINE_ORDER.filter((method) => applyMethods.includes(method));
  const sentences: string[] = [];
  if (applyMethods.includes('인터넷')) {
    sentences.push('인터넷으로 신청할 수 있지만 예약 사이트 정보가 없습니다.');
  }
  if (offline.length > 0) {
    sentences.push(`${withRo(offline.join('·'))} 신청하세요.`);
  }
  if (applyMethods.includes('자유이용')) {
    sentences.push('예약 없이 자유롭게 이용할 수 있습니다.');
  }
  if (sentences.length === 0) {
    sentences.push(facility.phone ? '신청 방법 정보가 없습니다.' : '신청 방법 정보가 없습니다. 관리 기관에 문의하세요.');
  }
  return { online: false, url: null, guide: sentences.join(' ') + contact };
}

export async function getFacility(facilityId: number) {
  const facility = await findFacility(facilityId);
  if (!facility) throw notFound('시설을 찾을 수 없습니다.');
  const [sports, applyMethods, closedDays] = await Promise.all([
    findFacilitySports(facilityId),
    findApplyMethods(facilityId),
    findClosedDays(facilityId),
  ]);
  const { onlineReservation: _online, ...detail } = facility;
  return {
    ...detail,
    area: facility.area === null ? null : Number(facility.area),
    latitude: facility.latitude === null ? null : Number(facility.latitude),
    longitude: facility.longitude === null ? null : Number(facility.longitude),
    sports,
    applyMethods,
    closedDays,
    reservation: buildReservation(facility, applyMethods),
  };
}
