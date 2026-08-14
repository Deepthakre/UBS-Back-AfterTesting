import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { OtpModel, OtpPurpose } from '../models/otp.model';
import { ApiError } from '../utils/ApiError';
import { generateOtp } from '../utils/generateOtp';
import { sendOtpSms } from './sms.service';

const SALT_ROUNDS = 10;

/**
 * Generates a fresh OTP, hashes it, stores it in Mongo with an expiry,
 * and sends it via SMS. Enforces a resend cooldown so a user can't spam
 * themselves (or a victim's phone) with repeated OTP requests.
 */
export const requestOtp = async (phone: string, purpose: OtpPurpose): Promise<void> => {
  const cooldownMs = env.OTP_RESEND_COOLDOWN_SEC * 1000;

  const lastOtp = await OtpModel.findOne({ phone, purpose }).sort({ createdAt: -1 });
  if (lastOtp && Date.now() - lastOtp.createdAt.getTime() < cooldownMs) {
    const waitSec = Math.ceil(
      (cooldownMs - (Date.now() - lastOtp.createdAt.getTime())) / 1000
    );
    throw ApiError.tooManyRequests(`Please wait ${waitSec}s before requesting another OTP`);
  }

  const otp = generateOtp(env.OTP_LENGTH);
  const otpHash = await bcrypt.hash(otp, SALT_ROUNDS);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRES_IN_MIN * 60 * 1000);

  await OtpModel.create({ phone, otpHash, purpose, expiresAt });
  await sendOtpSms(phone, otp);
};

/**
 * Verifies a submitted OTP against the most recent, non-consumed,
 * non-expired OTP record for that phone + purpose. Tracks failed
 * attempts and locks the OTP out after too many wrong tries.
 */
export const verifyOtp = async (
  phone: string,
  purpose: OtpPurpose,
  submittedOtp: string
): Promise<void> => {
  const record = await OtpModel.findOne({ phone, purpose, consumed: false }).sort({
    createdAt: -1,
  });

  if (!record) {
    throw ApiError.badRequest('No active OTP found. Please request a new one.');
  }

  if (record.expiresAt.getTime() < Date.now()) {
    throw ApiError.badRequest('OTP has expired. Please request a new one.');
  }

  if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
    throw ApiError.tooManyRequests('Too many incorrect attempts. Please request a new OTP.');
  }

  const isMatch = await bcrypt.compare(submittedOtp, record.otpHash);

  if (!isMatch) {
    record.attempts += 1;
    await record.save();
    const remaining = env.OTP_MAX_ATTEMPTS - record.attempts;
    throw ApiError.badRequest(
      remaining > 0 ? `Incorrect OTP. ${remaining} attempt(s) remaining.` : 'Incorrect OTP.'
    );
  }

  record.consumed = true;
  await record.save();
};
