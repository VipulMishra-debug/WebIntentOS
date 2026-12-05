import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import env from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import workflowRoutes from './routes/workflowRoutes.js';
import approvalRoutes from './routes/approvalRoutes.js';
import productRoutes from './routes/productRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import securityRoutes from './routes/securityRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { stripMongoOperators } from './utils/sanitize.js';

function isOriginAllowed(origin, allowlist) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  return allowlist.some((pattern) => {
    if (pattern.startsWith('https://*.')) {
      const suffix = pattern.slice('https://*'.length);
      return normalized.startsWith('https://') && normalized.endsWith(suffix);
    }
    return pattern === normalized;
  });
}

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers via Helmet
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  // Strict CORS allowlist (supports exact origins and explicit https://*.domain patterns)
  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin, env.corsOrigins)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not permitted by CORS policy.`));
      },
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'],
    })
  );

  // Request size limits
  app.use(express.json({ limit: '128kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  // Strip MongoDB $ and dot operators from body, query, and params
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = stripMongoOperators(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = stripMongoOperators(req.query);
    }
    if (req.params && typeof req.params === 'object') {
      req.params = stripMongoOperators(req.params);
    }
    next();
  });

  // Global rate limiter
  const apiLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.isTest ? 5000 : env.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this client. Please retry shortly.',
        recoverable: true,
      },
    },
  });
  app.use('/api', apiLimiter);

  // Mounted REST API Routes
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/agent', agentRoutes);
  app.use('/api/workflows', workflowRoutes);
  app.use('/api/approvals', approvalRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/security', securityRoutes);

  app.get('/', (_req, res) => {
    res.json({
      name: 'WebIntentOS API',
      demoApp: 'IntentHub',
      tagline: 'Think in goals. Let AI handle the navigation.',
      health: '/api/health',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
