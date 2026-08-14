import crypto from 'crypto';

/**
 * Generates a cryptographically secure numeric OTP of the given length.
 * Uses crypto.randomInt (CSPRNG) instead of Math.random for security.
 */
export const generateOtp = (length = 6): string => {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return crypto.randomInt(min, max + 1).toString();
};

/**
 * Generates a secure random opaque token (used as refresh token jti / raw secret).
 */
export const generateSecureToken = (bytes = 40): string => {
  return crypto.randomBytes(bytes).toString('hex');
};

/**
 * SHA-256 hash of a string. Used to store refresh token identifiers in DB
 * without keeping the raw token value (defense-in-depth if DB leaks).
 */
export const sha256 = (value: string): string => {
  return crypto.createHash('sha256').update(value).digest('hex');
};
