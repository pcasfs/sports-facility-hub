import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { MemberProfile } from '../api/types';
import { AuthContext } from './auth-context';
import { AUTH_EXPIRED_EVENT, tokenStorage } from './token-storage';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => tokenStorage.get());
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [loadedToken, setLoadedToken] = useState<string | null>(null);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    setMember(null);
  }, []);

  const login = useCallback((accessToken: string) => {
    tokenStorage.set(accessToken);
    setToken(accessToken);
  }, []);

  const refreshMember = useCallback(async () => {
    setMember(await api<MemberProfile>('/members/me'));
  }, []);

  // 토큰이 바뀌면(새로고침 후 복원, 로그인) 회원 정보를 불러온다.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api<MemberProfile>('/members/me')
      .then((profile) => {
        if (!cancelled) setMember(profile);
      })
      .catch(() => {
        // 401이면 client가 AUTH_EXPIRED_EVENT를 보내 로그아웃된다. 그 밖의 오류는 비로그인으로 둔다.
        if (!cancelled) setMember(null);
      })
      .finally(() => {
        if (!cancelled) setLoadedToken(token);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    window.addEventListener(AUTH_EXPIRED_EVENT, logout);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, logout);
  }, [logout]);

  const value = useMemo(
    () => ({ token, member, ready: token === null || loadedToken === token, login, logout, refreshMember }),
    [token, member, loadedToken, login, logout, refreshMember],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
