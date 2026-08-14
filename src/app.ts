import express, { Application } from 'express';
import 'express-async-errors';
// import path from 'path';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';

import { env } from './config/env';
import { logger } from './config/logger';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import { globalLimiter } from './middlewares/rateLimiter.middleware';
import { requireAuth } from './middlewares/auth.middleware';

const app: Application = express();

// Trust the first proxy hop (needed for correct req.ip behind Nginx/ELB/etc,
// which also matters for per-IP rate limiting to work correctly).
app.set('trust proxy', 1);

// ---- Security headers ----
app.use(helmet());

// ---- CORS ----
const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (mobile apps, curl, Postman) which send no Origin header.
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// ---- Body parsing ----
app.use(express.json({ limit: '10kb' })); // small limit — this API doesn't need large payloads
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// ---- Compression ----
app.use(compression());

// ---- Sanitize against NoSQL injection (strips $ and . from req.body/query/params) ----
app.use(mongoSanitize());

// ---- Prevent HTTP parameter pollution ----
app.use(hpp());

// ---- Request logging ----
app.use(
  morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev', {
    stream: { write: (message) => logger.info(message.trim()) },
  })
);

// ---- Global rate limiting ----
app.use(globalLimiter);

// ---- Uploaded files ----
// Business media (logo/cover/gallery photos) is publicly viewable.
// app.use('/uploads/business-media', express.static(path.join(process.cwd(), 'uploads', 'business-media')));

// Business verification documents (GST/PAN/license) are sensitive —
// require a valid access token before serving them at all.
// app.use(
//   '/uploads/business-docs',
//   requireAuth,
//   express.static(path.join(process.cwd(), 'uploads', 'business-docs'))
// );

// ---- Routes ----
app.use(env.API_PREFIX, routes);

app.get('/', (_req, res) => {
  res.status(200).json({ success: true, message: 'ubs Community Platform API is running' });
});

// ---- 404 + centralized error handling (must be last) ----
app.use(notFoundHandler);
app.use(errorHandler);

export default app;