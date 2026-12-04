import express from 'express';
import rateLimit from 'express-rate-limit';
import env from '../config/env.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import {
  interpretCommand,
  planWorkflowHandler,
  executeAgentCommand,
} from '../controllers/agentController.js';

const router = express.Router();

const agentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 2000 : env.agentRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'AGENT_RATE_LIMIT',
      message: 'AI command rate limit exceeded. Please wait before issuing more commands.',
      recoverable: true,
    },
  },
});

router.use(authenticate, agentLimiter);

router.post('/interpret', requirePermission('workflows:execute_read', 'agentInterpret'), interpretCommand);
router.post('/plan', requirePermission('workflows:execute_read', 'agentPlan'), planWorkflowHandler);
router.post('/execute', requirePermission('workflows:execute_read', 'agentExecute'), executeAgentCommand);

export default router;
