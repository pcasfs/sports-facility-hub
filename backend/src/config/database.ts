import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  ...env.db,
  charset: 'utf8mb4',
  // DATETIME·DATE를 JS Date로 바꾸지 않고 'YYYY-MM-DD HH:MM:SS' 문자열 그대로 돌려준다.
  // Node 프로세스의 시간대에 따라 값이 어긋나는 문제를 막는다.
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 20,
  connectTimeout: 5000,
});

// DB가 Docker(UTC)든 로컬 MySQL(KST)이든 세션 시간대를 한국 시간으로 맞춘다.
// 그래서 DEFAULT CURRENT_TIMESTAMP와 NOW()가 항상 KST 기준이 된다.
// 'connection' 이벤트는 콜백 방식의 core 연결을 넘겨주므로 core pool에 등록한다.
pool.pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+09:00'", (error) => {
    if (error) console.error('Could not set database session time zone');
  });
});
