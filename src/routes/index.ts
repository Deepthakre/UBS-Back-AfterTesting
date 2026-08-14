import { Router } from 'express';
import authRoutes from './auth.routes';
import homeRoutes from './home.routes';
import businessRoutes from './business.routes';
import jobRoutes from './job.routes';
import learningContentRoutes from './learningContent.routes';
import professionalRoutes from './professional.routes';
import welfareSchemeRoutes from './welfareScheme.routes';
import notificationRoutes from './notification.routes';
import digitalIdRoutes from './digitalId.routes';
import resumeRoutes from './resume.routes';
import statsRoutes from './stats.routes'; 
const router = Router();

router.use('/auth', authRoutes);
router.use('/home', homeRoutes);
router.use('/business', businessRoutes);
router.use('/jobs', jobRoutes);
router.use('/pathshala', learningContentRoutes);
router.use('/professionals', professionalRoutes);
router.use('/schemes', welfareSchemeRoutes);
router.use('/notifications', notificationRoutes);
router.use('/digital-id', digitalIdRoutes);
router.use('/resume', resumeRoutes);
router.use('/stats', statsRoutes);  
router.get('/health', (_req, res) => {
  res.status(200).json({ success: true, message: 'OK', timestamp: new Date().toISOString() });
});

export default router;