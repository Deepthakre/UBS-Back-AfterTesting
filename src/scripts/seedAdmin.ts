/**
 * One-off script to bootstrap the first `admin` user, since the public
 * /auth/register endpoint always creates `role: 'user'` accounts by design.
 *
 * Usage:
 *   npm run seed:admin
 *
 * Reads ADMIN_NAME / ADMIN_EMAIL / ADMIN_PHONE from .env. The created
 * admin is marked active + phone-verified immediately (skips OTP) since
 * this is a trusted, manually-run operational script — not a public route.
 */
import { env } from '../config/env';
import { connectDB, disconnectDB } from '../config/db';
import { logger } from '../config/logger';
import { UserModel } from '../models/user.model';

const run = async (): Promise<void> => {
  await connectDB();

  const existing = await UserModel.findOne({ phone: env.ADMIN_PHONE });

  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      existing.status = 'active';
      existing.isPhoneVerified = true;
      existing.verificationStatus = 'verified';
      await existing.save();
      logger.info(`Promoted existing user ${existing.phone} to admin.`);
    } else {
      logger.info(`Admin user already exists: ${existing.phone}`);
    }
  } else {
    const admin = await UserModel.create({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      phone: env.ADMIN_PHONE,
      role: 'admin',
      status: 'active',
      isPhoneVerified: true,
      verificationStatus: 'verified',
      profileCompletionPct: 100,
    });
    logger.info(`✅ Admin user created: ${admin.phone} (${admin.email})`);
  }

  await disconnectDB();
  process.exit(0);
};

run().catch((err) => {
  logger.error(`Failed to seed admin: ${err}`);
  process.exit(1);
});
