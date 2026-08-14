import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import {
  createSchemeSchema,
  updateSchemeSchema,
  listSchemesQuerySchema,
  adminListSchemesQuerySchema,
} from '../validators/welfareScheme.validator';
import {
  adminCreateScheme,
  adminGetSchemesList,
  adminUpdateScheme,
  adminDeleteScheme,
  getSchemesList,
  getSchemeDetail,
} from '../controllers/welfareScheme.controller';

const router = Router();

// ---- Admin: manage schemes ----
router.post('/admin', requireAuth, authorize('admin'), validate(createSchemeSchema), adminCreateScheme);
router.get('/admin', requireAuth, authorize('admin'), validate(adminListSchemesQuerySchema), adminGetSchemesList);
router.patch('/admin/:id', requireAuth, authorize('admin'), validate(updateSchemeSchema), adminUpdateScheme);
router.delete('/admin/:id', requireAuth, authorize('admin'), adminDeleteScheme);

// ---- Public ----
router.get('/', validate(listSchemesQuerySchema), getSchemesList);
router.get('/:id', getSchemeDetail);

export default router;
