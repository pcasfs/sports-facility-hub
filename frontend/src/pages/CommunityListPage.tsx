import { type FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { CommunitySummary, Exercise, Page, Sido, Sigungu } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { Pagination } from '../components/Pagination';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { buildQuery, formatDate } from '../utils/format';

export function CommunityListPage() {
  const { token, member } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page') ?? '1') || 1;
  const sidoCode = searchParams.get('sidoCode') ?? '';
  const sigunguCode = searchParams.get('sigunguCode') ?? '';
  const exerciseId = searchParams.get('exerciseId') ?? '';
  const q = searchParams.get('q') ?? '';
  const sort = searchParams.get('sort') === 'members' ? 'members' : 'latest';
  const [keyword, setKeyword] = useState(q);

  const exercises = useFetch<Exercise[]>('/exercises');
  const sidoList = useFetch<Sido[]>('/regions/sido');
  const sigunguList = useFetch<Sigungu[]>(sidoCode ? `/regions/sido/${sidoCode}/sigungu` : null);
  const communities = useFetch<Page<CommunitySummary>>(
    `/communities${buildQuery({ page, sidoCode, sigunguCode, exerciseId, q, sort })}`,
  );

  // 필터를 바꾸면 1페이지부터 다시 본다.
  function update(next: Record<string, string>) {
    const merged = { sidoCode, sigunguCode, exerciseId, q, sort, page: '1', ...next };
    setSearchParams(buildQuery(merged).slice(1));
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    update({ q: keyword.trim() });
  }

  return (
    <div className="stack">
      <div className="page-title">
        <h1>커뮤니티</h1>
        {token && (
          <Link to="/communities/new" className="button primary">
            커뮤니티 만들기
          </Link>
        )}
      </div>

      <form className="toolbar" onSubmit={handleSearch}>
        <select
          aria-label="시도"
          value={sidoCode}
          onChange={(event) => update({ sidoCode: event.target.value, sigunguCode: '' })}
        >
          <option value="">전국</option>
          {sidoList.data?.map((sido) => (
            <option key={sido.sidoCode} value={sido.sidoCode}>{sido.sidoName}</option>
          ))}
        </select>
        <select
          aria-label="시군구"
          value={sigunguCode}
          disabled={!sidoCode}
          onChange={(event) => update({ sigunguCode: event.target.value })}
        >
          <option value="">시군구 전체</option>
          {sigunguList.data?.filter((sigungu) => String(sigungu.sidoCode) === sidoCode).map((sigungu) => (
            <option key={sigungu.sigunguCode} value={sigungu.sigunguCode}>{sigungu.sigunguName}</option>
          ))}
        </select>
        {member?.sidoCode != null && member.sigunguCode != null && (
          <button
            type="button"
            aria-pressed={sidoCode === String(member.sidoCode) && sigunguCode === String(member.sigunguCode)}
            onClick={() => update({ sidoCode: String(member.sidoCode), sigunguCode: String(member.sigunguCode) })}
          >
            내 동네
          </button>
        )}
        <select aria-label="운동 종목" value={exerciseId} onChange={(event) => update({ exerciseId: event.target.value })}>
          <option value="">전체 종목</option>
          {exercises.data?.map((exercise) => (
            <option key={exercise.exerciseId} value={exercise.exerciseId}>
              {exercise.exerciseName}
            </option>
          ))}
        </select>
        <select aria-label="정렬" value={sort} onChange={(event) => update({ sort: event.target.value })}>
          <option value="latest">최신순</option>
          <option value="members">회원 많은 순</option>
        </select>
        <input
          aria-label="커뮤니티 이름 검색"
          placeholder="커뮤니티 이름 검색"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          maxLength={50}
        />
        <button type="submit">검색</button>
      </form>

      {communities.loading && <Loading />}
      <ErrorText message={communities.error} />
      {communities.data && communities.data.items.length === 0 && (
        <p className="muted">조건에 맞는 커뮤니티가 없습니다.</p>
      )}
      <ul className="card-grid">
        {communities.data?.items.map((community) => (
          <li key={community.communityId} className="card community-card">
            <Link to={`/communities/${community.communityId}`} className="card-link">
              <span className="tag">{community.exerciseName}</span>
              <h2>{community.communityName}</h2>
              {community.description && <p className="clamp">{community.description}</p>}
              <p className="muted">
                {community.sigunguName ? `${community.sidoName} ${community.sigunguName} · ` : '지역 미설정 · '}회원 {community.memberCount}명 · {formatDate(community.createdAt)} 개설
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {communities.data && (
        <Pagination
          page={communities.data.page}
          totalPages={communities.data.totalPages}
          onChange={(next) => update({ page: String(next) })}
        />
      )}
    </div>
  );
}
