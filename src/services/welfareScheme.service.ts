import { FilterQuery, Types } from 'mongoose';
import { WelfareSchemeModel, IWelfareScheme } from '../models/welfareScheme.model';
import { ApiError } from '../utils/ApiError';
import { CreateSchemeInput, UpdateSchemeInput } from '../validators/welfareScheme.validator';

interface CreateParams {
  createdBy: string;
  data: CreateSchemeInput;
}

export const createScheme = async ({ createdBy, data }: CreateParams) => {
  return WelfareSchemeModel.create({
    ...data,
    lastUpdated: data.lastUpdated ? new Date(data.lastUpdated) : new Date(),
    createdBy: new Types.ObjectId(createdBy),
  });
};

interface ListParams {
  page: number;
  limit: number;
  category?: string;
  search?: string;
  status?: 'active' | 'inactive';
  activeOnly?: boolean;
}

export const listSchemes = async ({ page, limit, category, search, status, activeOnly = true }: ListParams) => {
  const query: FilterQuery<IWelfareScheme> = {};
  if (activeOnly) query.isActive = true;
  if (status === 'active') query.isActive = true;
  if (status === 'inactive') query.isActive = false;
  if (category && category !== 'all') query.category = category as any;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameHi: { $regex: search, $options: 'i' } },
      { shortDescription: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    WelfareSchemeModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    WelfareSchemeModel.countDocuments(query),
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

export const getSchemeById = async (id: string, incrementView = false) => {
  const scheme = incrementView
    ? await WelfareSchemeModel.findOneAndUpdate({ _id: id, isActive: true }, { $inc: { viewCount: 1 } }, { new: true })
    : await WelfareSchemeModel.findById(id);

  if (!scheme) throw ApiError.notFound('Scheme not found');
  return scheme.toJSON();
};

export const updateScheme = async (id: string, data: UpdateSchemeInput) => {
  const payload: Record<string, unknown> = { ...data };
  if (data.lastUpdated) payload.lastUpdated = new Date(data.lastUpdated);

  const scheme = await WelfareSchemeModel.findByIdAndUpdate(id, { $set: payload }, { new: true });
  if (!scheme) throw ApiError.notFound('Scheme not found');
  return scheme.toJSON();
};

export const deleteScheme = async (id: string) => {
  const scheme = await WelfareSchemeModel.findByIdAndDelete(id);
  if (!scheme) throw ApiError.notFound('Scheme not found');
};
