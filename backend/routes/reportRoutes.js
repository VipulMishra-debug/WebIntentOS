import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import {
  getReports,
  getReportDetails,
  generateReportHandler,
  exportReportHandler,
  deleteReportHandler,
} from '../controllers/reportController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('reports:read', 'listReports'), getReports);
router.post('/generate', requirePermission('reports:generate', 'generateReport'), generateReportHandler);
router.get('/:id', requirePermission('reports:read', 'getReportDetails'), getReportDetails);
router.get('/:id/export', requirePermission('reports:export', 'exportReport'), exportReportHandler);
router.delete('/:id', requirePermission('reports:delete', 'deleteReport'), deleteReportHandler);

export default router;
