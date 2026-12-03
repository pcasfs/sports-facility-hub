import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import { likeContains } from '../utils/validation.js';

export interface FacilitySummary {
  facilityId: number;
  facilityName: string;
  sidoName: string;
  sigunguName: string;
  roadAddress: string;
  isPaid: boolean;
  minFee: number | null;
  maxFee: number | null;
  weekdayStartTime: string | null;
  weekdayEndTime: string | null;
  weekendStartTime: string | null;
  weekendEndTime: string | null;
  sports: string[];
  closedDays: number[];
  onlineReservation: boolean;
}

export interface FacilityDetailRow {
  facilityId: number;
  facilityName: string;
  phone: string | null;
  imageUrl: string | null;
  area: string | null;
  capacity: number | null;
  homepageUrl: string | null;
  reservationUrl: string | null;
  amenities: string | null;
  // 휴관일 원문 (명절·격주 등 Closed_day에 담지 못한 내용 포함, 표시용)
  closedDayNote: string | null;
  roadAddress: string;
  latitude: string | null;
  longitude: string | null;
  sigunguCode: number;
  sigunguName: string;
  sidoCode: number;
  sidoName: string;
  isPaid: boolean;
  baseUsageMin: number | null;
  minFee: number | null;
  maxFee: number | null;
  overtimeUnitMin: number | null;
  overtimeFee: number | null;
  weekdayStartTime: string | null;
  weekdayEndTime: string | null;
  weekendStartTime: string | null;
  weekendEndTime: string | null;
  onlineReservation: boolean;
}

export interface FacilityFilter {
  sidoCode: number | null;
  sigunguCode: number | null;
  // 'none': 종목을 특정할 수 없는 시설(체육관·다목적경기장 등)만
  exerciseId: number | 'none' | null;
  keyword: string | null;
  paid: boolean | null;
  // true면 인터넷 예약이 가능한 시설만
  online: boolean;
  // 1=월 ~ 7=일, 8=공휴일: 그 날 휴관하지 않는 시설. 'everyday': 정기 휴관일이 없는 시설
  openDay: number | 'everyday' | null;
  // 이 시간대를 모두 운영하는 시설 ('HH:MM:SS')
  hours: { type: 'weekday' | 'weekend'; from: string | null; to: string | null } | null;
  limit: number;
  offset: number;
}

// 인터넷 예약 가능: 예약 URL이 있거나, 신청방법에 '인터넷'이 있고 홈페이지 주소가 있는 시설
const onlineReservationSql = `(
  f.reservation_url IS NOT NULL
  OR (f.homepage_url IS NOT NULL
      AND EXISTS (SELECT 1 FROM Facility_apply a WHERE a.facility_id = f.facility_id AND a.apply_method = '인터넷'))
)`;

const baseFrom = `
  FROM Facility f
  JOIN Location l ON l.facility_id = f.facility_id
  JOIN sigungu sg ON sg.sigungu_code = l.sigungu_code
  JOIN sido s ON s.sido_code = sg.sido_code
  JOIN Fee_detail fd ON fd.facility_id = f.facility_id
  LEFT JOIN Operating_hours oh ON oh.facility_id = f.facility_id`;

const hoursColumns = `
  oh.weekday_start_time AS weekdayStartTime, oh.weekday_end_time AS weekdayEndTime,
  oh.weekend_start_time AS weekendStartTime, oh.weekend_end_time AS weekendEndTime`;

function buildWhere(filter: FacilityFilter): { where: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filter.sigunguCode !== null) {
    conditions.push('l.sigungu_code = ?');
    params.push(filter.sigunguCode);
  } else if (filter.sidoCode !== null) {
    conditions.push('sg.sido_code = ?');
    params.push(filter.sidoCode);
  }
  if (filter.exerciseId === 'none') {
    conditions.push('NOT EXISTS (SELECT 1 FROM Facility_sport fs WHERE fs.facility_id = f.facility_id)');
  } else if (filter.exerciseId !== null) {
    conditions.push('EXISTS (SELECT 1 FROM Facility_sport fs WHERE fs.facility_id = f.facility_id AND fs.exercise_id = ?)');
    params.push(filter.exerciseId);
  }
  if (filter.keyword !== null) {
    conditions.push('f.facility_name LIKE ?');
    params.push(likeContains(filter.keyword));
  }
  if (filter.paid !== null) {
    conditions.push('fd.is_paid = ?');
    params.push(filter.paid);
  }
  if (filter.online) {
    conditions.push(onlineReservationSql);
  }
  if (filter.openDay === 'everyday') {
    conditions.push('NOT EXISTS (SELECT 1 FROM Closed_day c WHERE c.facility_id = f.facility_id)');
  } else if (filter.openDay !== null) {
    conditions.push('NOT EXISTS (SELECT 1 FROM Closed_day c WHERE c.facility_id = f.facility_id AND c.day_of_week = ?)');
    params.push(filter.openDay);
  }
  if (filter.hours) {
    // 컬럼명은 'weekday' | 'weekend' 두 값 중 하나에서만 만든다.
    const start = `oh.${filter.hours.type}_start_time`;
    const end = `oh.${filter.hours.type}_end_time`;
    if (filter.hours.from !== null) {
      conditions.push(`${start} <= ? AND ${end} > ?`);
      params.push(filter.hours.from, filter.hours.from);
    }
    if (filter.hours.to !== null) {
      conditions.push(`${start} < ? AND ${end} >= ?`);
      params.push(filter.hours.to, filter.hours.to);
    }
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

const splitList = (value: unknown): string[] => (typeof value === 'string' && value !== '' ? value.split(',') : []);

export async function findFacilities(filter: FacilityFilter): Promise<{ items: FacilitySummary[]; total: number }> {
  const { where, params } = buildWhere(filter);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT f.facility_id AS facilityId, f.facility_name AS facilityName,
            s.sido_name AS sidoName, sg.sigungu_name AS sigunguName, l.road_address AS roadAddress,
            fd.is_paid AS isPaid, fd.min_fee AS minFee, fd.max_fee AS maxFee, ${hoursColumns},
            (SELECT GROUP_CONCAT(e.exercise_name ORDER BY e.exercise_name SEPARATOR ',')
               FROM Facility_sport fs JOIN Exercise_list e ON e.exercise_id = fs.exercise_id
              WHERE fs.facility_id = f.facility_id) AS sports,
            (SELECT GROUP_CONCAT(c.day_of_week ORDER BY c.day_of_week SEPARATOR ',')
               FROM Closed_day c WHERE c.facility_id = f.facility_id) AS closedDays,
            ${onlineReservationSql} AS onlineReservation
     ${baseFrom}
     ${where}
     ORDER BY s.sido_code, sg.sigungu_name, f.facility_name, f.facility_id
     LIMIT ? OFFSET ?`,
    [...params, filter.limit, filter.offset],
  );
  const [countRows] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total ${baseFrom} ${where}`, params);

  const items = rows.map((row) => ({
    ...(row as FacilitySummary),
    isPaid: Boolean(row.isPaid),
    onlineReservation: Boolean(row.onlineReservation),
    sports: splitList(row.sports),
    closedDays: splitList(row.closedDays).map(Number),
  }));
  return { items, total: Number(countRows[0]?.total ?? 0) };
}

