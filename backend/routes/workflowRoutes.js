import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import {
  listWorkflows,
  getWorkflowDetails,
  retryWorkflowHandler,
} from '../controllers/workflowController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('history:read_own', 'listWorkflows'), listWorkflows);
router.get('/:id', requirePermission('history:read_own', 'getWorkflowDetails'), getWorkflowDetails);
router.post('/:id/retry', requirePermission('workflows:execute_read', 'retryWorkflow'), retryWorkflowHandler);

export default router;
