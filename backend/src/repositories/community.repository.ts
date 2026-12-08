import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import { likeContains } from '../utils/validation.js';
import type { Db } from './db.js';

export interface CommunitySummary {
  communityId: number;
  communityName: string;
  description: string | null;
  createdAt: string;
  exerciseId: number;
  exerciseName: string;
  memberCount: number;
  sigunguCode: number | null;
  sigunguName: string | null;
  sidoCode: number | null;
  sidoName: string | null;
}

export interface CommunityDetail extends CommunitySummary {
  ownerId: number;
  ownerNickname: string;
}

export interface CommunityFilter {
  sidoCode: number | null;
  sigunguCode: number | null;
  exerciseId: number | null;
  keyword: string | null;
  sort: 'latest' | 'members';
  limit: number;
  offset: number;
}

const summaryColumns = `
  c.community_id AS communityId, c.community_name AS communityName, c.description,
  c.created_at AS createdAt, e.exercise_id AS exerciseId, e.exercise_name AS exerciseName,
  c.sigungu_code AS sigunguCode, g.sigungu_name AS sigunguName, s.sido_code AS sidoCode, s.sido_name AS sidoName,
  (SELECT COUNT(*) FROM Community_Member cm WHERE cm.community_id = c.community_id) AS memberCount`;

function toSummary<T extends CommunitySummary>(row: T): T {
  // COUNT(*)는 문자열로 올 수 있어 숫자로 맞춘다.
  return { ...row, memberCount: Number(row.memberCount) };
}

export async function findCommunities(filter: CommunityFilter): Promise<{ items: CommunitySummary[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.sidoCode !== null) {
    conditions.push('EXISTS (SELECT 1 FROM sigungu area WHERE area.sigungu_code = c.sigungu_code AND area.sido_code = ?)');
    params.push(filter.sidoCode);
  }
  if (filter.sigunguCode !== null) {
    conditions.push('c.sigungu_code = ?');
    params.push(filter.sigunguCode);
  }
  if (filter.exerciseId !== null) {
    conditions.push('c.exercise_id = ?');
    params.push(filter.exerciseId);
  }
  if (filter.keyword !== null) {
    conditions.push('c.community_name LIKE ?');
    params.push(likeContains(filter.keyword));
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy =
    filter.sort === 'members'
      ? 'memberCount DESC, c.created_at DESC, c.community_id DESC'
      : 'c.created_at DESC, c.community_id DESC';

  const [rows] = await pool.query<(CommunitySummary & RowDataPacket)[]>(
    `SELECT ${summaryColumns}
     FROM Community c JOIN Exercise_list e ON e.exercise_id = c.exercise_id
     LEFT JOIN sigungu g ON g.sigungu_code = c.sigungu_code
     LEFT JOIN sido s ON s.sido_code = g.sido_code
     ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, filter.limit, filter.offset],
  );
  const [countRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM Community c ${where}`,
    params,
  );
  return { items: rows.map(toSummary), total: Number(countRows[0]?.total ?? 0) };
}

// 같은 시군구, 같은 시도, 관심 종목 순으로 우선하고 각 그룹에서는 회원 수로 정렬한다.
export async function findRecommendedCommunities(memberId: number | null): Promise<CommunitySummary[]> {
  const [rows] = await pool.query<(CommunitySummary & RowDataPacket)[]>(
    `SELECT ${summaryColumns}
     FROM Community c
     JOIN Exercise_list e ON e.exercise_id = c.exercise_id
     LEFT JOIN sigungu g ON g.sigungu_code = c.sigungu_code
     LEFT JOIN sido s ON s.sido_code = g.sido_code
     LEFT JOIN Member m ON m.member_id = ?
     LEFT JOIN sigungu home ON home.sigungu_code = m.sigungu_code
     ORDER BY
       CASE WHEN m.sigungu_code IS NOT NULL AND c.sigungu_code = m.sigungu_code THEN 2
            WHEN home.sido_code IS NOT NULL AND g.sido_code = home.sido_code THEN 1
            ELSE 0 END DESC,
       CASE WHEN m.member_id IS NOT NULL AND EXISTS (
         SELECT 1 FROM Member_favor f WHERE f.member_id = m.member_id AND f.exercise_id = c.exercise_id
       ) THEN 1 ELSE 0 END DESC,
       memberCount DESC, c.created_at DESC, c.community_id DESC
     LIMIT 5`,
    [memberId],
  );
  return rows.map(toSummary);
}

export async function findJoinedCommunities(memberId: number): Promise<CommunitySummary[]> {
  const [rows] = await pool.query<(CommunitySummary & RowDataPacket)[]>(
    `SELECT ${summaryColumns}
     FROM Community_Member mine
     JOIN Community c ON c.community_id = mine.community_id
     JOIN Exercise_list e ON e.exercise_id = c.exercise_id
     LEFT JOIN sigungu g ON g.sigungu_code = c.sigungu_code
     LEFT JOIN sido s ON s.sido_code = g.sido_code
     WHERE mine.member_id = ?
     ORDER BY c.community_name`,
    [memberId],
  );
  return rows.map(toSummary);
}

export async function findCommunity(communityId: number): Promise<CommunityDetail | undefined> {
  const [rows] = await pool.query<(CommunityDetail & RowDataPacket)[]>(
    `SELECT ${summaryColumns}, c.owner_id AS ownerId, o.nickname AS ownerNickname
     FROM Community c
     JOIN Exercise_list e ON e.exercise_id = c.exercise_id
     LEFT JOIN sigungu g ON g.sigungu_code = c.sigungu_code
     LEFT JOIN sido s ON s.sido_code = g.sido_code
     JOIN Member o ON o.member_id = c.owner_id
     WHERE c.community_id = ?`,
    [communityId],
  );
  return rows[0] ? toSummary(rows[0]) : undefined;
}

export async function findOwnerId(communityId: number): Promise<number | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT owner_id AS ownerId FROM Community WHERE community_id = ?', [
    communityId,
  ]);
  return rows[0]?.ownerId as number | undefined;
}

