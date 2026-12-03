import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type {
  CommunitySummary,
  Exercise,
  FacilityStats,
  FacilitySummary,
  MemberProfile,
  Page,
  Sido,
  Sigungu,
} from '../api/types';
import { useAuth } from '../auth/auth-context';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { DAY_NAMES, POPULAR_SPORTS, formatFee, sportSearchPath, todayDayOfWeek } from '../utils/facility';
import { buildQuery } from '../utils/format';

// 타일에는 시도 이름을 줄여서 보여준다. (전남광주통합특별시 → 전남광주)
const SIDO_SHORT_NAMES: Record<string, string> = {
  서울특별시: '서울',
  부산광역시: '부산',
  대구광역시: '대구',
  인천광역시: '인천',
  대전광역시: '대전',
  울산광역시: '울산',
  세종특별자치시: '세종',
  경기도: '경기',
  충청북도: '충북',
  충청남도: '충남',
  경상북도: '경북',
  경상남도: '경남',
  제주특별자치도: '제주',
  강원특별자치도: '강원',
  전북특별자치도: '전북',
  전남광주통합특별시: '전남광주',
};
const shortSidoName = (name: string) => SIDO_SHORT_NAMES[name] ?? name;

const count = (value: number | undefined) => (value === undefined ? '' : `${value.toLocaleString('ko-KR')}곳`);

