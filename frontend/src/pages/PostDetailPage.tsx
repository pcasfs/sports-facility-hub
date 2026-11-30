import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { CommentItem, PostDetail } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { ErrorText, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { formatDateTime } from '../utils/format';

export function PostDetailPage() {
  const { postId } = useParams();
  const { token, member } = useAuth();
  const navigate = useNavigate();
  const post = useFetch<PostDetail>(`/posts/${postId}`);
  const [newComment, setNewComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<void>) {
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  const removePost = () =>
    run(async () => {
      if (!post.data || !window.confirm('게시글을 삭제할까요? 달린 댓글도 함께 삭제되며 되돌릴 수 없습니다.')) return;
      await api(`/posts/${postId}`, { method: 'DELETE' });
      navigate(`/communities/${post.data.communityId}`);
    });

  function addComment(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await api(`/posts/${postId}/comments`, { method: 'POST', body: { content: newComment } });
      setNewComment('');
      post.reload();
    });
  }

  if (post.loading && !post.data) return <Loading />;
  if (post.error || !post.data) return <ErrorText message={post.error ?? '게시글을 찾을 수 없습니다.'} />;
  const detail = post.data;
  const isAuthor = member?.memberId === detail.authorId;
  // 방장·관리자는 다른 사람의 글·댓글도 삭제할 수 있다. (수정은 작성자만)
  const canDeletePost = isAuthor || detail.canManage;

  return (
    <div className="stack">
      <article className="card">
        <Link to={`/communities/${detail.communityId}`} className="muted">
          ← {detail.communityName}
        </Link>
        <h1>{detail.title}</h1>
        <p className="muted">
          {detail.authorNickname} · {formatDateTime(detail.createdAt)}
        </p>
        {/* React가 글자를 이스케이프하므로 내용 속 HTML·스크립트는 실행되지 않고 그대로 보인다. */}
        <div className="post-content pre-wrap">{detail.content}</div>
        {canDeletePost && (
          <div className="actions">
            {isAuthor && (
              <Link to={`/posts/${detail.postId}/edit`} className="button">
                수정
              </Link>
            )}
            <button type="button" className="danger" onClick={removePost}>
              {isAuthor ? '삭제' : '관리자 삭제'}
            </button>
          </div>
        )}
      </article>

      <section className="card">
        <h2>댓글 {detail.comments.length}</h2>
        <ErrorText message={error} />
        <ul className="comment-list">
          {detail.comments.map((comment) => (
            <CommentRow
              key={comment.commentId}
              comment={comment}
              isAuthor={member?.memberId === comment.authorId}
              canManage={detail.canManage}
              onChanged={post.reload}
              onError={setError}
            />
          ))}
        </ul>
        {token ? (
          <form className="form" onSubmit={addComment}>
            <textarea
              aria-label="댓글"
              placeholder="댓글을 입력하세요 (255자 이하)"
              value={newComment}
              onChange={(event) => setNewComment(event.target.value)}
              maxLength={255}
              rows={3}
              required
            />
            <button type="submit" className="primary">
              댓글 등록
            </button>
          </form>
        ) : (
          <p className="muted">
            <Link to="/login" state={{ from: `/posts/${detail.postId}` }}>
              로그인
            </Link>
            하면 댓글을 쓸 수 있어요.
          </p>
        )}
      </section>
    </div>
  );
}

interface CommentRowProps {
  comment: CommentItem;
  isAuthor: boolean;
  canManage: boolean;
  onChanged: () => void;
  onError: (message: string | null) => void;
}

function CommentRow({ comment, isAuthor, canManage, onChanged, onError }: CommentRowProps) {
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(comment.content);

  async function save(event: FormEvent) {
    event.preventDefault();
    onError(null);
    try {
      await api(`/comments/${comment.commentId}`, { method: 'PATCH', body: { content } });
      setEditing(false);
      onChanged();
    } catch (caught) {
      onError(errorMessage(caught));
    }
  }

  async function remove() {
    if (!window.confirm('댓글을 삭제할까요?')) return;
    onError(null);
    try {
      await api(`/comments/${comment.commentId}`, { method: 'DELETE' });
      onChanged();
    } catch (caught) {
      onError(errorMessage(caught));
    }
  }

  return (
    <li>
      <p className="muted">
        <strong>{comment.authorNickname}</strong> · {formatDateTime(comment.createdAt)}
      </p>
      {editing ? (
        <form className="form" onSubmit={save}>
          <textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={255} rows={3} required />
          <div className="actions">
            <button type="submit" className="primary">
              저장
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setContent(comment.content);
              }}
            >
              취소
            </button>
          </div>
        </form>
      ) : (
        <p className="pre-wrap">{comment.content}</p>
      )}
      {(isAuthor || canManage) && !editing && (
        <div className="actions small">
          {isAuthor && (
            <button type="button" className="link-button" onClick={() => setEditing(true)}>
              수정
            </button>
          )}
          <button type="button" className="link-button danger-text" onClick={remove}>
            {isAuthor ? '삭제' : '관리자 삭제'}
          </button>
        </div>
      )}
    </li>
  );
}
