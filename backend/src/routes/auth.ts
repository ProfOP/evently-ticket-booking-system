import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export const authRouter = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.NODE_ENV === 'test' ? 1000 : 30, standardHeaders: 'draft-8', legacyHeaders: false });
const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(10).max(128),
});
const loginSchema = z.object({ email: z.email().transform((value) => value.trim().toLowerCase()), password: z.string().min(1).max(128) });

function publicUser(user: { id: string; name: string; email: string; role: 'USER' | 'ADMIN'; createdAt: Date }) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt.toISOString() };
}

function tokenFor(user: { id: string; role: 'USER' | 'ADMIN' }) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, { subject: user.id, expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] });
}

authRouter.post('/register', authLimiter, asyncHandler(async (request, response) => {
  const input = registerSchema.parse(request.body);
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await prisma.user.create({ data: { name: input.name, email: input.email, passwordHash, role: 'USER' } });
    response.status(201).json({ success: true, data: { user: publicUser(user), token: tokenFor(user) } });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    throw error;
  }
}));

authRouter.post('/login', authLimiter, asyncHandler(async (request, response) => {
  const input = loginSchema.parse(request.body);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  response.json({ success: true, data: { user: publicUser(user), token: tokenFor(user) } });
}));
