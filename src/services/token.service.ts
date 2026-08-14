import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { RefreshTokenModel } from '../models/refreshToken.model';
import { Role } from '../models/user.model';
import { sha256 } from '../utils/generateOtp';
import { ApiError } from '../utils/ApiError';

export interface AccessTokenPayload extends JwtPayload {
  sub: string; // user id
  phone: string;
  role: Role;
  type: 'access';
}

export interface RefreshTokenPayload extends JwtPayload {
  sub: string; // user id
  deviceId: string;
  type: 'refresh';
}

const ACCESS_OPTS: SignOptions = { expiresIn: env.JWT_ACCESS_EXPIRES_IN as any };
const REFRESH_OPTS: SignOptions = { expiresIn: env.JWT_REFRESH_EXPIRES_IN as any };

export const signAccessToken = (userId: string, phone: string, role: Role): string => {
  const payload: AccessTokenPayload = { sub: userId, phone, role, type: 'access' };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, ACCESS_OPTS);
};

export const signRefreshToken = (userId: string, deviceId: string): string => {
  const payload: RefreshTokenPayload = { sub: userId, deviceId, type: 'refresh' };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, REFRESH_OPTS);
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    if (decoded.type !== 'access') throw ApiError.unauthorized('Invalid token type');
    return decoded;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Access token expired');
    }
    throw ApiError.unauthorized('Invalid access token');
  }
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
    if (decoded.type !== 'refresh') throw ApiError.unauthorized('Invalid token type');
    return decoded;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Refresh token expired, please login again');
    }
    throw ApiError.unauthorized('Invalid refresh token');
  }
};

/**
 * Parses "7d" / "15m" / "3600" style duration strings (as accepted by
 * jsonwebtoken) into a future Date, for storing refreshToken.expiresAt.
 */
const durationToDate = (duration: string): Date => {
  const match = /^(\d+)([smhd])?$/.exec(duration.trim());
  const now = Date.now();
  if (!match) return new Date(now + 7 * 24 * 60 * 60 * 1000); // sane fallback: 7d
  const value = Number(match[1]);
  const unit = match[2] ?? 's';
  const multiplier = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit] ?? 1000;
  return new Date(now + value * multiplier);
};

interface IssueTokensParams {
  userId: string;
  phone: string;
  role: Role;
  deviceId: string;
  userAgent?: string;
  ip?: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: string;
  refreshTokenExpiresIn: string;
}

/**
 * Issues a new access + refresh token pair, persisting a hash of the
 * refresh token in MongoDB so it can be looked up, rotated, or revoked
 * (e.g. on logout / logout-all-devices / theft detection).
 */
export const issueTokenPair = async (params: IssueTokensParams): Promise<TokenPair> => {
  const { userId, phone, role, deviceId, userAgent, ip } = params;

  const accessToken = signAccessToken(userId, phone, role);
  const refreshToken = signRefreshToken(userId, deviceId);

  await RefreshTokenModel.create({
    user: new Types.ObjectId(userId),
    tokenHash: sha256(refreshToken),
    deviceId,
    userAgent,
    ip,
    expiresAt: durationToDate(env.JWT_REFRESH_EXPIRES_IN),
  });

  return {
    accessToken,
    refreshToken,
    accessTokenExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    refreshTokenExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  };
};

/**
 * Verifies a refresh token's JWT signature AND its DB record (exists,
 * not revoked, not expired, belongs to the claimed user/device). Throws
 * ApiError.unauthorized on any failure. On reuse of an already-revoked
 * token (a strong signal of theft/replay), every session for that user
 * is revoked as a precaution before the error is thrown.
 *
 * Returns the decoded payload + DB record so the caller (controller) can
 * rotate it: issue a fresh pair, then call markTokenReplaced().
 */
export const assertValidRefreshToken = async (rawRefreshToken: string, deviceId: string) => {
  const decoded = verifyRefreshToken(rawRefreshToken);
  const tokenHash = sha256(rawRefreshToken);

  const existing = await RefreshTokenModel.findOne({ tokenHash });

  if (!existing) {
    throw ApiError.unauthorized('Refresh token not recognized, please login again');
  }

  if (existing.revoked) {
    await RefreshTokenModel.updateMany(
      { user: existing.user, revoked: false },
      { $set: { revoked: true } }
    );
    throw ApiError.unauthorized('Session invalid, please login again');
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    throw ApiError.unauthorized('Refresh token expired, please login again');
  }

  if (String(existing.user) !== decoded.sub) {
    throw ApiError.unauthorized('Token/user mismatch');
  }

  if (existing.deviceId !== deviceId) {
    throw ApiError.unauthorized('Device mismatch, please login again');
  }

  return { decoded, record: existing };
};

export const revokeRefreshTokenRecord = async (rawRefreshToken: string): Promise<void> => {
  const tokenHash = sha256(rawRefreshToken);
  await RefreshTokenModel.updateOne({ tokenHash }, { $set: { revoked: true } });
};

export const markTokenReplaced = async (
  oldRawRefreshToken: string,
  newRawRefreshToken: string
): Promise<void> => {
  await RefreshTokenModel.updateOne(
    { tokenHash: sha256(oldRawRefreshToken) },
    { $set: { revoked: true, replacedByTokenHash: sha256(newRawRefreshToken) } }
  );
};

export const revokeAllUserSessions = async (userId: string): Promise<void> => {
  await RefreshTokenModel.updateMany(
    { user: new Types.ObjectId(userId), revoked: false },
    { $set: { revoked: true } }
  );
};
