import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import { getHomeDashboard, getAdminOverview, getAdminStats } from '../controllers/home.controller';

const router = Router();

// Only registered & phone-verified users (role: user or admin) can access.
router.get('/', requireAuth, getHomeDashboard);

// Only admins can access this one.
router.get('/admin', requireAuth, authorize('admin'), getAdminOverview);
router.get('/admin/stats', requireAuth, authorize('admin'), getAdminStats);
export default router;


