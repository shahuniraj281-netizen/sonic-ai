import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getDb, UserRecord } from '../database/connection.js';

export interface AuthRequest extends Request {
  user?: UserRecord;
}

export function getJwtSecret(): string {
  return process.env.SESSION_SECRET || 'sonic-ai-dev-session-secret-change-in-production';
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: '7d' });
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, getJwtSecret()) as { sub?: string };
    if (!payload.sub) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    const user = getDb().users.find((u) => u.id === payload.sub);
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(authHeader.slice(7), getJwtSecret()) as { sub?: string };
      if (payload.sub) {
        req.user = getDb().users.find((u) => u.id === payload.sub);
      }
    } catch {
      // Ignore invalid optional token
    }
  }
  next();
}
