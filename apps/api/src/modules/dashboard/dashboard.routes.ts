import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { adminDashboardHandler, studentDashboardHandler } from './dashboard.controller.js';

const router = Router();

router.get('/admin', authenticate, requireRole('ADMIN'), adminDashboardHandler);
router.get('/student', authenticate, requireRole('STUDENT'), studentDashboardHandler);

export const dashboardRouter = router;
