import { forbidden, notFound } from '../utils/http-error.js';
import { type Body, pageResult, paginate, readPage, readSearch, readString } from '../utils/validation.js';
import { findOwnerId, isMember } from '../repositories/community.repository.js';
import { isCommunityManager } from './community.service.js';
import {
  deleteComment,
  deletePost,
  findCommentOwnership,
  findComments,
  findPost,
  findPostOwnership,
  findPosts,
  insertComment,
  insertPost,
  updateComment,
  updatePost,
} from '../repositories/post.repository.js';

function readPostInput(body: Body) {
  return {
    title: readString(body, 'title', '제목', { max: 100 }),
    // 내용은 줄바꿈과 들여쓰기를 살리기 위해 앞뒤 공백을 자르지 않는다. (공백만 있는 내용은 막는다)
    content: readString(body, 'content', '내용', { max: 10000, trim: false }),
  };
}

function readCommentContent(body: Body): string {
  return readString(body, 'content', '댓글', { max: 255 });
}

async function requireCommunity(communityId: number): Promise<void> {
  if ((await findOwnerId(communityId)) === undefined) throw notFound('커뮤니티를 찾을 수 없습니다.');
}

// 수정은 작성자 본인만
async function requirePostAuthor(postId: number, memberId: number): Promise<void> {
  const post = await findPostOwnership(postId);
  if (!post) throw notFound('게시글을 찾을 수 없습니다.');
  if (post.authorId !== memberId) throw forbidden('본인이 작성한 게시글만 수정할 수 있습니다.');
}

async function requireCommentAuthor(commentId: number, memberId: number): Promise<void> {
  const comment = await findCommentOwnership(commentId);
  if (!comment) throw notFound('댓글을 찾을 수 없습니다.');
  if (comment.authorId !== memberId) throw forbidden('본인이 작성한 댓글만 수정할 수 있습니다.');
}

// 삭제는 작성자 본인 또는 그 커뮤니티의 방장·관리자
async function requireDeletePermission(
  target: { authorId: number; communityId: number },
  memberId: number,
  label: string,
): Promise<void> {
  if (target.authorId === memberId) return;
  if (await isCommunityManager(target.communityId, memberId)) return;
  throw forbidden(`작성자나 커뮤니티 관리자만 ${label}을 삭제할 수 있습니다.`);
}

export async function listPosts(communityId: number, query: Record<string, unknown>) {
  await requireCommunity(communityId);
  const page = readPage(query.page);
  const { limit, offset } = paginate(page);
  const { items, total } = await findPosts(communityId, readSearch(query.q), limit, offset);
  return pageResult(items, page, total);
}

export async function createPost(communityId: number, memberId: number, body: Body): Promise<{ postId: number }> {
  const input = readPostInput(body);
  await requireCommunity(communityId);
  if (!(await isMember(memberId, communityId))) {
    throw forbidden('커뮤니티에 가입한 회원만 글을 쓸 수 있습니다.');
  }
  return { postId: await insertPost({ communityId, memberId, ...input }) };
}

export async function getPost(postId: number, viewerId: number | null) {
  const post = await findPost(postId);
  if (!post) throw notFound('게시글을 찾을 수 없습니다.');
  return {
    ...post,
    // 보는 사람이 이 커뮤니티의 방장·관리자면 다른 사람의 글·댓글도 삭제할 수 있다.
    canManage: viewerId !== null && (await isCommunityManager(post.communityId, viewerId)),
    comments: await findComments(postId),
  };
}

export async function editPost(postId: number, memberId: number, body: Body): Promise<void> {
  await requirePostAuthor(postId, memberId);
  const input = readPostInput(body);
  await updatePost(postId, input.title, input.content);
}

export async function removePost(postId: number, memberId: number): Promise<void> {
  const post = await findPostOwnership(postId);
  if (!post) throw notFound('게시글을 찾을 수 없습니다.');
  await requireDeletePermission(post, memberId, '게시글');
  await deletePost(postId);
}

// 댓글: 로그인한 회원이면 커뮤니티 가입 여부와 관계없이 쓸 수 있다.

export async function createComment(postId: number, memberId: number, body: Body): Promise<{ commentId: number }> {
  const content = readCommentContent(body);
  if (!(await findPostOwnership(postId))) throw notFound('게시글을 찾을 수 없습니다.');
  return { commentId: await insertComment(postId, memberId, content) };
}

export async function editComment(commentId: number, memberId: number, body: Body): Promise<void> {
  await requireCommentAuthor(commentId, memberId);
  await updateComment(commentId, readCommentContent(body));
}

export async function removeComment(commentId: number, memberId: number): Promise<void> {
  const comment = await findCommentOwnership(commentId);
  if (!comment) throw notFound('댓글을 찾을 수 없습니다.');
  await requireDeletePermission(comment, memberId, '댓글');
  await deleteComment(commentId);
}
