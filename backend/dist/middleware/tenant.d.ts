import { AuthRequest } from './auth.js';
import { Response, NextFunction } from 'express';
export declare function tenantMiddleware(req: AuthRequest, res: Response, next: NextFunction): Response<any, Record<string, any>> | undefined;
export { queryWithTenant } from '../db/pool.js';
//# sourceMappingURL=tenant.d.ts.map