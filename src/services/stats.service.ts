import { UserModel } from '../models/user.model';
import { JobModel } from '../models/job.model';
import { ProfessionalModel } from '../models/professional.model';
import { WelfareSchemeModel } from '../models/welfareScheme.model';
/**
 * Platform-wide headline numbers shown on the Home dashboard
 * ("Members", "Jobs Posted"). Kept intentionally lightweight —
 * just counts, no aggregation pipelines — since this runs on
 * every Home screen load.
 */
export const getPlatformStats = async () => {
  const [membersCount, jobsCount] = await Promise.all([
    // Only count fully-registered members (excludes still-pending/unverified signups).
    UserModel.countDocuments({ status: 'active' }),
    // Total jobs ever posted on the platform (not just currently-active listings).
    JobModel.countDocuments({}),
  ]);

  return { membersCount, jobsCount };
};

/**
 * Kalyan hub headline numbers ("Lawyers", "CA", "Govt Welfare Schemes")
 * — replaces the old fake "Cases Filed / Resolved / Recovered" stats
 * with real, live directory counts.
 */
export const getKalyanStats = async () => {
  const [lawyersCount, caCount, schemesCount] = await Promise.all([
    ProfessionalModel.countDocuments({ type: 'lawyer', isActive: true }),
    ProfessionalModel.countDocuments({ type: 'ca', isActive: true }),
    WelfareSchemeModel.countDocuments({ isActive: true }),
  ]);

  return { lawyersCount, caCount, schemesCount };
};