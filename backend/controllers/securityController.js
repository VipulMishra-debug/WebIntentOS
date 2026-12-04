import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { updateUserRoleSchema } from '../validators/authValidators.js';
import {
  getSecurityOverview,
  listSecurityEvents,
  listAuditLogs,
  listUsersForAdmin,
  updateUserRole,
} from '../services/securityService.js';

export const getOverviewHandler = asyncHandler(async (_req, res) => {
  const overview = await getSecurityOverview();
  res.status(200).json({
    success: true,
    ...overview,
  });
});

export const getEventsHandler = asyncHandler(async (req, res) => {
  const { severity, eventType, blocked, limit } = req.query;
  const events = await listSecurityEvents({ severity, eventType, blocked, limit });
  res.status(200).json({
    success: true,
    count: events.length,
    events,
  });
});

export const getAuditLogsHandler = asyncHandler(async (req, res) => {
  const { outcome, toolName, limit } = req.query;
  const logs = await listAuditLogs({
    user: req.user,
    outcome,
    toolName,
    limit,
  });
  res.status(200).json({
    success: true,
    count: logs.length,
    logs,
  });
});

export const getUsersHandler = asyncHandler(async (_req, res) => {
  const users = await listUsersForAdmin();
  res.status(200).json({
    success: true,
    count: users.length,
    users,
  });
});

export const updateUserRoleHandler = asyncHandler(async (req, res) => {
  const parsed = updateUserRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid role specified.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const updated = await updateUserRole({
    adminUser: req.user,
    targetUserId: req.params.id,
    newRole: parsed.data.role,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    user: updated,
  });
});
