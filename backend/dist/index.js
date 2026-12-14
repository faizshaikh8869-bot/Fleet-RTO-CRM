import express from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { closePool } from './db/pool.js';
import authRoutes from './modules/auth/routes.js';
import userRoutes from './modules/users/routes.js';
import clientRoutes from './modules/clients/routes.js';
import vehicleRoutes from './modules/vehicles/routes.js';
import documentTypeRoutes from './modules/document-types/routes.js';
import documentRoutes from './modules/documents/routes.js';
import renewalRoutes from './modules/renewals/routes.js';
import dashboardRoutes from './modules/dashboard/routes.js';
import reminderRuleRoutes from './modules/reminder-rules/routes.js';
import reminderRoutes from './modules/reminders/routes.js';
import webhookRoutes from './modules/webhooks/routes.js';
import { authMiddleware } from './middleware/auth.js';
import { tenantMiddleware } from './middleware/tenant.js';
import { csrfMiddleware } from './middleware/csrf.js';
const app = express();
app.set('trust proxy', 1);
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(session({
    name: 'rto_sid',
    secret: process.env.SESSION_SECRET || 'dev-secret-change-me-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
    },
}));
// Rate limit auth endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' } },
});
// CSRF on state-changing methods (exempt public auth routes and webhooks)
app.use((req, res, next) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) && !req.path.startsWith('/api/v1/auth') && !req.path.startsWith('/api/v1/webhooks')) {
        return csrfMiddleware(req, res, next);
    }
    next();
});
// Public auth routes (register, login are public; logout, me check session internally)
app.use('/api/v1/auth', authLimiter, authRoutes);
// Public webhook routes (no auth - called by external messaging providers)
// Must be registered BEFORE the /api/v1 protected prefix mount so authMiddleware doesn't intercept
app.use('/api/v1/webhooks', webhookRoutes);
// Protected routes require auth + tenant context
app.use('/api/v1/users', authMiddleware, tenantMiddleware, userRoutes);
app.use('/api/v1/clients', authMiddleware, tenantMiddleware, clientRoutes);
app.use('/api/v1/vehicles', authMiddleware, tenantMiddleware, vehicleRoutes);
app.use('/api/v1/document-types', authMiddleware, tenantMiddleware, documentTypeRoutes);
app.use('/api/v1', authMiddleware, tenantMiddleware, documentRoutes);
app.use('/api/v1', authMiddleware, tenantMiddleware, renewalRoutes);
app.use('/api/v1', authMiddleware, tenantMiddleware, dashboardRoutes);
app.use('/api/v1', authMiddleware, tenantMiddleware, reminderRuleRoutes);
app.use('/api/v1', authMiddleware, tenantMiddleware, reminderRoutes);
app.get('/health', (_req, res) => res.json({ ok: true }));
process.on('SIGTERM', () => closePool());
process.on('SIGINT', () => closePool());
export default app;
//# sourceMappingURL=index.js.map