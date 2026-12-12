import { Request, Response, NextFunction } from 'express';
import { query } from '../db/pool.js';

export interface AuthRequest extends Request {
  user?: { id: string; tenant_id: string; role: string; email: string };
  tenantId?: string;
  db?: (text: string, params?: any[]) => Promise<any>;
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const user = (req.session as any)?.user;
  if (!user) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
  }
  // Verify user is still active; deactivated users lose their session
  try {
    const result = await query(
      `SELECT is_active FROM users WHERE id = $1 AND tenant_id = $2`,
      [user.id, user.tenant_id]
    );
    if (result.rows.length === 0 || !result.rows[0].is_active) {
      (req.session as any).destroy?.(() => {});
      res.clearCookie('rto_sid');
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Account is deactivated' } });
    }
  } catch {
    return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Session validation failed' } });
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
