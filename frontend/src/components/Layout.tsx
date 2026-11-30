import { type FormEvent, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { buildQuery } from '../utils/format';

export function Layout() {
  const { token, member, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [keyword, setKeyword] = useState('');

  function handleLogout() {
    logout();
    navigate('/');
  }

  // 머리글 검색창: 시설 이름으로 바로 검색
  function handleSearch(event: FormEvent) {
    event.preventDefault();
    navigate(`/facilities${buildQuery({ q: keyword.trim() })}`);
  }

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span>
              Sports Facility Hub
              <span className="brand-tagline">우리 동네 공공 체육시설</span>
            </span>
          </Link>

          <form className="header-search" role="search" onSubmit={handleSearch}>
            <input
              aria-label="시설 이름 검색"
              placeholder="시설 이름을 검색해 보세요"
              value={keyword}
              maxLength={50}
              onChange={(event) => setKeyword(event.target.value)}
            />
            <button type="submit" aria-label="검색">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="m16.5 16.5 4 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
          </form>

          <div className="account-links">
            {token ? (
              <>
                <span className="muted">{member ? `${member.nickname}님` : ''}</span>
                <button type="button" className="link-button" onClick={handleLogout}>
                  로그아웃
                </button>
              </>
            ) : (
              <>
                <Link to="/login">로그인</Link>
                <Link to="/signup">회원가입</Link>
              </>
            )}
          </div>
        </div>

        <nav className="main-nav" aria-label="주 메뉴">
          <NavLink to="/facilities">시설 찾기</NavLink>
          <NavLink to="/communities">커뮤니티</NavLink>
          <NavLink to="/me">마이페이지</NavLink>
        </nav>
      </header>

      {/* 홈은 띠(배경)를 화면 끝까지 넓게 쓰고, 나머지 화면은 가운데 좁은 폭을 쓴다. */}
      <main className={pathname === '/' ? 'page-home' : 'page'}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <p>
            <strong>Sports Facility Hub</strong> · 데이터베이스설계 팀 프로젝트
          </p>
          <p className="muted">
            시설 정보: 공공데이터포털 전국공공시설개방정보 · 행정구역: 2026-10-01 기준 행정동 경계. 실제 이용 전 시설에
            확인하세요.
          </p>
        </div>
      </footer>
    </>
  );
}
