import type { RequestHandler } from 'express';
import { prisma } from '../../config/prisma.js';
import { AuthError, publicUser, tokenHash } from './auth.service.js';

export const cookieName = 'drixer_session';
export const cookieOptions = {httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/api'};
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token: unknown = req.cookies?.[cookieName];
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw new AuthError('Inicia sesión para continuar.', 401);
  const session = await prisma.session.findUnique({where: {tokenHash: tokenHash(token)}, include: {user: {select: publicUser}}});
  if (!session || session.expiresAt <= new Date()) throw new AuthError('Tu sesión terminó. Inicia sesión nuevamente.', 401);
  res.locals.userId = session.userId;
  res.locals.user = session.user;
  next();
};

export function rateLimit(limit: number, windowMs: number): RequestHandler {
  const buckets = new Map<string, {count: number; until: number}>();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
    const key = req.ip ?? 'unknown';
    const bucket = buckets.get(key) ?? {count: 0, until: now + windowMs};
    if (bucket.count >= limit || (!buckets.has(key) && buckets.size >= 5000)) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
      throw new AuthError('Demasiados intentos. Espera unos minutos y vuelve a intentarlo.', 429);
    }
    bucket.count++; buckets.set(key, bucket); next();
  };
}
