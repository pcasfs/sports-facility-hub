import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signAccessToken(memberId: number): string {
  return jwt.sign({}, env.jwt.secret, {
    algorithm: 'HS256',
    subject: String(memberId),
    expiresIn: env.jwt.expiresInSeconds,
  });
}

// 서명이 맞고 만료되지 않은 토큰이면 회원 번호를, 아니면 null을 돌려준다.
export function verifyAccessToken(token: string): number | null {
  try {
    const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
    if (typeof payload === 'object' && typeof payload.sub === 'string' && /^[1-9]\d*$/.test(payload.sub)) {
      return Number(payload.sub);
    }
  } catch {
    // 위조·만료된 토큰
  }
  return null;
}
