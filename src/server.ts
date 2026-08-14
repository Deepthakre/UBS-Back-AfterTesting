import http from 'http';
import app from './app';
import { env } from './config/env';
import { connectDB, disconnectDB } from './config/db';
import { logger } from './config/logger';
import { assertTwilioConfigured } from './config/twilio';
import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
const server = http.createServer(app);

const start = async (): Promise<void> => {
  await connectDB();
  assertTwilioConfigured();

  server.listen(env.PORT, () => {
    logger.info(`🚀 Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
    logger.info(`   API base: http://localhost:${env.PORT}${env.API_PREFIX}`);
  });
};

const shutdown = async (signal: string): Promise<void> => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectDB();
    logger.info('Server closed. Bye 👋');
    process.exit(0);
  });

  // Force-exit if shutdown hangs for too long.
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled Rejection: ${reason}`);
  // Let it crash — process managers (pm2/systemd/k8s) should restart us
  // rather than continuing in a possibly-corrupted state.
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.message}`, err);
  process.exit(1);
});

start().catch((err) => {
  logger.error(`Failed to start server: ${err}`);
  process.exit(1);
});
