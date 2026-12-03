import { type FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Exercise, FacilitySummary, Page, Sido, Sigungu } from '../api/types';
import { Pagination } from '../components/Pagination';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import {
  DAY_NAMES,
  END_TIME_OPTIONS,
  START_TIME_OPTIONS,
  formatClosedDays,
  formatFee,
  formatHours,
} from '../utils/facility';
import { buildQuery } from '../utils/format';

// URL 쿼리와 같은 이름의 검색 조건. 빈 문자열은 '조건 없음'
const FILTER_KEYS = [
  'sidoCode',
  'sigunguCode',
  'exerciseId',
  'q',
  'paid',
  'online',
  'openDay',
  'hoursType',
  'from',
  'to',
] as const;
type Filters = Record<(typeof FILTER_KEYS)[number], string>;

function readFilters(searchParams: URLSearchParams): Filters {
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ''])) as Filters;
  if (!filters.hoursType) filters.hoursType = 'weekday';
  return filters;
}

export function FacilityListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page') ?? '1') || 1;
  const applied = readFilters(searchParams);
  const [draft, setDraft] = useState<Filters>(applied);
  // 뒤로 가기 등으로 URL이 바뀌면 입력 중인 조건도 URL에 맞춘다.
  const appliedKey = searchParams.toString();
  const [draftKey, setDraftKey] = useState(appliedKey);
  if (draftKey !== appliedKey) {
    setDraftKey(appliedKey);
    setDraft(applied);
  }

  const sidoList = useFetch<Sido[]>('/regions/sido');
  const sigunguList = useFetch<Sigungu[]>(draft.sidoCode ? `/regions/sido/${draft.sidoCode}/sigungu` : null);
  const exercises = useFetch<Exercise[]>('/exercises');
  // 시간 조건이 없으면 hoursType은 보내지 않는다.
  const hasTime = Boolean(applied.from || applied.to);
  const facilities = useFetch<Page<FacilitySummary>>(
    `/facilities${buildQuery({ ...applied, hoursType: hasTime ? applied.hoursType : '', page })}`,
  );

  function set<K extends keyof Filters>(key: K, value: string) {
    setDraft((previous) => ({ ...previous, [key]: value, ...(key === 'sidoCode' ? { sigunguCode: '' } : {}) }));
  }

  function apply(next: Filters, nextPage = 1) {
    const hasDraftTime = Boolean(next.from || next.to);
    setSearchParams(
      buildQuery({ ...next, q: next.q.trim(), hoursType: hasDraftTime ? next.hoursType : '', page: nextPage > 1 ? nextPage : '' }).slice(1),
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    apply(draft);
  }

  function handleReset() {
    const empty = readFilters(new URLSearchParams());
    setDraft(empty);
    setSearchParams('');
  }

  const timeError = draft.from && draft.to && draft.from >= draft.to ? '시작 시각은 끝 시각보다 빨라야 합니다.' : null;

  return (
    <div className="stack">
      <div className="page-title">
        <h1>시설 찾기</h1>
      </div>

      <form className="card filter-panel" onSubmit={handleSubmit}>
        <div className="filter-grid">
          <label>
            시/도
            <select value={draft.sidoCode} onChange={(event) => set('sidoCode', event.target.value)}>
              <option value="">전체</option>
              {sidoList.data?.map((sido) => (
                <option key={sido.sidoCode} value={sido.sidoCode}>
                  {sido.sidoName}
                </option>
              ))}
            </select>
          </label>
          <label>
            시/군/구
            <select
              value={draft.sigunguCode}
              disabled={!draft.sidoCode}
              onChange={(event) => set('sigunguCode', event.target.value)}
            >
              <option value="">전체</option>
              {draft.sidoCode &&
                sigunguList.data?.map((sigungu) => (
                  <option key={sigungu.sigunguCode} value={sigungu.sigunguCode}>
                    {sigungu.sigunguName}
                  </option>
                ))}
            </select>
          </label>
          <label>
            운동 종목
            <select value={draft.exerciseId} onChange={(event) => set('exerciseId', event.target.value)}>
              <option value="">전체</option>
              {exercises.data?.map((exercise) => (
                <option key={exercise.exerciseId} value={exercise.exerciseId}>
                  {exercise.exerciseName}
                </option>
              ))}
              <option value="none">기타 (종목 미지정)</option>
            </select>
          </label>
          <label>
            사용료
            <select value={draft.paid} onChange={(event) => set('paid', event.target.value)}>
              <option value="">전체</option>
              <option value="free">무료</option>
              <option value="paid">유료</option>
            </select>
          </label>
          <label>
            예약 방식
            <select value={draft.online} onChange={(event) => set('online', event.target.value)}>
              <option value="">전체</option>
              <option value="true">인터넷 예약 가능</option>
            </select>
          </label>
          <label>
            이용 요일 (휴관일 제외)
            <select value={draft.openDay} onChange={(event) => set('openDay', event.target.value)}>
              <option value="">전체</option>
              {Object.entries(DAY_NAMES).map(([day, name]) => (
                <option key={day} value={day}>
                  {name}
                  {day === '8' ? '' : '요일'}에 여는 시설
                </option>
              ))}
              <option value="everyday">정기 휴관일 없는 시설</option>
            </select>
          </label>
          <div className="field">
            <span>이용 시간</span>
            <div className="inline-fields">
              <select aria-label="평일 또는 주말" value={draft.hoursType} onChange={(event) => set('hoursType', event.target.value)}>
                <option value="weekday">평일</option>
                <option value="weekend">주말</option>
              </select>
              <select aria-label="시작 시각" value={draft.from} onChange={(event) => set('from', event.target.value)}>
                <option value="">부터</option>
                {START_TIME_OPTIONS.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              <select aria-label="끝 시각" value={draft.to} onChange={(event) => set('to', event.target.value)}>
                <option value="">까지</option>
                {END_TIME_OPTIONS.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="inline-fields">
          <input
            aria-label="시설 이름 검색"
            placeholder="시설 이름 검색"
            value={draft.q}
            maxLength={50}
            onChange={(event) => set('q', event.target.value)}
          />
          <button type="submit" className="primary" disabled={Boolean(timeError)}>
            검색
          </button>
          <button type="button" onClick={handleReset}>
            초기화
          </button>
        </div>
        <ErrorText message={timeError} />
      </form>

      {facilities.loading && <Loading />}
      <ErrorText message={facilities.error} />
      {facilities.data && (
        <p className="muted">
          검색 결과 <strong>{facilities.data.total.toLocaleString('ko-KR')}</strong>곳
        </p>
      )}
      {facilities.data && facilities.data.items.length === 0 && <p className="muted">조건에 맞는 시설이 없습니다.</p>}

      <ul className="facility-list">
        {facilities.data?.items.map((facility) => (
          <FacilityItem key={facility.facilityId} facility={facility} />
        ))}
      </ul>

      {facilities.data && (
        <Pagination
          page={facilities.data.page}
          totalPages={facilities.data.totalPages}
          onChange={(next) => apply(applied, next)}
        />
      )}
    </div>
  );
}

function FacilityItem({ facility }: { facility: FacilitySummary }) {
  const weekday = formatHours(facility.weekdayStartTime, facility.weekdayEndTime);
  const weekend = formatHours(facility.weekendStartTime, facility.weekendEndTime);
  return (
    <li className="card facility-item">
      <Link to={`/facilities/${facility.facilityId}`} className="card-link">
        <div className="tag-row">
          {facility.sports.map((sport) => (
            <span key={sport} className="tag">
              {sport}
            </span>
          ))}
          {facility.onlineReservation && <span className="tag tag-accent">인터넷 예약</span>}
        </div>
        <h2>{facility.facilityName}</h2>
        {/* 주소에 시도·시군구가 들어 있어 주소만 보여준다. */}
        <p className="muted">{facility.roadAddress}</p>
        <dl className="facility-meta">
          <div>
            <dt>사용료</dt>
            <dd>{formatFee(facility)}</dd>
          </div>
          <div>
            <dt>평일</dt>
            <dd>{weekday ?? '-'}</dd>
          </div>
          <div>
            <dt>주말</dt>
            <dd>{weekend ?? '-'}</dd>
          </div>
          <div>
            <dt>휴관</dt>
            <dd>{formatClosedDays(facility.closedDays)}</dd>
          </div>
        </dl>
      </Link>
    </li>
  );
}
