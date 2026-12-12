import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';

export interface AuthenticatedRequest extends Request {
  auth?: { userId: string; role: 'USER' | 'ADMIN' };
}

export function authenticate(request: AuthenticatedRequest, _response: Response, next: NextFunction) {
  const authorization = request.header('authorization');
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return next(new AppError(401, 'UNAUTHENTICATED', 'A valid bearer token is required.'));
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === 'string' || !payload.sub || (payload.role !== 'USER' && payload.role !== 'ADMIN')) {
      throw new Error('Invalid claims');
    }
    request.auth = { userId: payload.sub, role: payload.role };
    return next();
  } catch {
    return next(new AppError(401, 'UNAUTHENTICATED', 'The bearer token is invalid or expired.'));
  }
}

export function requireAdmin(request: AuthenticatedRequest, _response: Response, next: NextFunction) {
  if (request.auth?.role !== 'ADMIN') return next(new AppError(403, 'FORBIDDEN', 'Administrator access is required.'));
  return next();
}
