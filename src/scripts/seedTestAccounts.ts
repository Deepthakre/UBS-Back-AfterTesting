/**
 * One-off script to bootstrap 3 ready-to-use TEST accounts, all
 * pre-verified (no OTP needed to create them). You still log in
 * through the normal OTP flow — but since Twilio isn't configured in
 * dev, the OTP is printed straight to this backend's terminal, so you
 * never need a real phone number.
 *
 * Usage:
 *   npm run seed:test
 *
 * Creates:
 *   - Plain user      -> phone 9999900001
 *   - Business owner  -> phone 9999900002 (role: business, already APPROVED — skips the whole registration+admin-review flow)
 *   - Admin           -> phone 9999900003
 *
 * Safe to re-run — if an account already exists for a phone, it's left
 * as-is (not duplicated).
 */
import { env } from '../config/env';
import { connectDB, disconnectDB } from '../config/db';
import { logger } from '../config/logger';
import { UserModel } from '../models/user.model';
import { BusinessModel } from '../models/business.model';

const TEST_USER_PHONE = '9999900001';
const TEST_USER_PHONEE = '9999900005';
const TEST_BUSINESS_OWNER_PHONE = '9999900002';
const TEST_ADMIN_PHONE = '9999900003';

const run = async (): Promise<void> => {
  await connectDB();

  // ---------------------------------------------------------
  // 1. Plain user
  // ---------------------------------------------------------
  let user = await UserModel.findOne({ phone: TEST_USER_PHONE });
  if (!user) {
    user = await UserModel.create({
      name: 'Test User',
      email: 'test.user@example.com',
      phone: TEST_USER_PHONE,
      role: 'user',
      status: 'active',
      isPhoneVerified: true,
      verificationStatus: 'verified',
    });
    logger.info(`✅ Test user created: +91${TEST_USER_PHONE}`);
  } else {
    logger.info(`Test user already exists: +91${TEST_USER_PHONE}`);
  }


  //user 2 
  let user2 = await UserModel.findOne({ phone: TEST_USER_PHONEE });
  if (!user2) {
    user = await UserModel.create({
      name: 'Test User2',
      email: 'test.user2@example.com',
      phone: TEST_USER_PHONEE,
      role: 'user',
      status: 'active',
      isPhoneVerified: true,
      verificationStatus: 'verified',
    });
    logger.info(`✅ Test user created: +91${TEST_USER_PHONEE}`);
  } else {
    logger.info(`Test user already exists: +91${TEST_USER_PHONEE}`);
  }

  // ---------------------------------------------------------
  // 2. Business owner — account + an already-APPROVED business,
  //    so this account can log in and land straight on
  //    /rozgar/employer without going through registration/review.
  // ---------------------------------------------------------
  let bizOwner = await UserModel.findOne({ phone: TEST_BUSINESS_OWNER_PHONE });
  if (!bizOwner) {
    bizOwner = await UserModel.create({
      name: 'Test Business Owner',
      email: 'test.business@example.com',
      phone: TEST_BUSINESS_OWNER_PHONE,
      role: 'business',
      status: 'active',
      isPhoneVerified: true,
      verificationStatus: 'verified',
    });
    logger.info(`✅ Test business owner user created: +91${TEST_BUSINESS_OWNER_PHONE}`);
  } else {
    logger.info(`Test business owner already exists: +91${TEST_BUSINESS_OWNER_PHONE}`);
  }

  const existingBusiness = await BusinessModel.findOne({ owner: bizOwner._id });
  if (!existingBusiness) {
    await BusinessModel.create({
      owner: bizOwner._id,
      businessName: 'Test Business Pvt Ltd',
      businessType: 'retail',
      businessCategory: 'General Store',
      businessDescription: 'A seeded test business account for local development and QA testing purposes.',
      ownerName: 'Test Business Owner',
      ownerEmail: 'test.business@example.com',
      ownerMobile: TEST_BUSINESS_OWNER_PHONE,
      isOwnerMobileVerified: true,
      address: {
        country: 'India',
        state: 'Maharashtra',
        city: 'Nagpur',
        areaLocality: 'Sadar',
        completeAddress: '123 Test Street, Sadar, Nagpur',
        pinCode: '440001',
      },
      contact: {
        businessPhone: TEST_BUSINESS_OWNER_PHONE,
        businessEmail: 'test.business@example.com',
      },
      timing: {
        openingTime: '09:00',
        closingTime: '18:00',
        workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
        isOpen24x7: false,
      },
      status: 'approved',
      reviewedAt: new Date(),
    });
    logger.info(`✅ Test business created and pre-approved for +91${TEST_BUSINESS_OWNER_PHONE}`);
  } else {
    logger.info(`Test business already exists for +91${TEST_BUSINESS_OWNER_PHONE}`);
  }

  // ---------------------------------------------------------
  // 3. Admin
  // ---------------------------------------------------------
  let admin = await UserModel.findOne({ phone: TEST_ADMIN_PHONE });
  if (!admin) {
    admin = await UserModel.create({
      name: 'Test Admin',
      email: 'test.admin@example.com',
      phone: TEST_ADMIN_PHONE,
      role: 'admin',
      status: 'active',
      isPhoneVerified: true,
      verificationStatus: 'verified',
      profileCompletionPct: 100,
    });
    logger.info(`✅ Test admin created: +91${TEST_ADMIN_PHONE}`);
  } else {
    logger.info(`Test admin already exists: +91${TEST_ADMIN_PHONE}`);
  }

  logger.info('');
  logger.info('=== TEST ACCOUNTS READY ===');
  logger.info(`User:     +91${TEST_USER_PHONE}`);
  logger.info(`Business: +91${TEST_BUSINESS_OWNER_PHONE}  (pre-approved, lands on /rozgar/employer)`);
  logger.info(`Admin:    +91${TEST_ADMIN_PHONE}`);
  logger.info('Login with any of these on the app. Since Twilio is not configured,');
  logger.info('the OTP will print right here in this terminal — use that code.');

  await disconnectDB();
  process.exit(0);
};

run().catch((err) => {
  logger.error(`Failed to seed test accounts: ${err}`);
  process.exit(1);
});