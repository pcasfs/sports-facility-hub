import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api/client';
import { useAuth } from '../auth/auth-context';

interface FetchState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
}

// GET 요청 결과를 불러온다. path가 null이면 요청하지 않는다.
// 로그인 상태가 바뀌면 다시 불러온다. (가입 여부, 방장 여부 등이 달라지므로)
export function useFetch<T>(path: string | null) {
  const { token } = useAuth();
  const [state, setState] = useState<FetchState<T>>({ data: undefined, error: null, loading: path !== null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    api<T>(path).then(
      (data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      },
      (error: unknown) => {
        if (!cancelled) setState({ data: undefined, error: errorMessage(error), loading: false });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [path, token, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { ...state, reload };
}
