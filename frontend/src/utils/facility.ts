// 시설 정보 표시용 변환

export const DAY_NAMES: Record<number, string> = {
  1: '월',
  2: '화',
  3: '수',
  4: '목',
  5: '금',
  6: '토',
  7: '일',
  8: '공휴일',
};

// '06:00:00' → '06:00'
export function formatTime(value: string | null): string | null {
  return value ? value.slice(0, 5) : null;
}

export function formatHours(start: string | null, end: string | null): string | null {
  const from = formatTime(start);
  const to = formatTime(end);
  return from && to ? `${from} ~ ${to}` : null;
}

export function formatWon(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`;
}

// 무료 / 요금 문의(유료인데 미공개) / 6,000원 / 6,000원 ~ 130,000원
export function formatFee(fee: { isPaid: boolean; minFee: number | null; maxFee: number | null }): string {
  if (!fee.isPaid) return '무료';
  if (fee.minFee === null) return '유료 (요금 문의)';
  if (fee.maxFee === null || fee.maxFee === fee.minFee) return formatWon(fee.minFee);
  return `${formatWon(fee.minFee)} ~ ${formatWon(fee.maxFee)}`;
}

// 분 → '2시간', '1시간 30분', '30분'
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}분`;
  return rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`;
}

export function formatClosedDays(days: number[]): string {
  return days.length === 0 ? '정기 휴관일 없음' : days.map((day) => DAY_NAMES[day] ?? day).join(', ');
}

// 공공데이터의 URL이 http(s)일 때만 링크로 쓴다.
export function safeUrl(value: string | null): string | null {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

// 좌표가 있으면 그 위치, 없으면 주소 검색으로 카카오맵을 연다.
export function mapUrl(facility: {
  facilityName: string;
  roadAddress: string;
  latitude: number | null;
  longitude: number | null;
}): string {
  if (facility.latitude !== null && facility.longitude !== null) {
    return `https://map.kakao.com/link/map/${encodeURIComponent(facility.facilityName)},${facility.latitude},${facility.longitude}`;
  }
  return `https://map.kakao.com/?q=${encodeURIComponent(facility.roadAddress)}`;
}

// 상세 화면에 넣을 OpenStreetMap 임베드 주소. API 키 없이 쓸 수 있다. 좌표가 없으면 null
export function embedMapUrl(facility: { latitude: number | null; longitude: number | null }): string | null {
  const { latitude: lat, longitude: lng } = facility;
  if (lat === null || lng === null) return null;
  const delta = 0.004; // 시설 주변 수백 m 정도가 보이는 범위
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

// 검색 시간 선택지: 30분 단위. 끝 시각은 24:00까지
function halfHours(fromMinutes: number, toMinutes: number): string[] {
  const options: string[] = [];
  for (let minutes = fromMinutes; minutes <= toMinutes; minutes += 30) {
    options.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);
  }
  return options;
}

export const START_TIME_OPTIONS = halfHours(0, 23 * 60 + 30);
export const END_TIME_OPTIONS = halfHours(30, 24 * 60);

// 한국 시간 기준 오늘 요일 (1=월 ~ 7=일)
export function todayDayOfWeek(): number {
  const day = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCDay();
  return day === 0 ? 7 : day;
}

// 홈·메뉴의 종목 바로가기. 이름으로 Exercise_list의 번호를 찾는다.
export const POPULAR_SPORTS = [
  { name: '축구', icon: '⚽' },
  { name: '풋살', icon: '🥅' },
  { name: '테니스', icon: '🎾' },
  { name: '배드민턴', icon: '🏸' },
  { name: '농구', icon: '🏀' },
  { name: '수영', icon: '🏊' },
  { name: '야구', icon: '⚾' },
  { name: '탁구', icon: '🏓' },
];

// 종목 이름으로 검색 주소를 만든다. 종목 목록을 아직 못 불러왔으면 전체 검색
export function sportSearchPath(exercises: { exerciseId: number; exerciseName: string }[] | undefined, name: string): string {
  const exercise = exercises?.find((item) => item.exerciseName === name);
  return exercise ? `/facilities?exerciseId=${exercise.exerciseId}` : '/facilities';
}
