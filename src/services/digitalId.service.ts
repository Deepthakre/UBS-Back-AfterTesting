import crypto from 'crypto';
import { UserModel } from '../models/user.model';

// No confusing characters (0/O, 1/I) — easier to read/type off a printed card.
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomCode = (len: number): string => {
  let out = '';
  for (let i = 0; i < len; i++) out += CHARS[crypto.randomInt(0, CHARS.length)];
  return out;
};

const generateUniqueUbsId = async (): Promise<string> => {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `UBS-MH-${year}-${randomCode(6)}`;
    const exists = await UserModel.exists({ ubsId: candidate });
    if (!exists) return candidate;
  }
  throw new Error('Could not generate a unique ubs ID after multiple attempts');
};

/**
 * Returns the user's ubs ID, generating + persisting one on first call
 * if they don't already have one (covers accounts created before this
 * feature existed — no migration script needed).
 */
export const ensureUbsId = async (userId: string): Promise<string> => {
  const user = await UserModel.findById(userId);
  if (!user) throw new Error('User not found');
  if (user.ubsId) return user.ubsId;

  const ubsId = await generateUniqueUbsId();
  user.ubsId = ubsId;
  await user.save();
  return ubsId;
};

export const getDigitalIdCard = async (userId: string) => {
  const ubsId = await ensureUbsId(userId);
  const user = await UserModel.findById(userId);
  if (!user) throw new Error('User not found');

  return {
    ubsId,
    name: user.name,
    phone: user.phone,
    avatar: user.avatar,
    role: user.role,
    verificationStatus: user.verificationStatus,
    trustScore: user.trustScore,
    homeState: user.homeState,
    currentCity: user.currentCity,
    joinedAt: user.createdAt,
    status: user.status,
  };
};

/**
 * Looks up a user by their scanned ubs ID. Requires the SCANNER to be
 * logged in (see route) — this is deliberately not a fully public,
 * unauthenticated endpoint, since it returns another person's details.
 */
export const verifyByUbsId = async (ubsId: string) => {
  const user = await UserModel.findOne({ ubsId: ubsId.toUpperCase() });
  if (!user) return null;

  return {
    ubsId: user.ubsId,
    name: user.name,
    phone: user.phone,
    avatar: user.avatar,
    role: user.role,
    verificationStatus: user.verificationStatus,
    trustScore: user.trustScore,
    homeState: user.homeState,
    currentCity: user.currentCity,
    joinedAt: user.createdAt,
    status: user.status,
    isPhoneVerified: user.isPhoneVerified,
  };
};