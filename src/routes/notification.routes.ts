import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { getMyNotifications, markOneRead, markAllRead } from '../controllers/notification.controller';

const router = Router();

router.get('/', requireAuth, getMyNotifications);
router.patch('/read-all', requireAuth, markAllRead);
router.patch('/:id/read', requireAuth, markOneRead);

export default router;