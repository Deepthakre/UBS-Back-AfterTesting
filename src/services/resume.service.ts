import { ResumeModel, IResume } from '../models/resume.model';
import { ResumeInput } from '../validators/resume.validator';

export const getResumeByUser = async (userId: string) => {
  return ResumeModel.findOne({ user: userId }).lean();
};

// Upsert — create on first save, update on every save after that.
export const saveResume = async (userId: string, data: ResumeInput) => {
  const resume = await ResumeModel.findOneAndUpdate(
    { user: userId },
    { $set: { ...data, user: userId } },
    { new: true, upsert: true, runValidators: true }
  );
  return resume;
};

export const deleteResume = async (userId: string) => {
  return ResumeModel.findOneAndDelete({ user: userId });
};