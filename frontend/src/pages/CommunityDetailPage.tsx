import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { CommunityDetail, CommunityMember, Page, PostSummary } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { Pagination } from '../components/Pagination';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { buildQuery, formatDate, formatDateTime } from '../utils/format';

export function CommunityDetailPage() {
  const { communityId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page') ?? '1') || 1;
  const q = searchParams.get('q') ?? '';
  const [keyword, setKeyword] = useState(q);
  const [showMembers, setShowMembers] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const community = useFetch<CommunityDetail>(`/communities/${communityId}`);
  const posts = useFetch<Page<PostSummary>>(`/communities/${communityId}/posts${buildQuery({ page, q })}`);
  const members = useFetch<CommunityMember[]>(showMembers ? `/communities/${communityId}/members` : null);

  async function runAction(work: () => Promise<void>) {
    setActionError(null);
    try {
      await work();
    } catch (caught) {
      setActionError(errorMessage(caught));
    }
  }

  const join = () =>
    runAction(async () => {
      await api(`/communities/${communityId}/members`, { method: 'POST' });
      community.reload();
      members.reload();
    });

  const leave = () =>
    runAction(async () => {
      // 방장이 탈퇴하면 커뮤니티가 삭제된다(방장 위임 없음).
      if (community.data?.isOwner) {
        const question =
          '방장이 탈퇴하면 이 커뮤니티가 삭제됩니다.\n모든 회원의 게시글과 댓글, 가입 정보가 함께 삭제되며 되돌릴 수 없습니다. 탈퇴할까요?';
        if (!window.confirm(question)) return;
        await api(`/communities/${communityId}/members/me`, { method: 'DELETE' });
        navigate('/communities');
        return;
      }
      const myPostCount = community.data?.myPostCount ?? 0;
      const warning =
        myPostCount > 0 ? `\n이 커뮤니티에 쓴 게시글 ${myPostCount}개와 그 댓글도 함께 삭제되며 되돌릴 수 없습니다.` : '';
      if (!window.confirm(`이 커뮤니티에서 탈퇴할까요?${warning}`)) return;
      await api(`/communities/${communityId}/members/me`, { method: 'DELETE' });
      community.reload();
      members.reload();
    });

  // 방장: 관리자 승격·강등
  const changeRole = (target: CommunityMember) =>
    runAction(async () => {
      const next = target.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';
      const question =
        next === 'ADMIN'
          ? `${target.nickname}님을 관리자로 승격할까요? 관리자는 게시글과 댓글을 삭제할 수 있습니다.`
          : `${target.nickname}님을 일반 회원으로 강등할까요?`;
      if (!window.confirm(question)) return;
      await api(`/communities/${communityId}/members/${target.memberId}`, { method: 'PATCH', body: { role: next } });
      members.reload();
    });

  const remove = () =>
    runAction(async () => {
      if (!window.confirm('커뮤니티를 삭제할까요?\n모든 게시글과 댓글, 가입 정보가 함께 삭제되며 되돌릴 수 없습니다.')) return;
      await api(`/communities/${communityId}`, { method: 'DELETE' });
      navigate('/communities');
    });

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setSearchParams(buildQuery({ q: keyword.trim() }).slice(1));
  }

  if (community.loading && !community.data) return <Loading />;
  if (community.error || !community.data) return <ErrorText message={community.error ?? '커뮤니티를 찾을 수 없습니다.'} />;
  const detail = community.data;

  return (
    <div className="stack">
      <section className="card">
        <span className="tag">{detail.exerciseName}</span>
        <h1>{detail.communityName}</h1>
        {detail.description && <p className="pre-wrap">{detail.description}</p>}
        <p className="muted">
          방장 {detail.ownerNickname} · {detail.sigunguName ? `활동 지역 ${detail.sidoName} ${detail.sigunguName}` : '활동 지역 미설정'} · 회원 {detail.memberCount}명 · {formatDate(detail.createdAt)} 개설
        </p>
        <div className="actions">
          {!token && <span className="muted">로그인하면 가입하고 글을 쓸 수 있어요.</span>}
          {token && !detail.isMember && (
            <button type="button" className="primary" onClick={join}>
              가입하기
            </button>
          )}
          {token && detail.isMember && (
            <button type="button" onClick={leave}>
              탈퇴하기
            </button>
          )}
          {detail.isOwner && (
            <>
              <Link to={`/communities/${detail.communityId}/edit`} className="button">
                수정
              </Link>
              <button type="button" className="danger" onClick={remove}>
                삭제
              </button>
            </>
          )}
          <button type="button" className="link-button" onClick={() => setShowMembers((value) => !value)}>
            {showMembers ? '회원 목록 닫기' : '회원 목록 보기'}
          </button>
        </div>
        <ErrorText message={actionError} />
        {showMembers && (
          <ul className="member-list">
            {members.data?.map((member) => (
              <li key={member.memberId}>
                <span>
                  {member.nickname}{' '}
                  {member.isOwner ? (
                    <span className="tag">방장</span>
                  ) : (
                    member.role === 'ADMIN' && <span className="tag tag-accent">관리자</span>
                  )}
                </span>
                {/* 방장만 관리자 승격·강등 가능 */}
                {detail.isOwner && !member.isOwner && (
                  <button type="button" className="link-button" onClick={() => changeRole(member)}>
                    {member.role === 'ADMIN' ? '일반 회원으로 강등' : '관리자로 승격'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="page-title">
          <h2>게시글</h2>
          {detail.isMember && (
            <Link to={`/communities/${detail.communityId}/posts/new`} className="button primary">
              글쓰기
            </Link>
          )}
        </div>
        <form className="toolbar" onSubmit={handleSearch}>
          <input
            aria-label="게시글 검색"
            placeholder="제목·내용 검색"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            maxLength={50}
          />
          <button type="submit">검색</button>
        </form>
        {posts.loading && <Loading />}
        <ErrorText message={posts.error} />
        {posts.data && posts.data.items.length === 0 && <p className="muted">게시글이 없습니다.</p>}
        <ul className="post-list">
          {posts.data?.items.map((post) => (
            <li key={post.postId}>
              <Link to={`/posts/${post.postId}`}>
                {post.title}
                {post.commentCount > 0 && <span className="count"> [{post.commentCount}]</span>}
              </Link>
              <span className="muted">
                {post.authorNickname} · {formatDateTime(post.createdAt)}
              </span>
            </li>
          ))}
        </ul>
        {posts.data && (
          <Pagination
            page={posts.data.page}
            totalPages={posts.data.totalPages}
            onChange={(next) => setSearchParams(buildQuery({ q, page: next }).slice(1))}
          />
        )}
      </section>
    </div>
  );
}