export async function findFacility(facilityId: number): Promise<FacilityDetailRow | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT f.facility_id AS facilityId, f.facility_name AS facilityName, f.phone, f.image_url AS imageUrl,
            f.area, f.capacity, f.homepage_url AS homepageUrl, f.reservation_url AS reservationUrl, f.amenities,
            f.closed_day_note AS closedDayNote,
            l.road_address AS roadAddress, l.latitude, l.longitude,
            sg.sigungu_code AS sigunguCode, sg.sigungu_name AS sigunguName, s.sido_code AS sidoCode, s.sido_name AS sidoName,
            fd.is_paid AS isPaid, fd.base_usage_min AS baseUsageMin, fd.min_fee AS minFee, fd.max_fee AS maxFee,
            fd.overtime_unit_min AS overtimeUnitMin, fd.overtime_fee AS overtimeFee, ${hoursColumns},
            ${onlineReservationSql} AS onlineReservation
     ${baseFrom}
     WHERE f.facility_id = ?`,
    [facilityId],
  );
  const row = rows[0];
  if (!row) return undefined;
  return { ...(row as FacilityDetailRow), isPaid: Boolean(row.isPaid), onlineReservation: Boolean(row.onlineReservation) };
}

export async function findFacilitySports(facilityId: number): Promise<{ exerciseId: number; exerciseName: string }[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT e.exercise_id AS exerciseId, e.exercise_name AS exerciseName
     FROM Facility_sport fs JOIN Exercise_list e ON e.exercise_id = fs.exercise_id
     WHERE fs.facility_id = ? ORDER BY e.exercise_name`,
    [facilityId],
  );
  return rows as { exerciseId: number; exerciseName: string }[];
}

export async function findApplyMethods(facilityId: number): Promise<string[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT apply_method AS applyMethod FROM Facility_apply WHERE facility_id = ? ORDER BY apply_method',
    [facilityId],
  );
  return rows.map((row) => row.applyMethod as string);
}

export async function findClosedDays(facilityId: number): Promise<number[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT day_of_week AS dayOfWeek FROM Closed_day WHERE facility_id = ? ORDER BY day_of_week',
    [facilityId],
  );
  return rows.map((row) => Number(row.dayOfWeek));
}

export interface FacilityStats {
  total: number;
  bySido: { sidoCode: number; sidoName: string; count: number }[];
  bySport: { exerciseId: number; exerciseName: string; count: number }[];
  // 종목을 특정할 수 없는 시설 수 (홈 화면의 '기타')
  noSport: number;
}

// 홈 화면용 집계: 전체 시설 수, 시도별·종목별 시설 수
export async function countFacilities(): Promise<FacilityStats> {
  const [totalRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM Facility');
  const [noSportRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM Facility f
     WHERE NOT EXISTS (SELECT 1 FROM Facility_sport fs WHERE fs.facility_id = f.facility_id)`,
  );
  const [sidoRows] = await pool.query<RowDataPacket[]>(
    `SELECT s.sido_code AS sidoCode, s.sido_name AS sidoName, COUNT(*) AS count
     FROM Location l
     JOIN sigungu sg ON sg.sigungu_code = l.sigungu_code
     JOIN sido s ON s.sido_code = sg.sido_code
     GROUP BY s.sido_code, s.sido_name
     ORDER BY s.sido_code`,
  );
  const [sportRows] = await pool.query<RowDataPacket[]>(
    `SELECT e.exercise_id AS exerciseId, e.exercise_name AS exerciseName, COUNT(*) AS count
     FROM Facility_sport fs JOIN Exercise_list e ON e.exercise_id = fs.exercise_id
     GROUP BY e.exercise_id, e.exercise_name
     ORDER BY count DESC, e.exercise_name`,
  );
  const toNumber = <T extends { count: unknown }>(row: T) => ({ ...row, count: Number(row.count) });
  return {
    total: Number(totalRows[0]?.total ?? 0),
    bySido: sidoRows.map((row) => toNumber(row as FacilityStats['bySido'][number])),
    bySport: sportRows.map((row) => toNumber(row as FacilityStats['bySport'][number])),
    noSport: Number(noSportRows[0]?.total ?? 0),
  };
}
