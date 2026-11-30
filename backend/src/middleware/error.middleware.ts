import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../utils/http-error.js';
import { mysqlErrorCode } from '../utils/mysql-error.js';

// 서비스에서 따로 처리하지 못한 DB 제약조건 위반을 사용자에게 알려줄 메시지
const mysqlErrors: Record<string, { status: number; message: string }> = {
  ER_DUP_ENTRY: { status: 409, message: '이미 존재하는 값입니다.' },
  ER_ROW_IS_REFERENCED_2: { status: 409, message: '연결된 데이터가 있어 삭제할 수 없습니다.' },
  ER_NO_REFERENCED_ROW_2: { status: 400, message: '존재하지 않는 항목을 참조하고 있습니다.' },
  // DB가 꺼져 있거나 접속 정보가 틀린 경우
  ECONNREFUSED: { status: 503, message: 'Database is unavailable' },
  ER_ACCESS_DENIED_ERROR: { status: 503, message: 'Database is unavailable' },
  ER_BAD_DB_ERROR: { status: 503, message: 'Database is unavailable' },
  PROTOCOL_CONNECTION_LOST: { status: 503, message: 'Database is unavailable' },
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({ status: 'error', message: error.message });
    return;
  }

  const type = typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;
  if (type === 'entity.parse.failed') {
    response.status(400).json({ status: 'error', message: 'Invalid JSON request body' });
    return;
  }
  if (type === 'entity.too.large') {
    response.status(413).json({ status: 'error', message: 'Request body is too large' });
    return;
  }

  const code = mysqlErrorCode(error);
  const known = code ? mysqlErrors[code] : undefined;
  if (known) {
    response.status(known.status).json({ status: 'error', message: known.message });
    return;
  }

  console.error('Unhandled API request error', code ?? '');
  response.status(500).json({ status: 'error', message: 'Internal server error' });
};
