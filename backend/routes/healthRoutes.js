import express from 'express';
import { getDatabaseStatus } from '../config/db.js';
import env from '../config/env.js';

const router = express.Router();

router.get('/', (req, res) => {
  const dbStatus = getDatabaseStatus();
  res.status(200).json({
    success: true,
    service: 'WebIntentOS Backend API',
    demoApp: 'IntentHub',
    status: 'operational',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database: dbStatus,
    ai: {
      provider: 'Google Gemini API',
      model: env.geminiModel,
      configured: Boolean(env.geminiApiKey),
      fallbackEnabled: env.aiEnableFallback,
    },
  });
});

export default router;
