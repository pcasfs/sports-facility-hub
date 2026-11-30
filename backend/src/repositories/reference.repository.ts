import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';

export interface Sido {
  sidoCode: number;
  sidoName: string;
}

export interface Sigungu {
  sigunguCode: number;
  sigunguName: string;
  sidoCode: number;
}

export interface Exercise {
  exerciseId: number;
  exerciseName: string;
}

export async function findAllSido(): Promise<Sido[]> {
  const [rows] = await pool.query<(Sido & RowDataPacket)[]>(
    'SELECT sido_code AS sidoCode, sido_name AS sidoName FROM sido ORDER BY sido_code',
  );
  return rows;
}

export async function findSigunguBySido(sidoCode: number): Promise<Sigungu[]> {
  const [rows] = await pool.query<(Sigungu & RowDataPacket)[]>(
    `SELECT sigungu_code AS sigunguCode, sigungu_name AS sigunguName, sido_code AS sidoCode
     FROM sigungu WHERE sido_code = ? ORDER BY sigungu_name`,
    [sidoCode],
  );
  return rows;
}

export async function sigunguExists(sigunguCode: number): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT 1 FROM sigungu WHERE sigungu_code = ?', [sigunguCode]);
  return rows.length > 0;
}

export async function findAllExercises(): Promise<Exercise[]> {
  const [rows] = await pool.query<(Exercise & RowDataPacket)[]>(
    'SELECT exercise_id AS exerciseId, exercise_name AS exerciseName FROM Exercise_list ORDER BY exercise_name',
  );
  return rows;
}

// 주어진 번호 중 실제로 있는 운동 종목 수
export async function countExistingExercises(exerciseIds: number[]): Promise<number> {
  if (exerciseIds.length === 0) return 0;
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM Exercise_list WHERE exercise_id IN (?)',
    [exerciseIds],
  );
  return Number(rows[0]?.count ?? 0);
}
