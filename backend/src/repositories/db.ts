import type { Connection } from 'mysql2/promise';

// pool 또는 트랜잭션 중인 연결. 저장소 함수는 둘 다 받을 수 있다.
export type Db = Connection;
