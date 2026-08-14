import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import {
  createProfessional,
  listProfessionals,
  getProfessionalById,
  updateProfessional,
  deleteProfessional,
} from '../services/professional.service';
import { CreateProfessionalInput, UpdateProfessionalInput } from '../validators/professional.validator';

// ===================================================================
// POST /professionals/admin   Admin-only. Adds a new lawyer/CA.
// ===================================================================
export const adminCreateProfessional = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as CreateProfessionalInput;
  const professional = await createProfessional({ addedBy: req.user!.id, data });
  res.status(201).json(new ApiResponse(201, `${data.type === 'lawyer' ? 'Lawyer' : 'CA'} added successfully`, professional.toJSON()));
});

// ===================================================================
// GET /professionals/admin?page=&limit=&type=&search=
// Admin-only — includes inactive entries too, for management.
// ===================================================================
export const adminListProfessionals = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const type = req.query.type as 'lawyer' | 'ca' | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listProfessionals({ page, limit, type, search, activeOnly: false });
  res.status(200).json(new ApiResponse(200, 'Fetched', { items, pagination }));
});

// ===================================================================
// PATCH /professionals/admin/:id   Admin-only. Edit an entry.
// ===================================================================
export const adminUpdateProfessional = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as UpdateProfessionalInput;
  const professional = await updateProfessional(req.params.id, data);
  res.status(200).json(new ApiResponse(200, 'Updated successfully', professional));
});

// ===================================================================
// DELETE /professionals/admin/:id   Admin-only.
// ===================================================================
export const adminDeleteProfessional = asyncHandler(async (req: Request, res: Response) => {
  await deleteProfessional(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Deleted successfully'));
});

// ===================================================================
// GET /professionals?page=&limit=&type=lawyer|ca&specialization=&search=
// Public — active entries only. Powers /kalyan/lawyers and /kalyan/ca.
// ===================================================================
export const getProfessionalsList = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const type = req.query.type as 'lawyer' | 'ca' | undefined;
  const specialization = req.query.specialization as string | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listProfessionals({ page, limit, type, specialization, search });
  res.status(200).json(new ApiResponse(200, 'Fetched', { items, pagination }));
});

// ===================================================================
// GET /professionals/:id   Public — single profile detail.
// ===================================================================
export const getProfessionalDetail = asyncHandler(async (req: Request, res: Response) => {
  const professional = await getProfessionalById(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Fetched', professional));
});
