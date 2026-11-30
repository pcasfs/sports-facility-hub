// 액세스 토큰은 localStorage에 둔다. (docs/community_spec.md 회원가입과 로그인 14번)
// 사생활 보호 모드 등에서 localStorage 접근이 막힐 수 있어 모든 접근을 try/catch로 감싼다.
const KEY = 'sfh.accessToken';

export const tokenStorage = {
  get(): string | null {
    try {
      return window.localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      window.localStorage.setItem(KEY, token);
    } catch {
      // 저장하지 못하면 이번 탭에서만 로그인이 유지된다.
    }
  },
  clear(): void {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      // 무시
    }
  },
};

// 토큰이 만료되거나 위조되어 서버가 401을 돌려주면 발생시키는 이벤트
export const AUTH_EXPIRED_EVENT = 'sfh:auth-expired';
