import { env } from '../config/env';
import { twilioClient, isTwilioVerifyEnabled } from '../config/twilio';
import { logger } from '../config/logger';
import { ApiError } from '../utils/ApiError';

const toE164 = (phone: string, countryCode = '+91'): string => `${countryCode}${phone}`;

/**
 * Sends the OTP SMS to the given 10-digit Indian phone number via Twilio.
 *
 * Two modes are supported:
 *  1. Twilio Verify (recommended) — if TWILIO_VERIFY_SERVICE_SID is set,
 *     Twilio generates & manages the OTP itself, we don't handle the code.
 *  2. Plain SMS — we generate the OTP ourselves (otp.service.ts) and send
 *     it as a normal text message via twilioClient.messages.create.
 *
 * This function implements mode (2), which is what pairs with our own
 * OtpModel-based hashing/expiry/attempt-limiting logic.
 */

//Real code start here and end with line 31

// export const sendOtpSms = async (phone: string, otp: string): Promise<void> => {
//   const to = toE164(phone);
//   const body = `Your ubs Community verification code is ${otp}. It expires in ${env.OTP_EXPIRES_IN_MIN} minutes. Do not share this code with anyone.`;

//   if (env.NODE_ENV !== 'production' && !env.TWILIO_PHONE_NUMBER) {
//     // Local/dev convenience: log instead of hard-failing when Twilio isn't
//     // fully configured yet. Never do this in production.
//     logger.warn(`[DEV MODE] Twilio not configured — OTP for ${to} is: ${otp}`);
//     return;
//   }



// Fake numbers used by `npm run seed:test` — never real, never SMS-able.
// Even with real Twilio credentials configured, always log these to the
// console instead of attempting a real send (which would just fail on
// a Twilio trial account anyway).
const TEST_PHONE_NUMBERS = ['9999900001', '9999900002', '9999900003'];

export const sendOtpSms = async (phone: string, otp: string): Promise<void> => {
  const to = toE164(phone);
  const body = `Your ubs Community verification code is ${otp}. It expires in ${env.OTP_EXPIRES_IN_MIN} minutes. Do not share this code with anyone.`;

  const isTestNumber = TEST_PHONE_NUMBERS.includes(phone);

  if (env.NODE_ENV !== 'production' && (!env.TWILIO_PHONE_NUMBER || isTestNumber)) {
    // Local/dev convenience: log instead of hard-failing when Twilio isn't
    // fully configured yet, OR when using one of our known fake seed-test
    // numbers (which no real SMS provider can ever deliver to).
    // Never do this in production.
    logger.warn(`[DEV MODE] OTP for ${to} is: ${otp}`);
    return;
  }

  try {
    await twilioClient.messages.create({
      body,
      from: env.TWILIO_PHONE_NUMBER,
      to,
    });
  } catch (error) {
    logger.error(`Failed to send OTP SMS via Twilio: ${error}`);
    throw ApiError.internal('Failed to send OTP SMS. Please try again shortly.');
  }
};

/**
 * Alternative: delegate OTP generation + verification entirely to Twilio
 * Verify (no OTP hash stored in our DB at all). Kept here for reference —
 * wire this in instead of sms.service + otp.service if you prefer to let
 * Twilio fully manage OTP lifecycle.
 */
export const sendOtpViaTwilioVerify = async (phone: string): Promise<void> => {
  if (!isTwilioVerifyEnabled()) {
    throw ApiError.internal('Twilio Verify is not configured');
  }
  await twilioClient.verify.v2
    .services(env.TWILIO_VERIFY_SERVICE_SID)
    .verifications.create({ to: toE164(phone), channel: 'sms' });
};

export const checkOtpViaTwilioVerify = async (phone: string, code: string): Promise<boolean> => {
  if (!isTwilioVerifyEnabled()) {
    throw ApiError.internal('Twilio Verify is not configured');
  }
  const result = await twilioClient.verify.v2
    .services(env.TWILIO_VERIFY_SERVICE_SID)
    .verificationChecks.create({ to: toE164(phone), code });
  return result.status === 'approved';
};
