import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { getMyDigitalId, scanVerify } from '../controllers/digitalId.controller';

const router = Router();

router.get('/me', requireAuth, getMyDigitalId);
router.get('/verify/:ubsId', requireAuth, scanVerify);

export default router;