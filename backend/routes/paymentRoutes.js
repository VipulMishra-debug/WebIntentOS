import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import {
  getPayments,
  getPaymentById,
  investigatePaymentHandler,
  getInvestigationsHandler,
} from '../controllers/paymentController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('transactions:read', 'getTransaction'), getPayments);
router.get('/investigations', requirePermission('transactions:read', 'listInvestigations'), getInvestigationsHandler);
router.post('/investigate', requirePermission('investigations:write', 'createInvestigation'), investigatePaymentHandler);
router.get('/:id', requirePermission('transactions:read', 'getTransaction'), getPaymentById);

export default router;
