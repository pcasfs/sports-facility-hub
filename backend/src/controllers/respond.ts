import type { Response } from 'express';

// 성공 응답 형식: { status: 'ok', data }
export function sendData(response: Response, data: unknown, status = 200): void {
  response.status(status).json({ status: 'ok', data });
}

export function sendNoContent(response: Response): void {
  response.status(204).end();
}
