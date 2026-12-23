import { Router } from 'express';
import authRouter from './auth.routes.js';
import userRouter from './user.routes.js';
import ticketRouter from './ticket.routes.js';
import mentorRouter from './mentor.routes.js';
import submissionRouter from './submission.routes.js';
import submissionListRouter from './submission-list.routes.js';
import profileRouter from './profile.routes.js';
import subscriptionRouter from './subscription.routes.js';
import paymentRouter from './payment.routes.js';
import githubRouter from './github.routes.js';
import webhookRouter from './webhook.routes.js';
import adminRouter from './admin.routes.js';
import certificateRouter from './certificate.routes.js';
import publicCertificateRouter from './public/certificate.routes.js';
import contactRouter from './public/contact.routes.js';
import feedbackRouter from './feedback.routes.js';
import internalRouter from './internal.routes.js';

const router = Router();

// Doc 7 §7.9 Phase 9 Item 80 & Doc 14 §14.7 — Route registrations under /api/v1 prefix:
router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/tickets', ticketRouter);
router.use('/tickets', mentorRouter);
router.use('/tickets', submissionRouter);
router.use('/submissions', submissionListRouter);
router.use('/profile', profileRouter);
router.use('/subscriptions', subscriptionRouter);
router.use('/payments', paymentRouter);
router.use('/github', githubRouter);
router.use('/webhooks', webhookRouter);

// Product phase routers (Doc 14 §14.7, Sub-issue #394)
router.use('/admin', adminRouter);
router.use('/certificates', certificateRouter);
router.use('/public/certificates', publicCertificateRouter);
router.use('/public/contact', contactRouter);
router.use('/feedback', feedbackRouter);
router.use('/internal', internalRouter);

export default router;
