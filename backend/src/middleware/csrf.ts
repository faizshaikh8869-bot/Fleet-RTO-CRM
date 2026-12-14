import { AuthRequest } from './auth.js';
import { Request, Response, NextFunction } from 'express';

const csrfExemptPaths = new Set(['/api/v1/auth/csrf-token']);

export function csrfMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  if (csrfExemptPaths.has(req.path)) {
    return next();
  }
  const session = req.session as any;
  const user = session.user;
  // Skip CSRF for unauthenticated requests; let authMiddleware return 401
  if (!user) {
    return next();
  }
  const tokenFromHeader = req.headers['x-csrf-token'] as string;
  const tokenFromSession = session.csrfToken;

  if (!tokenFromSession) {
    session.csrfToken = crypto.randomUUID();
  }

  if (!tokenFromHeader || tokenFromHeader !== tokenFromSession) {
    return res.status(403).json({
      error: { code: 'CSRF_ERROR', message: 'Missing or invalid CSRF token' },
      csrfToken: session.csrfToken,
    });
  }

  next();
}

export function getCsrfToken(req: AuthRequest): string {
  const session = req.session as any;
  if (!session.csrfToken) {
    session.csrfToken = crypto.randomUUID();
  }
  return session.csrfToken;
}