export function HomePage() {
  const exercises = useFetch<Exercise[]>('/exercises');
  const stats = useFetch<FacilityStats>('/facilities/stats');
  const today = todayDayOfWeek();

  // 가운데 원 둘레의 바로가기
  const quickPaths = [
    { key: 'free', title: '무료 시설', text: '사용료 없이 이용', to: '/facilities?paid=free' },
    {
      key: 'today',
      title: '오늘 여는 시설',
      text: `오늘(${DAY_NAMES[today]}) 쉬지 않는 곳`,
      to: `/facilities?openDay=${today}`,
    },
    { key: 'online', title: '인터넷 예약', text: '공식 사이트 바로 예약', to: '/facilities?online=true' },
    {
      key: 'evening',
      title: '퇴근 후 운동',
      text: '평일 19~21시 운영',
      to: '/facilities?hoursType=weekday&from=19:00&to=21:00',
    },
  ];
  const sportCount = (name: string) => stats.data?.bySport.find((item) => item.exerciseName === name)?.count;

  return (
    <div className="home">
      {/* 1. 히어로: 화면 끝까지 배경 */}
      <section className="home-band home-band-hero" aria-label="시설 찾기 바로가기">
        <div className="home-container home-hero">
          <div className="orbit">
            <div className="orbit-ring" aria-hidden="true" />
            <Link to="/facilities" className="orbit-center">
              <span className="orbit-center-sub">전국 공공 체육시설 {count(stats.data?.total)}</span>
              <span className="orbit-center-title">체육시설 찾기</span>
              <span className="orbit-center-button">검색하기 ›</span>
            </Link>
            {quickPaths.map((path) => (
              <Link key={path.key} to={path.to} className={`orbit-item orbit-${path.key}`}>
                <span className="orbit-icon" aria-hidden="true">
                  <QuickIcon kind={path.key} />
                </span>
                <strong>{path.title}</strong>
                <span className="orbit-text">{path.text}</span>
              </Link>
            ))}
          </div>

          <div className="sport-panel">
            <h2 className="sport-panel-title">운동 종목별 찾기</h2>
            <ul className="sport-grid">
              {POPULAR_SPORTS.map((sport) => (
                <li key={sport.name}>
                  <Link to={sportSearchPath(exercises.data, sport.name)}>
                    <span className="sport-icon" aria-hidden="true">
                      {sport.icon}
                    </span>
                    {sport.name}
                    <span className="sport-count">{count(sportCount(sport.name))}</span>
                  </Link>
                </li>
              ))}
              {/* 체육관·다목적경기장처럼 종목을 특정할 수 없는 시설 */}
              <li>
                <Link to="/facilities?exerciseId=none" title="종목을 특정할 수 없는 시설 (체육관·다목적경기장 등)">
                  <span className="sport-icon" aria-hidden="true">
                    🏟️
                  </span>
                  기타
                  <span className="sport-count">{count(stats.data?.noSport)}</span>
                </Link>
              </li>
            </ul>
            <Link to="/facilities" className="sport-panel-more">
              전체 종목 보기 ›
            </Link>
          </div>
        </div>
      </section>

      {/* 2. 지역별로 찾기 */}
      <section className="home-band">
        <div className="home-container">
          <div className="section-head">
            <h2>지역별로 찾기</h2>
            <p className="muted">시/도를 누르면 그 지역 시설을 바로 볼 수 있어요.</p>
          </div>
          <ul className="sido-grid">
            {stats.data?.bySido.map((sido) => (
              <li key={sido.sidoCode}>
                <Link to={`/facilities?sidoCode=${sido.sidoCode}`} title={sido.sidoName} aria-label={`${sido.sidoName} ${count(sido.count)}`}>
                  <span className="sido-name">{shortSidoName(sido.sidoName)}</span>
                  <span className="sido-count">{count(sido.count)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {stats.loading && <Loading />}
          <ErrorText message={stats.error} />
          <RegionSearch exercises={exercises.data ?? []} />
        </div>
      </section>

      {/* 3. 추천 시설 · 인기 커뮤니티 */}
      <section className="home-band home-band-muted">
        <div className="home-container home-panels">
          <RecommendPanel />
          <PopularCommunities />
        </div>
      </section>

      {/* 4. 이용 안내 */}
      <section className="home-band">
        <div className="home-container">
          <div className="section-head">
            <h2>이렇게 이용하세요</h2>
          </div>
          <ol className="steps">
            <li>
              <span className="step-number">1</span>
              <strong>시설 검색</strong>
              <span className="muted">지역·종목·요일·시간·요금으로 원하는 시설을 찾아요.</span>
            </li>
            <li>
              <span className="step-number">2</span>
              <strong>정보 확인</strong>
              <span className="muted">운영시간, 휴관일, 사용료, 부대시설, 연락처를 한눈에 봐요.</span>
            </li>
            <li>
              <span className="step-number">3</span>
              <strong>예약·신청</strong>
              <span className="muted">공식 예약 사이트로 이동하거나 안내된 방법으로 신청해요.</span>
            </li>
            <li>
              <span className="step-number">4</span>
              <strong>함께 운동</strong>
              <span className="muted">같은 종목 커뮤니티에서 함께 운동할 사람을 만나요.</span>
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}

function QuickIcon({ kind }: { kind: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (kind) {
    case 'free': // 동전
      return (
        <svg viewBox="0 0 24 24" width="30" height="30">
          <circle cx="12" cy="12" r="8" {...common} />
          <path d="M9 9.5c.5-1 1.6-1.5 3-1.5 1.7 0 3 .9 3 2s-1.3 1.7-3 2-3 .9-3 2 1.3 2 3 2c1.4 0 2.5-.5 3-1.5M12 6.5v11" {...common} />
        </svg>
      );
    case 'today': // 달력
      return (
        <svg viewBox="0 0 24 24" width="30" height="30">
          <rect x="4" y="5" width="16" height="15" rx="2" {...common} />
          <path d="M4 10h16M9 3v4M15 3v4M9 14.5l2 2 4-4" {...common} />
        </svg>
      );
    case 'online': // 모니터와 체크
      return (
        <svg viewBox="0 0 24 24" width="30" height="30">
          <rect x="3" y="4" width="18" height="12" rx="2" {...common} />
          <path d="M8 20h8M12 16v4M9 10l2 2 4-4" {...common} />
        </svg>
      );
    default: // 달
      return (
        <svg viewBox="0 0 24 24" width="30" height="30">
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" {...common} />
        </svg>
      );
  }
}

// 지역·종목 빠른 검색
function RegionSearch({ exercises }: { exercises: Exercise[] }) {
  const navigate = useNavigate();
  const [sidoCode, setSidoCode] = useState('');
  const [sigunguCode, setSigunguCode] = useState('');
  const [exerciseId, setExerciseId] = useState('');
  const sidoList = useFetch<Sido[]>('/regions/sido');
  const sigunguList = useFetch<Sigungu[]>(sidoCode ? `/regions/sido/${sidoCode}/sigungu` : null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    navigate(`/facilities${buildQuery({ sidoCode, sigunguCode, exerciseId })}`);
  }

  return (
    <form className="region-search" onSubmit={handleSubmit}>
      <strong className="region-search-label">시/군/구·종목까지 골라 찾기</strong>
      <select
        aria-label="시/도"
        value={sidoCode}
        onChange={(event) => {
          setSidoCode(event.target.value);
          setSigunguCode('');
        }}
      >
        <option value="">시/도 전체</option>
        {sidoList.data?.map((sido) => (
          <option key={sido.sidoCode} value={sido.sidoCode}>
            {sido.sidoName}
          </option>
        ))}
      </select>
      <select
        aria-label="시/군/구"
        value={sigunguCode}
        disabled={!sidoCode}
        onChange={(event) => setSigunguCode(event.target.value)}
      >
        <option value="">시/군/구 전체</option>
        {sidoCode &&
          sigunguList.data?.map((sigungu) => (
            <option key={sigungu.sigunguCode} value={sigungu.sigunguCode}>
              {sigungu.sigunguName}
            </option>
          ))}
      </select>
      <select aria-label="운동 종목" value={exerciseId} onChange={(event) => setExerciseId(event.target.value)}>
        <option value="">종목 전체</option>
        {exercises.map((exercise) => (
          <option key={exercise.exerciseId} value={exercise.exerciseId}>
            {exercise.exerciseName}
          </option>
        ))}
        <option value="none">기타 (종목 미지정)</option>
      </select>
      <button type="submit" className="primary">
        검색
      </button>
    </form>
  );
}

// 회원의 거주 시군구 + 관심 종목으로 시설 추천
function RecommendPanel() {
  const { token, member } = useAuth();

  return (
    <section className="card home-panel">
      <div className="home-panel-head">
        <h2>내 동네 추천 시설</h2>
      </div>
      {!token && (
        <div className="home-panel-empty">
          <p className="muted">로그인하면 거주지와 관심 종목에 맞는 시설을 추천해 드려요.</p>
          <Link to="/login" className="button primary">
            로그인
          </Link>
        </div>
      )}
      {token && !member && <Loading />}
      {member && <Recommendations member={member} />}
    </section>
  );
}

function Recommendations({ member }: { member: MemberProfile }) {
  const favorites = member.favorExercises;
  const [selectedId, setSelectedId] = useState<number | null>(favorites[0]?.exerciseId ?? null);
  const exerciseId = favorites.some((item) => item.exerciseId === selectedId) ? selectedId : (favorites[0]?.exerciseId ?? null);
  const hasCondition = member.sigunguCode !== null || exerciseId !== null;

  // 시군구에 맞는 시설이 없으면 같은 시도로 넓혀서 찾는다.
  const narrowQuery = { sigunguCode: member.sigunguCode, exerciseId };
  const narrow = useFetch<Page<FacilitySummary>>(hasCondition ? `/facilities${buildQuery(narrowQuery)}` : null);
  const widen = narrow.data?.total === 0 && member.sigunguCode !== null && member.sidoCode !== null;
  const wideQuery = { sidoCode: member.sidoCode, exerciseId };
  const wide = useFetch<Page<FacilitySummary>>(widen ? `/facilities${buildQuery(wideQuery)}` : null);

  if (!hasCondition) {
    return (
      <div className="home-panel-empty">
        <p className="muted">마이페이지에서 거주지나 관심 종목을 등록하면 맞춤 시설을 보여드려요.</p>
        <Link to="/me" className="button">
          마이페이지로
        </Link>
      </div>
    );
  }

  const result = widen ? wide : narrow;
  const query = widen ? wideQuery : narrowQuery;
  const areaName = widen ? member.sidoName : (member.sigunguName ?? '전국');

  return (
    <>
      {favorites.length > 1 && (
        <div className="chip-group" role="group" aria-label="관심 종목">
          {favorites.map((item) => (
            <button
              key={item.exerciseId}
              type="button"
              className={item.exerciseId === exerciseId ? 'chip checked' : 'chip'}
              aria-pressed={item.exerciseId === exerciseId}
              onClick={() => setSelectedId(item.exerciseId)}
            >
              {item.exerciseName}
            </button>
          ))}
        </div>
      )}
      <p className="muted">
        {areaName}
        {exerciseId !== null && ` · ${favorites.find((item) => item.exerciseId === exerciseId)?.exerciseName}`}
        {widen && ' (거주 시군구에 시설이 없어 시/도 전체에서 찾았어요)'}
      </p>
      {result.loading && <Loading />}
      <ErrorText message={result.error} />
      {result.data && result.data.items.length === 0 && <p className="muted">조건에 맞는 시설이 없습니다.</p>}
      <ul className="home-list">
        {result.data?.items.slice(0, 4).map((facility) => (
          <li key={facility.facilityId}>
            <Link to={`/facilities/${facility.facilityId}`}>{facility.facilityName}</Link>
            <span className="muted">
              {facility.sigunguName} · {formatFee(facility)}
            </span>
          </li>
        ))}
      </ul>
      {result.data && result.data.total > 4 && (
        <Link to={`/facilities${buildQuery(query)}`} className="home-panel-more">
          {result.data.total.toLocaleString('ko-KR')}곳 모두 보기 ›
        </Link>
      )}
    </>
  );
}

function PopularCommunities() {
  const { member, ready } = useAuth();
  const communities = useFetch<CommunitySummary[]>(ready ? '/communities/recommended' : null);
  return (
    <section className="card home-panel">
      <div className="home-panel-head">
        <h2>{member?.sigunguName ? '내 지역 인기 커뮤니티' : '인기 커뮤니티'}</h2>
        <Link to="/communities" className="home-panel-more">
          전체 보기 ›
        </Link>
      </div>
      {communities.loading && <Loading />}
      <ErrorText message={communities.error} />
      {communities.data && communities.data.length === 0 && <p className="muted">아직 커뮤니티가 없습니다.</p>}
      <ul className="home-list">
        {communities.data?.map((community) => (
          <li key={community.communityId}>
            <span>
              <span className="tag">{community.exerciseName}</span>{' '}
              <Link to={`/communities/${community.communityId}`}>{community.communityName}</Link>
            </span>
            <span className="muted">{community.sigunguName ?? '지역 미설정'} · 회원 {community.memberCount}명</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
