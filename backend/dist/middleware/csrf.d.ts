import { AuthRequest } from './auth.js';
import { Response, NextFunction } from 'express';
export declare function csrfMiddleware(req: AuthRequest, res: Response, next: NextFunction): void | Response<any, Record<string, any>>;
export declare function getCsrfToken(req: AuthRequest): string;
//# sourceMappingURL=csrf.d.ts.map