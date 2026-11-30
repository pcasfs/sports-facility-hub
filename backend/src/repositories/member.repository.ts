import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { Db } from './db.js';
import type { Exercise } from './reference.repository.js';

export interface NewMember {
  loginId: string;
  passwordHash: string;
  nickname: string;
  name: string;
  gender: 'M' | 'F' | null;
  birthDate: string | null;
  sigunguCode: number | null;
  detailAddress: string | null;
}

export interface MemberProfile {
  memberId: number;
  loginId: string;
  nickname: string;
  name: string;
  gender: 'M' | 'F' | null;
  birthDate: string | null;
  sidoCode: number | null;
  sidoName: string | null;
  sigunguCode: number | null;
  sigunguName: string | null;
  detailAddress: string | null;
}

export async function insertMember(db: Db, member: NewMember): Promise<number> {
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO Member (id, password, nickname, name, gender, birth_date, sigungu_code, detail_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      member.loginId,
      member.passwordHash,
      member.nickname,
      member.name,
      member.gender,
      member.birthDate,
      member.sigunguCode,
      member.detailAddress,
    ],
  );
  return result.insertId;
}

export async function loginIdExists(loginId: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT 1 FROM Member WHERE id = ?', [loginId]);
  return rows.length > 0;
}

// exceptMemberId: 닉네임 변경 시 자기 자신은 제외
export async function nicknameExists(nickname: string, exceptMemberId?: number): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT 1 FROM Member WHERE nickname = ? AND member_id <> ?',
    [nickname, exceptMemberId ?? 0],
  );
  return rows.length > 0;
}

export async function findCredentialByLoginId(
  loginId: string,
): Promise<{ memberId: number; passwordHash: string; nickname: string } | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT member_id AS memberId, password AS passwordHash, nickname FROM Member WHERE id = ?',
    [loginId],
  );
  return rows[0] as { memberId: number; passwordHash: string; nickname: string } | undefined;
}

export async function findPasswordHash(memberId: number): Promise<string | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT password FROM Member WHERE member_id = ?', [memberId]);
  return rows[0]?.password as string | undefined;
}

export async function findProfile(memberId: number): Promise<MemberProfile | undefined> {
  const [rows] = await pool.query<(MemberProfile & RowDataPacket)[]>(
    `SELECT m.member_id AS memberId, m.id AS loginId, m.nickname, m.name, m.gender,
            m.birth_date AS birthDate, s.sido_code AS sidoCode, s.sido_name AS sidoName,
            g.sigungu_code AS sigunguCode, g.sigungu_name AS sigunguName, m.detail_address AS detailAddress
     FROM Member m
     LEFT JOIN sigungu g ON g.sigungu_code = m.sigungu_code
     LEFT JOIN sido s ON s.sido_code = g.sido_code
     WHERE m.member_id = ?`,
    [memberId],
  );
  return rows[0];
}

export async function updateNickname(memberId: number, nickname: string): Promise<void> {
  await pool.query('UPDATE Member SET nickname = ? WHERE member_id = ?', [nickname, memberId]);
}

export async function updatePassword(memberId: number, passwordHash: string): Promise<void> {
  await pool.query('UPDATE Member SET password = ? WHERE member_id = ?', [passwordHash, memberId]);
}

export async function updateAddress(
  memberId: number,
  sigunguCode: number | null,
  detailAddress: string | null,
): Promise<void> {
  await pool.query('UPDATE Member SET sigungu_code = ?, detail_address = ? WHERE member_id = ?', [
    sigunguCode,
    detailAddress,
    memberId,
  ]);
}

export async function findFavorExercises(memberId: number): Promise<Exercise[]> {
  const [rows] = await pool.query<(Exercise & RowDataPacket)[]>(
    `SELECT e.exercise_id AS exerciseId, e.exercise_name AS exerciseName
     FROM Member_favor f JOIN Exercise_list e ON e.exercise_id = f.exercise_id
     WHERE f.member_id = ? ORDER BY e.exercise_name`,
    [memberId],
  );
  return rows;
}

// 관심 종목을 통째로 바꾼다. 트랜잭션 안에서 호출해야 한다.
export async function replaceFavorExercises(db: Db, memberId: number, exerciseIds: number[]): Promise<void> {
  await db.query('DELETE FROM Member_favor WHERE member_id = ?', [memberId]);
  if (exerciseIds.length === 0) return;
  await db.query('INSERT INTO Member_favor (member_id, exercise_id) VALUES ?', [
    exerciseIds.map((exerciseId) => [memberId, exerciseId]),
  ]);
}
