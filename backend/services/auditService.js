import ActionLog from '../models/ActionLog.js';
import SecurityEvent from '../models/SecurityEvent.js';
import { generatePublicId } from '../utils/ids.js';

export async function recordActionLog({
  user = null,
  workflowId = null,
  workflowPublicId = null,
  toolName,
  action,
  parameters = {},
  outcome,
  permissionChecked = true,
  verificationStatus = 'NOT_APPLICABLE',
  durationMs = 0,
  ipAddress = null,
  details = '',
}) {
  try {
    return await ActionLog.create({
      logId: generatePublicId('LOG'),
      userId: user?._id || user?.id || null,
      userEmail: user?.email || null,
      userRole: user?.role || null,
      workflowId,
      workflowPublicId,
      toolName,
      action,
      parameters,
      outcome,
      permissionChecked,
      verificationStatus,
      durationMs,
      ipAddress,
      details,
    });
  } catch (err) {
    console.error('[AuditService] Failed to write ActionLog:', err.message);
    return null;
  }
}

export async function recordSecurityEvent({
  eventType,
  severity = 'INFO',
  blocked = false,
  user = null,
  workflowPublicId = null,
  toolName = null,
  commandSnippet = null,
  reason,
  ipAddress = null,
  metadata = {},
}) {
  try {
    return await SecurityEvent.create({
      eventId: generatePublicId('SEC'),
      eventType,
      severity,
      blocked,
      userId: user?._id || user?.id || null,
      userEmail: user?.email || null,
      userRole: user?.role || null,
      workflowPublicId,
      toolName,
      commandSnippet: commandSnippet ? String(commandSnippet).slice(0, 240) : null,
      reason,
      ipAddress,
      metadata,
    });
  } catch (err) {
    console.error('[AuditService] Failed to write SecurityEvent:', err.message);
    return null;
  }
}
