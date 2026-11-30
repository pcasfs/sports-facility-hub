import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { LoginResult } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { ErrorText } from '../components/Status';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await api<LoginResult>('/auth/login', { method: 'POST', body: { loginId, password } });
      login(result.accessToken);
      navigate(from, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card narrow">
      <h1>로그인</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          아이디
          <input value={loginId} onChange={(event) => setLoginId(event.target.value)} autoComplete="username" required />
        </label>
        <label>
          비밀번호
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <ErrorText message={error} />
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? '로그인 중...' : '로그인'}
        </button>
      </form>
      <p className="muted">
        아직 회원이 아니신가요? <Link to="/signup">회원가입</Link>
      </p>
    </section>
  );
}