export async function insertCommunity(
  db: Db,
  community: { name: string; description: string | null; exerciseId: number; ownerId: number; sigunguCode: number },
): Promise<number> {
  const [result] = await db.query<ResultSetHeader>(
    'INSERT INTO Community (community_name, description, exercise_id, owner_id, sigungu_code) VALUES (?, ?, ?, ?, ?)',
    [community.name, community.description, community.exerciseId, community.ownerId, community.sigunguCode],
  );
  return result.insertId;
}

export async function updateCommunity(
  communityId: number,
  community: { name: string; description: string | null; exerciseId: number; sigunguCode: number },
): Promise<void> {
  await pool.query(
    'UPDATE Community SET community_name = ?, description = ?, exercise_id = ?, sigungu_code = ? WHERE community_id = ?',
    [community.name, community.description, community.exerciseId, community.sigunguCode, communityId],
  );
}

// 가입 정보·게시글·댓글은 FK의 ON DELETE CASCADE로 함께 삭제된다.
export async function deleteCommunity(communityId: number): Promise<void> {
  await pool.query('DELETE FROM Community WHERE community_id = ?', [communityId]);
}

export type CommunityRole = 'MEMBER' | 'ADMIN';

export async function isMember(memberId: number, communityId: number): Promise<boolean> {
  return (await findMemberRole(memberId, communityId)) !== undefined;
}

// 가입하지 않았으면 undefined
export async function findMemberRole(memberId: number, communityId: number): Promise<CommunityRole | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT role FROM Community_Member WHERE member_id = ? AND community_id = ?',
    [memberId, communityId],
  );
  return rows[0]?.role as CommunityRole | undefined;
}

export async function updateMemberRole(memberId: number, communityId: number, role: CommunityRole): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    'UPDATE Community_Member SET role = ? WHERE member_id = ? AND community_id = ?',
    [role, memberId, communityId],
  );
  return result.affectedRows;
}

export async function insertMembership(db: Db, memberId: number, communityId: number): Promise<void> {
  await db.query('INSERT INTO Community_Member (member_id, community_id) VALUES (?, ?)', [memberId, communityId]);
}

// 탈퇴. 그 회원이 이 커뮤니티에 쓴 게시글(과 댓글)은 CASCADE로 함께 삭제된다.
export async function deleteMembership(memberId: number, communityId: number): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    'DELETE FROM Community_Member WHERE member_id = ? AND community_id = ?',
    [memberId, communityId],
  );
  return result.affectedRows;
}

export async function findMembers(
  communityId: number,
): Promise<{ memberId: number; nickname: string; role: CommunityRole }[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT m.member_id AS memberId, m.nickname, cm.role
     FROM Community_Member cm JOIN Member m ON m.member_id = cm.member_id
     WHERE cm.community_id = ? ORDER BY m.nickname`,
    [communityId],
  );
  return rows as { memberId: number; nickname: string; role: CommunityRole }[];
}

// 이 회원이 이 커뮤니티에 쓴 글 수 (탈퇴 시 함께 지워질 글 수 안내용)
export async function countPosts(communityId: number, memberId: number): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM Post WHERE community_id = ? AND member_id = ?',
    [communityId, memberId],
  );
  return Number(rows[0]?.count ?? 0);
}
