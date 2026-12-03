import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { FacilityDetail } from '../api/types';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { FacilityMap } from '../components/FacilityMap';
import {
  formatClosedDays,
  formatFee,
  formatHours,
  formatMinutes,
  formatWon,
  mapUrl,
  safeUrl,
} from '../utils/facility';

// 값이 없으면 '-'로 표시한다.
function Value({ children }: { children: ReactNode }) {
  return children === null || children === undefined || children === '' ? <span className="muted">-</span> : <>{children}</>;
}

// 휴관일 원문이 요일·공휴일·연중무휴만으로 되어 있으면 Closed_day로 이미 다 표현된 것이라 true.
// 예: '법정 공휴일', '매주 월요일', '일+공휴일' → true / '설 연휴+추석 연휴', '두번째+네번째 월요일' → false
function isCoveredByClosedDays(note: string): boolean {
  return note.replace(/매주|법정|대체|공휴일|연중무휴|휴관|휴무|요일|및|[월화수목금토일]|[+,·/\s]/g, '') === '';
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function FacilityDetailPage() {
  const { facilityId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const facility = useFetch<FacilityDetail>(`/facilities/${facilityId}`);

  if (facility.loading && !facility.data) return <Loading />;
  if (facility.error || !facility.data) {
    return (
      <div className="stack">
        <ErrorText message={facility.error ?? '시설을 찾을 수 없습니다.'} />
        <Link to="/facilities">시설 목록으로</Link>
      </div>
    );
  }
  const detail = facility.data;
  const reservationUrl = safeUrl(detail.reservation.url);
  const homepageUrl = safeUrl(detail.homepageUrl);
  const introUrl = safeUrl(detail.imageUrl);
  // 종목을 정할 수 없는 시설(체육관 등)은 홈 화면 분류처럼 '기타'로 보여준다.
  const sportNames = detail.sports.length > 0 ? detail.sports.map((sport) => sport.exerciseName) : ['기타'];

  const feeNotes: string[] = [];
  if (detail.baseUsageMin !== null) feeNotes.push(`기준 ${formatMinutes(detail.baseUsageMin)}`);
  if (detail.overtimeFee !== null) {
    const unit = detail.overtimeUnitMin !== null ? `${formatMinutes(detail.overtimeUnitMin)}당 ` : '';
    feeNotes.push(`초과 ${unit}${formatWon(detail.overtimeFee)}`);
  }

  return (
    <div className="stack">
      <p>
        {/* 검색 조건을 유지하려고 뒤로 가기를 쓴다. 주소로 바로 들어온 경우엔 목록으로 이동 */}
        <button
          type="button"
          className="link-button"
          onClick={() => (location.key === 'default' ? navigate('/facilities') : navigate(-1))}
        >
          ← 목록으로
        </button>
      </p>

      <section className="card">
        <div className="tag-row">
          {sportNames.map((name) => (
            <span key={name} className="tag">
              {name}
            </span>
          ))}
        </div>
        <h1>{detail.facilityName}</h1>
        <p className="muted">{detail.roadAddress}</p>
      </section>

      <section className="card">
        <div className="map-header">
          <h2>위치</h2>
          <ExternalLink href={mapUrl(detail)}>카카오맵에서 크게 보기</ExternalLink>
        </div>
        {detail.latitude !== null && detail.longitude !== null ? (
          <FacilityMap name={detail.facilityName} latitude={detail.latitude} longitude={detail.longitude} />
        ) : (
          <p className="map-empty muted">좌표 정보가 없어 지도를 표시할 수 없습니다. 위 링크에서 주소로 검색해 보세요.</p>
        )}
      </section>

      <section className={detail.reservation.online ? 'card reservation online' : 'card reservation'}>
        <h2>예약 안내</h2>
        <p>{detail.reservation.guide}</p>
        {detail.reservation.online && reservationUrl && (
          <div className="actions">
            <a href={reservationUrl} target="_blank" rel="noopener noreferrer" className="button primary">
              공식 예약 사이트로 이동
            </a>
          </div>
        )}
      </section>

      <section className="card">
        <h2>시설 정보</h2>
        <dl className="info-list">
          <dt>위치</dt>
          <dd>
            {detail.roadAddress}
            <br />
            <span className="muted">
              {detail.sidoName} {detail.sigunguName}
            </span>
          </dd>

          <dt>운영시간</dt>
          <dd>
            평일 <Value>{formatHours(detail.weekdayStartTime, detail.weekdayEndTime)}</Value>
            <br />
            주말 <Value>{formatHours(detail.weekendStartTime, detail.weekendEndTime)}</Value>
          </dd>

          <dt>휴관일</dt>
          <dd>
            {formatClosedDays(detail.closedDays)}
            {/* 원문에는 Closed_day에 담지 못한 명절·격주 휴관도 들어 있다.
                원문이 위 값과 같은 뜻이면 숨기고, 원문이 없으면 안내만 보여준다. */}
            {detail.closedDayNote ? (
              !isCoveredByClosedDays(detail.closedDayNote) && (
                <>
                  <br />
                  <span className="muted">({detail.closedDayNote})</span>
                </>
              )
            ) : (
              <>
                <br />
                <span className="hint">명절·격주 휴관 등은 시설에 문의하세요.</span>
              </>
            )}
          </dd>

          <dt>사용료</dt>
          <dd>
            {formatFee(detail)}
            {feeNotes.length > 0 && <span className="muted"> ({feeNotes.join(', ')})</span>}
          </dd>

          <dt>수용 인원</dt>
          <dd>
            <Value>{detail.capacity !== null ? `${detail.capacity.toLocaleString('ko-KR')}명` : null}</Value>
          </dd>

          <dt>면적</dt>
          <dd>
            <Value>{detail.area !== null ? `${detail.area.toLocaleString('ko-KR')}㎡` : null}</Value>
          </dd>

          <dt>부대시설</dt>
          <dd>
            <Value>{detail.amenities}</Value>
          </dd>

          <dt>연락처</dt>
          <dd>
            <Value>{detail.phone && <a href={`tel:${detail.phone.replace(/[^\d+]/g, '')}`}>{detail.phone}</a>}</Value>
          </dd>

          <dt>신청방법</dt>
          <dd>
            <Value>{detail.applyMethods.join(', ')}</Value>
          </dd>

          <dt>운동 종목</dt>
          <dd>
            {sportNames.join(', ')}
          </dd>

          <dt>홈페이지</dt>
          <dd className="break">
            <Value>{homepageUrl && <ExternalLink href={homepageUrl}>{homepageUrl}</ExternalLink>}</Value>
          </dd>

          <dt>시설 소개</dt>
          <dd className="break">
            <Value>{introUrl && <ExternalLink href={introUrl}>시설 사진·소개 페이지</ExternalLink>}</Value>
          </dd>
        </dl>
      </section>
    </div>
  );
}
