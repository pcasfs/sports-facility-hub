// mysql2가 던지는 오류에서 MySQL 오류 코드(ER_DUP_ENTRY 등)를 꺼낸다.
export function mysqlErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return undefined;
}

// UNIQUE 위반(ER_DUP_ENTRY)이 어떤 키에서 났는지 확인한다. 예: isDuplicateOn(error, 'uk_member_id')
export function isDuplicateOn(error: unknown, keyName: string): boolean {
  return (
    mysqlErrorCode(error) === 'ER_DUP_ENTRY' &&
    error instanceof Error &&
    error.message.includes(keyName)
  );
}
