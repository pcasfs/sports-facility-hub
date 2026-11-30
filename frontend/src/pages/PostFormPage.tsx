import { type FormEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { PostDetail } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';

// /communities/:communityId/posts/new 는 새 글, /posts/:postId/edit 는 수정
export function PostFormPage() {
  const { communityId, postId } = useParams();
  const { member } = useAuth();
  const post = useFetch<PostDetail>(postId ? `/posts/${postId}` : null);

  if (!postId) return <PostForm communityId={Number(communityId)} />;
  if (post.loading) return <Loading />;
  if (post.error || !post.data) return <ErrorText message={post.error ?? '게시글을 찾을 수 없습니다.'} />;
  if (member && post.data.authorId !== member.memberId) {
    return <ErrorText message="본인이 작성한 게시글만 수정할 수 있습니다." />;
  }
  return <PostForm communityId={post.data.communityId} initial={post.data} />;
}

function PostForm({ communityId, initial }: { communityId: number; initial?: PostDetail }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (initial) {
        await api(`/posts/${initial.postId}`, { method: 'PATCH', body: { title, content } });
        navigate(`/posts/${initial.postId}`);
      } else {
        const created = await api<{ postId: number }>(`/communities/${communityId}/posts`, {
          method: 'POST',
          body: { title, content },
        });
        navigate(`/posts/${created.postId}`);
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <h1>{initial ? '게시글 수정' : '글쓰기'}</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          제목 <span className="hint">100자 이하</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required />
        </label>
        <label>
          내용
          <textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={10000} rows={12} required />
        </label>
        <ErrorText message={error} />
        <div className="actions">
          <button type="submit" className="primary" disabled={submitting}>
            {initial ? '저장' : '등록'}
          </button>
          <button type="button" onClick={() => navigate(-1)}>
            취소
          </button>
        </div>
      </form>
    </section>
  );
}
