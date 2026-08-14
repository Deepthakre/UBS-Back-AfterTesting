import { FilterQuery, Types } from 'mongoose';
import { LearningContentModel, ILearningContent } from '../models/learningContent.model';
import { ApiError } from '../utils/ApiError';
import { CreateLearningContentInput, UpdateLearningContentInput } from '../validators/learningContent.validator';

interface CreateParams {
  authorId: string;
  authorName: string;
  data: CreateLearningContentInput;
}

export const createLearningContent = async ({ authorId, authorName, data }: CreateParams) => {
  return LearningContentModel.create({
    ...data,
    authorId: new Types.ObjectId(authorId),
    authorName,
  });
};

interface ListParams {
  page: number;
  limit: number;
  category?: string;
  search?: string;
  activeOnly?: boolean;
}

export const listLearningContent = async ({ page, limit, category, search, activeOnly = true }: ListParams) => {
  const query: FilterQuery<ILearningContent> = {};
  if (activeOnly) query.isActive = true;
  if (category && category !== 'all') query.category = category as any;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    LearningContentModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    LearningContentModel.countDocuments(query),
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

export const getLearningContentById = async (id: string, incrementView = false) => {
  const content = incrementView
    ? await LearningContentModel.findOneAndUpdate(
        { _id: id, isActive: true },
        { $inc: { viewCount: 1 } },
        { new: true }
      )
    : await LearningContentModel.findById(id);

  if (!content) throw ApiError.notFound('Content not found');
  return content.toJSON();
};

export const updateLearningContent = async (id: string, data: UpdateLearningContentInput) => {
  const content = await LearningContentModel.findByIdAndUpdate(id, { $set: data }, { new: true });
  if (!content) throw ApiError.notFound('Content not found');
  return content.toJSON();
};

export const deleteLearningContent = async (id: string) => {
  const content = await LearningContentModel.findByIdAndDelete(id);
  if (!content) throw ApiError.notFound('Content not found');
};

export const markContentCompleted = async (id: string) => {
  const content = await LearningContentModel.findByIdAndUpdate(
    id,
    { $inc: { completionCount: 1 } },
    { new: true }
  );
  if (!content) throw ApiError.notFound('Content not found');
  return content.toJSON();
};
