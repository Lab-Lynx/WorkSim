import { Router } from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import requireAdmin from '../middlewares/admin.middleware.js';
import { adminLimiter } from '../middlewares/rateLimiter.middleware.js';
import adminAuditRoutes from './admin/audit.routes.js';
import adminCertificateRoutes from './admin/certificate.routes.js';
import adminContactRoutes from './admin/contact.routes.js';
import adminFeedbackRoutes from './admin/feedback.routes.js';
import adminOverviewRoutes from './admin/overview.routes.js';
import adminPayeeAccountRoutes from './admin/payee-account.routes.js';
import adminPaymentRoutes from './admin/payment.routes.js';
import adminUserRoutes from './admin/user.routes.js';

const router = Router();

// All admin routes require authenticated session, admin role, and admin rate limiter
router.use(authMiddleware, requireAdmin, adminLimiter);

// EP-40
router.use('/overview', adminOverviewRoutes);

// EP-41 to EP-44
router.use('/payments', adminPaymentRoutes);

// The accounts users pay into
router.use('/payee-accounts', adminPayeeAccountRoutes);

// EP-45 to EP-48
router.use('/users', adminUserRoutes);

// EP-49
router.use('/certificates', adminCertificateRoutes);

// EP-50
router.use('/audit-log', adminAuditRoutes);

// EP-57
router.use('/feedback', adminFeedbackRoutes);

// EP-66: the public contact form, read in the same place as the feedback
router.use('/contact-messages', adminContactRoutes);

export default router;
