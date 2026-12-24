import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

const logger = new Logger('HTTP');

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  const start = Date.now();
  const path = req.path; // no query string, so tokens are never logged
  res.setHeader('x-request-id', id);
  res.on('finish', () => {
    logger.log(`[${id}] ${req.method} ${path} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
}
