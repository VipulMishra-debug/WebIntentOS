import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import { approveHandler, rejectHandler } from '../controllers/approvalController.js';

const router = express.Router();

router.use(authenticate);

router.post('/:id/approve', requirePermission('workflows:execute_read', 'approveWorkflow'), approveHandler);
router.post('/:id/reject', requirePermission('workflows:execute_read', 'rejectWorkflow'), rejectHandler);

export default router;
