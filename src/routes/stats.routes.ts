import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { getKalyanHubStats } from '../controllers/stats.controller';

const router = Router();

router.get('/kalyan', requireAuth, getKalyanHubStats);

export default router;