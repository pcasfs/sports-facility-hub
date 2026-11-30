import type { Request, RequestHandler, Response } from 'express';
import { unauthorized } from '../utils/http-error.js';
import { verifyAccessToken } from '../utils/token.js';

declare global {
  namespace Express {
    interface Locals {
      memberId?: number;
    }
  }
}

function readBearerToken(request: Request): string | null {
  const header = request.get('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// 로그인이 필요한 API. 토큰이 없거나 올바르지 않으면 401
export const requireAuth: RequestHandler = (request, response, next) => {
  const token = readBearerToken(request);
  const memberId = token ? verifyAccessToken(token) : null;
  if (!memberId) {
    next(unauthorized());
    return;
  }
  response.locals.memberId = memberId;
  next();
};

// 비회원도 볼 수 있지만, 로그인했다면 가입 여부 등을 함께 알려주는 API
export const optionalAuth: RequestHandler = (request, response, next) => {
  const token = readBearerToken(request);
  const memberId = token ? verifyAccessToken(token) : null;
  if (memberId) response.locals.memberId = memberId;
  next();
};

export function currentMemberId(response: Response): number {
  const memberId = response.locals.memberId;
  if (!memberId) throw unauthorized();
  return memberId;
}

export function viewerMemberId(response: Response): number | null {
  return response.locals.memberId ?? null;
}
