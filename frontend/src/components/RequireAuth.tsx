import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { Loading } from './Status';

// 로그인이 필요한 화면. 비로그인이면 로그인 화면으로 보내고, 로그인 후 돌아온다.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { token, ready } = useAuth();
  const location = useLocation();
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!ready) return <Loading />;
  return <>{children}</>;
}
