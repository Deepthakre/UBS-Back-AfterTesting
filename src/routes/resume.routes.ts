import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { getMyResume, upsertMyResume, removeMyResume } from '../controllers/resume.controller';

const router = Router();

router.get('/me', requireAuth, getMyResume);
router.put('/me', requireAuth, upsertMyResume);
router.delete('/me', requireAuth, removeMyResume);

export default router;