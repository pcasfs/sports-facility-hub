import { createContext, useContext } from 'react';
import type { MemberProfile } from '../api/types';

export interface AuthState {
  token: string | null;
  member: MemberProfile | null;
  // 저장된 토큰으로 회원 정보를 불러오는 중이면 false
  ready: boolean;
  login: (accessToken: string) => void;
  logout: () => void;
  refreshMember: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
