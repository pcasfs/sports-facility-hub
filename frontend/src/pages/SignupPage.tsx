import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Exercise, LoginResult } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { ExercisePicker } from '../components/ExercisePicker';
import { RegionSelect } from '../components/RegionSelect';
import { ErrorText } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { buildQuery, todayInKorea } from '../utils/format';

type Availability = { checkedValue: string; available: boolean; message: string } | null;

export function SignupPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const exercises = useFetch<Exercise[]>('/exercises');

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [nickname, setNickname] = useState('');
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'M' | 'F' | ''>('');
  const [birthDate, setBirthDate] = useState('');
  const [sigunguCode, setSigunguCode] = useState<number | null>(null);
  const [detailAddress, setDetailAddress] = useState('');
  const [favorExerciseIds, setFavorExerciseIds] = useState<number[]>([]);

  const [loginIdCheck, setLoginIdCheck] = useState<Availability>(null);
  const [nicknameCheck, setNicknameCheck] = useState<Availability>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function checkAvailability(field: 'loginId' | 'nickname') {
    const value = field === 'loginId' ? loginId : nickname.trim();
    const path = field === 'loginId' ? '/auth/login-id-availability' : '/auth/nickname-availability';
    const setResult = field === 'loginId' ? setLoginIdCheck : setNicknameCheck;
    try {
      const result = await api<{ available: boolean }>(path + buildQuery({ [field]: value }));
      setResult({
        checkedValue: value,
        available: result.available,
        message: result.available ? '사용할 수 있습니다.' : '이미 사용 중입니다.',
      });
    } catch (caught) {
      setResult({ checkedValue: value, available: false, message: errorMessage(caught) });
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== passwordConfirm) {
      setError('비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    setSubmitting(true);
    try {
      await api('/auth/signup', {
        method: 'POST',
        body: {
          loginId,
          password,
          nickname,
          name,
          // 선택 입력: 비워 두면 null로 보낸다.
          gender: gender || null,
          birthDate: birthDate || null,
          sigunguCode,
          detailAddress,
          favorExerciseIds,
        },
      });
      // 가입이 끝나면 바로 로그인시킨다.
      const result = await api<LoginResult>('/auth/login', { method: 'POST', body: { loginId, password } });
      login(result.accessToken);
      navigate('/', { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  const checkNote = (check: Availability, current: string) =>
    check && check.checkedValue === current ? (
      <span className={check.available ? 'ok' : 'error'}>{check.message}</span>
    ) : null;

  return (
    <section className="card narrow">
      <h1>회원가입</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          아이디 <span className="hint">영문 소문자·숫자 4~20자</span>
          <div className="inline-fields">
            <input
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              pattern="[a-z0-9]{4,20}"
              autoComplete="username"
              required
            />
            <button type="button" onClick={() => checkAvailability('loginId')} disabled={!loginId}>
              중복 확인
            </button>
          </div>
          {checkNote(loginIdCheck, loginId)}
        </label>
        <label>
          비밀번호 <span className="hint">8자 이상, 영문과 숫자 포함</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            maxLength={64}
            autoComplete="new-password"
            required
          />
        </label>
        <label>
          비밀번호 확인
          <input
            type="password"
            value={passwordConfirm}
            onChange={(event) => setPasswordConfirm(event.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <label>
          닉네임 <span className="hint">2~20자</span>
          <div className="inline-fields">
            <input
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              minLength={2}
              maxLength={20}
              required
            />
            <button type="button" onClick={() => checkAvailability('nickname')} disabled={!nickname.trim()}>
              중복 확인
            </button>
          </div>
          {checkNote(nicknameCheck, nickname.trim())}
        </label>
        <label>
          이름
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={50} required />
        </label>
        <fieldset>
          <legend>
            성별 <span className="hint">선택</span>
          </legend>
          <label className="radio">
            <input type="radio" name="gender" checked={gender === ''} onChange={() => setGender('')} /> 선택 안 함
          </label>
          <label className="radio">
            <input type="radio" name="gender" checked={gender === 'M'} onChange={() => setGender('M')} /> 남자
          </label>
          <label className="radio">
            <input type="radio" name="gender" checked={gender === 'F'} onChange={() => setGender('F')} /> 여자
          </label>
        </fieldset>
        <label>
          <span>
            생년월일 <span className="hint">선택</span>
          </span>
          <input
            type="date"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            min="1900-01-01"
            max={todayInKorea()}
          />
        </label>
        <div className="field">
          <span>
            거주지 <span className="hint">선택</span>
          </span>
          <RegionSelect initialSidoCode={null} sigunguCode={sigunguCode} onChange={setSigunguCode} />
          <input
            placeholder="상세 주소 (시군구를 고른 뒤 입력)"
            value={detailAddress}
            onChange={(event) => setDetailAddress(event.target.value)}
            disabled={sigunguCode === null}
            maxLength={200}
          />
        </div>
        <div className="field">
          <span>
            관심 운동 종목 <span className="hint">선택, 여러 개 가능</span>
          </span>
          <ExercisePicker exercises={exercises.data ?? []} selected={favorExerciseIds} onChange={setFavorExerciseIds} />
        </div>
        <ErrorText message={error} />
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? '가입 중...' : '가입하기'}
        </button>
      </form>
    </section>
  );
}
