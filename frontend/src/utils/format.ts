// 백엔드가 주는 'YYYY-MM-DD HH:MM:SS'(한국 시간)를 'YYYY.MM.DD HH:MM'으로 보여준다.
export function formatDateTime(value: string): string {
  return value.slice(0, 16).replace(/-/g, '.');
}

export function formatDate(value: string): string {
  return value.slice(0, 10).replace(/-/g, '.');
}

// 한국 시간 기준 오늘 (YYYY-MM-DD). 생년월일 입력의 최댓값으로 쓴다.
export function todayInKorea(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
