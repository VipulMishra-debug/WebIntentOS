import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import {
  getOverviewHandler,
  getEventsHandler,
  getAuditLogsHandler,
  getUsersHandler,
  updateUserRoleHandler,
} from '../controllers/securityController.js';

const router = express.Router();

router.use(authenticate);

// All authenticated users can inspect security telemetry & their own audit logs;
// admin user-role management strictly requires users:manage.
router.get('/overview', requirePermission('history:read_own', 'securityOverview'), getOverviewHandler);
router.get('/events', requirePermission('history:read_own', 'securityEvents'), getEventsHandler);
router.get('/audit-logs', requirePermission('history:read_own', 'getActionHistory'), getAuditLogsHandler);

router.get('/users', requirePermission('users:manage', 'listUsers'), getUsersHandler);
router.patch('/users/:id/role', requirePermission('users:manage', 'updateUserRole'), updateUserRoleHandler);

export default router;
