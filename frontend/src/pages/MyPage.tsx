import { type FormEvent, type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { CommunitySummary, Exercise, MemberProfile } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { ExercisePicker } from '../components/ExercisePicker';
import { RegionSelect } from '../components/RegionSelect';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { formatDate } from '../utils/format';

// 폼 하나의 저장 상태(오류/완료 메시지)를 관리한다.
function useSave() {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  async function run(work: () => Promise<void>, successMessage: string) {
    setSaving(true);
    setResult(null);
    try {
      await work();
      setResult({ ok: true, message: successMessage });
    } catch (caught) {
      setResult({ ok: false, message: errorMessage(caught) });
    } finally {
      setSaving(false);
    }
  }
  const note: ReactNode = result ? (
    result.ok ? <p className="ok">{result.message}</p> : <ErrorText message={result.message} />
  ) : null;
  return { run, saving, note };
}

export function MyPage() {
  const { member, ready } = useAuth();
  if (!member) {
    return ready ? <ErrorText message="회원 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." /> : <Loading />;
  }
  // 다른 회원으로 다시 로그인하면 폼 초기값을 새로 잡도록 key를 준다.
  return <MyPageContent key={member.memberId} member={member} />;
}

function MyPageContent({ member }: { member: MemberProfile }) {
  const { refreshMember } = useAuth();
  const exercises = useFetch<Exercise[]>('/exercises');
  const communities = useFetch<CommunitySummary[]>('/members/me/communities');

  const [nickname, setNickname] = useState(member.nickname);
  const nicknameSave = useSave();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const passwordSave = useSave();

  const [sigunguCode, setSigunguCode] = useState<number | null>(member.sigunguCode);
  const [detailAddress, setDetailAddress] = useState(member.detailAddress ?? '');
  const addressSave = useSave();

  const [favorIds, setFavorIds] = useState<number[]>(member.favorExercises.map((exercise) => exercise.exerciseId));
  const favorSave = useSave();

  function saveNickname(event: FormEvent) {
    event.preventDefault();
    void nicknameSave.run(async () => {
      await api('/members/me/nickname', { method: 'PATCH', body: { nickname } });
      await refreshMember();
    }, '닉네임을 변경했습니다.');
  }

  function savePassword(event: FormEvent) {
    event.preventDefault();
    void passwordSave.run(async () => {
      if (newPassword !== newPasswordConfirm) throw new Error('새 비밀번호 확인이 일치하지 않습니다.');
      await api('/members/me/password', { method: 'PATCH', body: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirm('');
    }, '비밀번호를 변경했습니다.');
  }

  function saveAddress(event: FormEvent) {
    event.preventDefault();
    void addressSave.run(async () => {
      await api('/members/me/address', { method: 'PATCH', body: { sigunguCode, detailAddress } });
      await refreshMember();
    }, '거주지를 저장했습니다.');
  }

  function saveFavors(event: FormEvent) {
    event.preventDefault();
    void favorSave.run(async () => {
      await api('/members/me/favors', { method: 'PUT', body: { exerciseIds: favorIds } });
      await refreshMember();
    }, '관심 운동 종목을 저장했습니다.');
  }

  return (
    <div className="stack">
      <section className="card">
        <h1>마이페이지</h1>
        <dl className="info-list">
          <dt>아이디</dt>
          <dd>{member.loginId}</dd>
          <dt>이름</dt>
          <dd>{member.name}</dd>
          <dt>성별</dt>
          <dd>{member.gender === null ? '입력하지 않음' : member.gender === 'M' ? '남자' : '여자'}</dd>
          <dt>생년월일</dt>
          <dd>{member.birthDate ? formatDate(member.birthDate) : '입력하지 않음'}</dd>
          <dt>거주지</dt>
          <dd>
            {member.sigunguName
              ? `${member.sidoName} ${member.sigunguName} ${member.detailAddress ?? ''}`
              : '입력하지 않음'}
          </dd>
        </dl>
      </section>

      <section className="card">
        <h2>닉네임 변경</h2>
        <form className="form" onSubmit={saveNickname}>
          <input value={nickname} onChange={(event) => setNickname(event.target.value)} minLength={2} maxLength={20} required />
          {nicknameSave.note}
          <button type="submit" disabled={nicknameSave.saving}>
            변경
          </button>
        </form>
      </section>

      <section className="card">
        <h2>비밀번호 변경</h2>
        <form className="form" onSubmit={savePassword}>
          <label>
            현재 비밀번호
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            새 비밀번호 <span className="hint">8자 이상, 영문과 숫자 포함</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={8}
              maxLength={64}
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            새 비밀번호 확인
            <input
              type="password"
              value={newPasswordConfirm}
              onChange={(event) => setNewPasswordConfirm(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          {passwordSave.note}
          <button type="submit" disabled={passwordSave.saving}>
            변경
          </button>
        </form>
      </section>

      <section className="card">
        <h2>거주지</h2>
        <form className="form" onSubmit={saveAddress}>
          <RegionSelect initialSidoCode={member.sidoCode} sigunguCode={sigunguCode} onChange={setSigunguCode} />
          <input
            placeholder="상세 주소"
            value={detailAddress}
            onChange={(event) => setDetailAddress(event.target.value)}
            disabled={sigunguCode === null}
            maxLength={200}
          />
          {addressSave.note}
          <button type="submit" disabled={addressSave.saving}>
            저장
          </button>
        </form>
      </section>

      <section className="card">
        <h2>관심 운동 종목</h2>
        <form className="form" onSubmit={saveFavors}>
          <ExercisePicker exercises={exercises.data ?? []} selected={favorIds} onChange={setFavorIds} />
          {favorSave.note}
          <button type="submit" disabled={favorSave.saving}>
            저장
          </button>
        </form>
      </section>

      <section className="card">
        <h2>가입한 커뮤니티</h2>
        {communities.loading && <Loading />}
        <ErrorText message={communities.error} />
        {communities.data?.length === 0 && <p className="muted">아직 가입한 커뮤니티가 없습니다.</p>}
        <ul className="plain-list">
          {communities.data?.map((community) => (
            <li key={community.communityId}>
              <Link to={`/communities/${community.communityId}`}>{community.communityName}</Link>{' '}
              <span className="muted">
                {community.exerciseName} · 회원 {community.memberCount}명
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
