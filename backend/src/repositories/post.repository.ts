import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import { likeContains } from '../utils/validation.js';

export interface PostSummary {
  postId: number;
  title: string;
  createdAt: string;
  authorId: number;
  authorNickname: string;
  commentCount: number;
}

export interface PostDetail {
  postId: number;
  communityId: number;
  communityName: string;
  title: string;
  content: string;
  createdAt: string;
  authorId: number;
  authorNickname: string;
}

export interface CommentItem {
  commentId: number;
  content: string;
  createdAt: string;
  authorId: number;
  authorNickname: string;
}

export async function findPosts(
  communityId: number,
  keyword: string | null,
  limit: number,
  offset: number,
): Promise<{ items: PostSummary[]; total: number }> {
  const where = keyword === null ? 'p.community_id = ?' : 'p.community_id = ? AND (p.title LIKE ? OR p.content LIKE ?)';
  const params = keyword === null ? [communityId] : [communityId, likeContains(keyword), likeContains(keyword)];

  const [rows] = await pool.query<(PostSummary & RowDataPacket)[]>(
    `SELECT p.post_id AS postId, p.title, p.created_at AS createdAt,
            m.member_id AS authorId, m.nickname AS authorNickname,
            (SELECT COUNT(*) FROM Comment c WHERE c.post_id = p.post_id) AS commentCount
     FROM Post p JOIN Member m ON m.member_id = p.member_id
     WHERE ${where}
     ORDER BY p.created_at DESC, p.post_id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  const [countRows] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM Post p WHERE ${where}`, params);
  return {
    items: rows.map((row) => ({ ...row, commentCount: Number(row.commentCount) })),
    total: Number(countRows[0]?.total ?? 0),
  };
}

export async function findPost(postId: number): Promise<PostDetail | undefined> {
  const [rows] = await pool.query<(PostDetail & RowDataPacket)[]>(
    `SELECT p.post_id AS postId, p.community_id AS communityId, c.community_name AS communityName,
            p.title, p.content, p.created_at AS createdAt,
            m.member_id AS authorId, m.nickname AS authorNickname
     FROM Post p
     JOIN Community c ON c.community_id = p.community_id
     JOIN Member m ON m.member_id = p.member_id
     WHERE p.post_id = ?`,
    [postId],
  );
  return rows[0];
}

// 권한 확인용: 작성자와 게시글이 속한 커뮤니티
export async function findPostOwnership(postId: number): Promise<{ authorId: number; communityId: number } | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT member_id AS authorId, community_id AS communityId FROM Post WHERE post_id = ?',
    [postId],
  );
  return rows[0] as { authorId: number; communityId: number } | undefined;
}

export async function insertPost(post: {
  communityId: number;
  memberId: number;
  title: string;
  content: string;
}): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO Post (title, content, member_id, community_id) VALUES (?, ?, ?, ?)',
    [post.title, post.content, post.memberId, post.communityId],
  );
  return result.insertId;
}

export async function updatePost(postId: number, title: string, content: string): Promise<void> {
  await pool.query('UPDATE Post SET title = ?, content = ? WHERE post_id = ?', [title, content, postId]);
}

// 댓글은 ON DELETE CASCADE로 함께 삭제된다.
export async function deletePost(postId: number): Promise<void> {
  await pool.query('DELETE FROM Post WHERE post_id = ?', [postId]);
}

export async function findComments(postId: number): Promise<CommentItem[]> {
  const [rows] = await pool.query<(CommentItem & RowDataPacket)[]>(
    `SELECT c.comment_id AS commentId, c.content, c.created_at AS createdAt,
            m.member_id AS authorId, m.nickname AS authorNickname
     FROM Comment c JOIN Member m ON m.member_id = c.member_id
     WHERE c.post_id = ?
     ORDER BY c.created_at, c.comment_id`,
    [postId],
  );
  return rows;
}

// 권한 확인용: 댓글 작성자와 댓글이 달린 게시글의 커뮤니티
export async function findCommentOwnership(
  commentId: number,
): Promise<{ authorId: number; communityId: number } | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.member_id AS authorId, p.community_id AS communityId
     FROM Comment c JOIN Post p ON p.post_id = c.post_id
     WHERE c.comment_id = ?`,
    [commentId],
  );
  return rows[0] as { authorId: number; communityId: number } | undefined;
}

export async function insertComment(postId: number, memberId: number, content: string): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO Comment (content, post_id, member_id) VALUES (?, ?, ?)',
    [content, postId, memberId],
  );
  return result.insertId;
}

export async function updateComment(commentId: number, content: string): Promise<void> {
  await pool.query('UPDATE Comment SET content = ? WHERE comment_id = ?', [content, commentId]);
}

export async function deleteComment(commentId: number): Promise<void> {
  await pool.query('DELETE FROM Comment WHERE comment_id = ?', [commentId]);
}
