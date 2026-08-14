import twilio from 'twilio';
import { env } from './env';
import { logger } from './logger';

// Single shared Twilio REST client used across the app.
export const twilioClient = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);

export const isTwilioVerifyEnabled = (): boolean => Boolean(env.TWILIO_VERIFY_SERVICE_SID);

export const assertTwilioConfigured = (): void => {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
    logger.error('Twilio is not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.');
  }
  if (!isTwilioVerifyEnabled() && !env.TWILIO_PHONE_NUMBER) {
    logger.warn(
      'Neither TWILIO_VERIFY_SERVICE_SID nor TWILIO_PHONE_NUMBER is set. OTP SMS sending will fail.'
    );
  }
};
