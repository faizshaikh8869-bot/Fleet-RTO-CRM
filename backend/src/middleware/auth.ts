import { Request, Response, NextFunction } from 'express';

export interface AuthRequest extends Request {
  user?: { id: string; tenant_id: string; role: string; email: string };
  tenantId?: string;
  db?: (text: string, params?: any[]) => Promise<any>;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const user = (req.session as any)?.user;
  if (!user) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
  }
  req.user = user;
  next();
}

export function requireRole(...allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    next();
  };
}
