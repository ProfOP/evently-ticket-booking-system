import type { NextFunction, Request, Response } from 'express';

type Handler = (request: Request, response: Response, next: NextFunction) => Promise<unknown>;

export const asyncHandler = (handler: Handler) => (request: Request, response: Response, next: NextFunction) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};
