import { queryWithTenant } from '../db/pool.js';
export function tenantMiddleware(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
    }
    const tenantId = req.user.tenant_id;
    req.tenantId = tenantId;
    req.db = (text, params) => queryWithTenant(tenantId, text, params);
    next();
}
export { queryWithTenant } from '../db/pool.js';
//# sourceMappingURL=tenant.js.map