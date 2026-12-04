import ActionLog from '../models/ActionLog.js';
import SecurityEvent from '../models/SecurityEvent.js';
import Workflow from '../models/Workflow.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { recordSecurityEvent } from './auditService.js';

export async function getSecurityOverview() {
  const [
    totalActionsExecuted,
    blockedActions,
    permissionDenials,
    failedWorkflows,
    promptInjectionsBlocked,
    pendingApprovals,
    authActivities,
    toolStatsRaw,
    riskAlerts,
    recentEvents,
  ] = await Promise.all([
    ActionLog.countDocuments({}),
    SecurityEvent.countDocuments({ blocked: true }),
    SecurityEvent.countDocuments({ eventType: 'PERMISSION_DENIED' }),
    Workflow.countDocuments({ status: 'FAILED' }),
    SecurityEvent.countDocuments({ eventType: 'PROMPT_INJECTION_DETECTED' }),
    Workflow.countDocuments({ status: 'AWAITING_APPROVAL' }),
    SecurityEvent.find({
      eventType: { $in: ['AUTH_LOGIN', 'AUTH_FAILED', 'AUTH_REGISTER', 'AUTH_LOGOUT'] },
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
    ActionLog.aggregate([
      {
        $group: {
          _id: '$toolName',
          total: { $sum: 1 },
          successCount: {
            $sum: { $cond: [{ $eq: ['$outcome', 'SUCCESS'] }, 1, 0] },
          },
          blockedCount: {
            $sum: {
              $cond: [{ $in: ['$outcome', ['DENIED', 'BLOCKED']] }, 1, 0],
            },
          },
          failedCount: {
            $sum: {
              $cond: [{ $in: ['$outcome', ['FAILED', 'VERIFICATION_FAILED']] }, 1, 0],
            },
          },
          avgDurationMs: { $avg: '$durationMs' },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 12 },
    ]),
    SecurityEvent.find({ severity: { $in: ['HIGH', 'CRITICAL'] } })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    SecurityEvent.find({}).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  const toolExecutionStats = toolStatsRaw.map((t) => ({
    toolName: t._id,
    total: t.total,
    successCount: t.successCount,
    blockedCount: t.blockedCount,
    failedCount: t.failedCount,
    avgDurationMs: Math.round(t.avgDurationMs || 0),
  }));

  const defensePosture = {
    rbacEnforced: true,
    toolAllowlistActive: true,
    zodSchemaValidation: true,
    promptInjectionContainment: true,
    approvalBindingEnabled: true,
    rateLimitingActive: true,
    nosqlSanitizationActive: true,
  };

  return {
    metrics: {
      totalActionsExecuted,
      blockedActions,
      permissionDenials,
      failedWorkflows,
      promptInjectionsBlocked,
      pendingApprovals,
    },
    defensePosture,
    toolExecutionStats,
    riskAlerts,
    authActivities,
    recentEvents,
  };
}

export async function listSecurityEvents({ severity, eventType, blocked, limit = 50 } = {}) {
  const filter = {};
  if (severity && severity !== 'ALL') filter.severity = severity.toUpperCase();
  if (eventType && eventType !== 'ALL') filter.eventType = eventType.toUpperCase();
  if (blocked === 'true' || blocked === true) filter.blocked = true;
  if (blocked === 'false' || blocked === false) filter.blocked = false;

  return SecurityEvent.find(filter).sort({ createdAt: -1 }).limit(Math.min(Number(limit) || 50, 200)).lean();
}

export async function listAuditLogs({ user, outcome, toolName, limit = 60 } = {}) {
  const filter = user.role === 'ADMIN' ? {} : { userId: user._id };
  if (outcome && outcome !== 'ALL') filter.outcome = outcome.toUpperCase();
  if (toolName && toolName !== 'ALL') filter.toolName = toolName;

  return ActionLog.find(filter).sort({ createdAt: -1 }).limit(Math.min(Number(limit) || 60, 200)).lean();
}

export async function listUsersForAdmin() {
  const users = await User.find({}).sort({ createdAt: 1 }).lean();
  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  }));
}

export async function updateUserRole({ adminUser, targetUserId, newRole, ipAddress }) {
  if (adminUser._id.toString() === targetUserId && newRole !== 'ADMIN') {
    throw new AppError('Administrators cannot demote their own active admin session.', 400, {
      code: 'SELF_DEMOTION_BLOCKED',
    });
  }

  const target = await User.findById(targetUserId);
  if (!target) {
    throw new AppError('Target user not found.', 404, { code: 'USER_NOT_FOUND' });
  }

  const previousRole = target.role;
  target.role = newRole;
  target.tokenVersion = (target.tokenVersion || 0) + 1; // Force re-auth on role change
  await target.save();

  await recordSecurityEvent({
    eventType: 'AUTH_LOGIN',
    severity: 'MEDIUM',
    blocked: false,
    user: adminUser,
    reason: `Admin ${adminUser.email} updated ${target.email} role from ${previousRole} to ${newRole}.`,
    ipAddress,
    metadata: { targetUserId, previousRole, newRole },
  });

  return target.toSafeProfile();
}
