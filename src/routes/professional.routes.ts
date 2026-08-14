import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import {
  createProfessionalSchema,
  updateProfessionalSchema,
  listProfessionalsQuerySchema,
} from '../validators/professional.validator';
import {
  adminCreateProfessional,
  adminListProfessionals,
  adminUpdateProfessional,
  adminDeleteProfessional,
  getProfessionalsList,
  getProfessionalDetail,
} from '../controllers/professional.controller';

const router = Router();

// ---- Admin: manage lawyers/CAs ----
router.post('/admin', requireAuth, authorize('admin'), validate(createProfessionalSchema), adminCreateProfessional);
router.get('/admin', requireAuth, authorize('admin'), validate(listProfessionalsQuerySchema), adminListProfessionals);
router.patch('/admin/:id', requireAuth, authorize('admin'), validate(updateProfessionalSchema), adminUpdateProfessional);
router.delete('/admin/:id', requireAuth, authorize('admin'), adminDeleteProfessional);

// ---- Public ----
router.get('/', validate(listProfessionalsQuerySchema), getProfessionalsList);
router.get('/:id', getProfessionalDetail);

export default router;
