import { Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { CommunityDetailPage } from './pages/CommunityDetailPage';
import { CommunityFormPage } from './pages/CommunityFormPage';
import { CommunityListPage } from './pages/CommunityListPage';
import { FacilityDetailPage } from './pages/FacilityDetailPage';
import { FacilityListPage } from './pages/FacilityListPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MyPage } from './pages/MyPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { PostFormPage } from './pages/PostFormPage';
import { SignupPage } from './pages/SignupPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* 비회원도 볼 수 있는 화면 */}
        <Route index element={<HomePage />} />
        <Route path="communities" element={<CommunityListPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="communities/:communityId" element={<CommunityDetailPage />} />
        <Route path="posts/:postId" element={<PostDetailPage />} />
        <Route path="facilities" element={<FacilityListPage />} />
        <Route path="facilities/:facilityId" element={<FacilityDetailPage />} />

        {/* 로그인이 필요한 화면 */}
        <Route path="me" element={<RequireAuth><MyPage /></RequireAuth>} />
        <Route path="communities/new" element={<RequireAuth><CommunityFormPage /></RequireAuth>} />
        <Route path="communities/:communityId/edit" element={<RequireAuth><CommunityFormPage /></RequireAuth>} />
        <Route path="communities/:communityId/posts/new" element={<RequireAuth><PostFormPage /></RequireAuth>} />
        <Route path="posts/:postId/edit" element={<RequireAuth><PostFormPage /></RequireAuth>} />

        <Route
          path="*"
          element={
            <p>
              페이지를 찾을 수 없습니다. <Link to="/">처음으로</Link>
            </p>
          }
        />
      </Route>
    </Routes>
  );
}
