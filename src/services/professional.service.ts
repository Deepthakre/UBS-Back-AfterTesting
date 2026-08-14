import { FilterQuery, Types } from 'mongoose';
import { ProfessionalModel, IProfessional } from '../models/professional.model';
import { ApiError } from '../utils/ApiError';
import { CreateProfessionalInput, UpdateProfessionalInput } from '../validators/professional.validator';

interface CreateParams {
  addedBy: string;
  data: CreateProfessionalInput;
}

export const createProfessional = async ({ addedBy, data }: CreateParams) => {
  return ProfessionalModel.create({ ...data, addedBy: new Types.ObjectId(addedBy) });
};

interface ListParams {
  page: number;
  limit: number;
  type?: 'lawyer' | 'ca';
  specialization?: string;
  search?: string;
  activeOnly?: boolean;
}

export const listProfessionals = async ({
  page,
  limit,
  type,
  specialization,
  search,
  activeOnly = true,
}: ListParams) => {
  const query: FilterQuery<IProfessional> = {};
  if (activeOnly) query.isActive = true;
  if (type) query.type = type;
  if (specialization && specialization !== 'all') query.specializations = specialization;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { location: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    ProfessionalModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    ProfessionalModel.countDocuments(query),
  ]);

  return {
    items: items.map((i) => i.toJSON()),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
      hasNextPage: skip + items.length < total,
      hasPrevPage: safePage > 1,
    },
  };
};

export const getProfessionalById = async (id: string) => {
  const professional = await ProfessionalModel.findById(id);
  if (!professional) throw ApiError.notFound('Not found');
  return professional.toJSON();
};

export const updateProfessional = async (id: string, data: UpdateProfessionalInput) => {
  const professional = await ProfessionalModel.findByIdAndUpdate(id, { $set: data }, { new: true });
  if (!professional) throw ApiError.notFound('Not found');
  return professional.toJSON();
};

export const deleteProfessional = async (id: string) => {
  const professional = await ProfessionalModel.findByIdAndDelete(id);
  if (!professional) throw ApiError.notFound('Not found');
};
