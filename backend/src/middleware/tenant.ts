import { AuthRequest } from './auth.js';
import { Request, Response, NextFunction } from 'express';
import { queryWithTenant } from '../db/pool.js';

export function tenantMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
  }
  const tenantId = req.user.tenant_id;
  req.tenantId = tenantId;
  req.db = (text: string, params?: any[]) => queryWithTenant(tenantId, text, params);
  next();
}

export { queryWithTenant } from '../db/pool.js';
