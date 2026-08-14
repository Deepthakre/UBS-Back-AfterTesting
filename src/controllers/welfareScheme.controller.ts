import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import {
  createScheme,
  listSchemes,
  getSchemeById,
  updateScheme,
  deleteScheme,
} from '../services/welfareScheme.service';
import { CreateSchemeInput, UpdateSchemeInput } from '../validators/welfareScheme.validator';

// ===================================================================
// POST /schemes/admin   Admin-only. Adds a new welfare scheme.
// ===================================================================
export const adminCreateScheme = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as CreateSchemeInput;
  const scheme = await createScheme({ createdBy: req.user!.id, data });
  res.status(201).json(new ApiResponse(201, 'Scheme added successfully', scheme.toJSON()));
});

// ===================================================================
// GET /schemes/admin?page=&limit=&category=&status=&search=
// Admin-only — includes inactive schemes, for management.
// ===================================================================
export const adminGetSchemesList = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const category = req.query.category as string | undefined;
  const status = req.query.status as 'active' | 'inactive' | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listSchemes({ page, limit, category, status, search, activeOnly: false });
  res.status(200).json(new ApiResponse(200, 'Schemes fetched', { items, pagination }));
});

// ===================================================================
// PATCH /schemes/admin/:id
// Admin-only. Edits a scheme (also used for publish/unpublish via isActive).
// ===================================================================
export const adminUpdateScheme = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as UpdateSchemeInput;
  const scheme = await updateScheme(req.params.id, data);
  res.status(200).json(new ApiResponse(200, 'Scheme updated successfully', scheme));
});

// ===================================================================
// DELETE /schemes/admin/:id   Admin-only.
// ===================================================================
export const adminDeleteScheme = asyncHandler(async (req: Request, res: Response) => {
  await deleteScheme(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Scheme deleted successfully'));
});

// ===================================================================
// GET /schemes?page=&limit=&category=&search=
// Public — active schemes only. Powers the "Show More" (5-at-a-time)
// list on the Govt Welfare Schemes screen.
// ===================================================================
export const getSchemesList = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 5;
  const category = req.query.category as string | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listSchemes({ page, limit, category, search });
  res.status(200).json(new ApiResponse(200, 'Schemes fetched', { items, pagination }));
});

// ===================================================================
// GET /schemes/:id   Public — single scheme detail (increments views).
// ===================================================================
export const getSchemeDetail = asyncHandler(async (req: Request, res: Response) => {
  const scheme = await getSchemeById(req.params.id, true);
  res.status(200).json(new ApiResponse(200, 'Scheme fetched', scheme));
});
