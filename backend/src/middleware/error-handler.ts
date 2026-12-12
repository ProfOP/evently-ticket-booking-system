import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';
import { AppError } from '../errors/app-error.js';
import { env } from '../config/env.js';

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  void _next;
  if (error instanceof ZodError) {
    response.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'The request is invalid.', details: error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })) } });
    return;
  }
  if (error instanceof AppError) {
    response.status(error.status).json({ success: false, error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    response.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'A record with that unique value already exists.' } });
    return;
  }
  logger.error({ err: error }, 'Request failed');
  response.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: env.NODE_ENV === 'production' ? 'An unexpected error occurred.' : error instanceof Error ? error.message : 'An unexpected error occurred.' } });
};
