import type { PoolConnection } from 'mysql2/promise';
import { pool } from '../config/database.js';

// work 안의 쿼리를 하나의 트랜잭션으로 묶는다. 오류가 나면 모두 되돌린다.
export async function withTransaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}
