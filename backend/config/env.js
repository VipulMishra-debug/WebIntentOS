import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const normalizedEnv = String(process.env.NODE_ENV || 'development').trim().toLowerCase();
const isTest = normalizedEnv === 'test';
const isProd = normalizedEnv === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('replace_with'))) {
  throw new Error('FATAL: JWT_SECRET must be explicitly configured in production.');
}

const parseOrigins = (raw) =>
  (raw || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/webintentos',
  autoSeedIfEmpty:
    String(process.env.AUTO_SEED_IF_EMPTY || '').trim().toLowerCase() === 'true' ||
    (isProd && String(process.env.AUTO_SEED_IF_EMPTY || '').trim().toLowerCase() !== 'false'),
  jwtSecret:
    process.env.JWT_SECRET ||
    'dev-only-webintentos-secret-change-before-deploying-to-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  bcryptSaltRounds: Math.min(Math.max(Number(process.env.BCRYPT_SALT_ROUNDS) || 10, 8), 14),
  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),
  geminiApiKey:
    process.env.GEMINI_API_KEY &&
    !process.env.GEMINI_API_KEY.includes('your_gemini_api_key_here')
      ? process.env.GEMINI_API_KEY.trim()
      : '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  aiEnableFallback: process.env.AI_ENABLE_FALLBACK !== 'false',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 300,
  agentRateLimitMax: Number(process.env.AGENT_RATE_LIMIT_MAX) || 60,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
};

export default env;
