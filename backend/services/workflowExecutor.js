import Workflow from '../models/Workflow.js';
import WorkflowStep from '../models/WorkflowStep.js';
import User from '../models/User.js';
import { getRegisteredTool } from './toolRegistry.js';
import { hasPermission } from '../middleware/rbacMiddleware.js';
import { recordActionLog, recordSecurityEvent } from './auditService.js';
import { generateActionHash } from '../utils/ids.js';
import { AppError } from '../utils/AppError.js';
import { generateGroundedSummary } from './geminiService.js';

/**
 * Executes a planned workflow step-by-step with RBAC enforcement,
 * Zod tool parameter validation, idempotency protection, state verification,
 * and granular failure recovery.
 */
export async function executeWorkflow({ workflow, user, ipAddress = null }) {
  const freshUser = await User.findById(user._id || user.id);
  if (!freshUser || !freshUser.isActive) {
    throw new AppError('Authenticated user record is inactive or missing.', 401, {
      code: 'AUTH_ACCOUNT_INACTIVE',
    });
  }

  // Ownership check (unless ADMIN)
  if (
    freshUser.role !== 'ADMIN' &&
    workflow.userId.toString() !== freshUser._id.toString()
  ) {
    throw new AppError('You are not authorized to execute another user’s workflow.', 403, {
      code: 'WORKFLOW_FORBIDDEN',
    });
  }

  // 1. Clarification Check
  if (workflow.status === 'NEEDS_CLARIFICATION') {
    const steps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();
    return { workflow: workflow.toObject(), steps };
  }

  // 2. Permission Engine Check (Security Boundary)
  if (workflow.permissionStatus === 'DENIED' || workflow.status === 'BLOCKED') {
    await recordSecurityEvent({
      eventType: 'PERMISSION_DENIED',
      severity: 'MEDIUM',
      blocked: true,
      user: freshUser,
      workflowPublicId: workflow.workflowId,
      toolName: workflow.toolsSelected?.[0] || null,
      commandSnippet: workflow.originalCommand,
      reason: workflow.permissionReason,
      ipAddress,
    });
    await recordActionLog({
      user: freshUser,
      workflowId: workflow._id,
      workflowPublicId: workflow.workflowId,
      toolName: workflow.toolsSelected?.[0] || 'rbacPolicy',
      action: 'PERMISSION_CHECK',
      parameters: workflow.entities,
      outcome: 'DENIED',
      permissionChecked: true,
      ipAddress,
      details: workflow.permissionReason,
    });
    const steps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();
    return { workflow: workflow.toObject(), steps };
  }

  // 3. Approval Gate Check
  if (workflow.approval?.required && workflow.approval?.status !== 'APPROVED') {
    if (workflow.approval.status === 'REJECTED') {
      workflow.status = 'REJECTED';
      await workflow.save();
    } else {
      workflow.status = 'AWAITING_APPROVAL';
      await workflow.save();
      await recordSecurityEvent({
        eventType: 'APPROVAL_REQUESTED',
        severity: 'LOW',
        blocked: false,
        user: freshUser,
        workflowPublicId: workflow.workflowId,
        toolName: workflow.approval.proposedAction,
        commandSnippet: workflow.originalCommand,
        reason: workflow.approval.reason || 'Action awaiting explicit user approval.',
        ipAddress,
      });
    }
    const steps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();
    return { workflow: workflow.toObject(), steps };
  }

  // 4. Begin Execution
  workflow.status = 'EXECUTING';
  workflow.startedAt = workflow.startedAt || new Date();
  workflow.error = { code: null, message: null, failedStepId: null, recoverable: false };
  await workflow.save();

  const stepDocs = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 });
  const sharedState = {};
  let finalResult = null;
  let allVerified = true;

  for (const step of stepDocs) {
    // Skip already completed steps during safe retry
    if (step.status === 'COMPLETED') {
      if (step.toolName === 'getSalesData' && step.result) {
        sharedState.lastSalesSnapshot = step.result;
      }
      if (step.toolName === 'generateReport' && step.result?.report?.reportId) {
        sharedState.generatedReportId = step.result.report.reportId;
      }
      finalResult = step.result;
      continue;
    }

    const startMs = Date.now();
    step.status = 'RUNNING';
    step.startTime = new Date();
    step.error = null;
    await step.save();

    try {
      // Allowlisted tool verification
      const tool = getRegisteredTool(step.toolName);

      // Re-verify fresh DB role permission before EVERY step
      if (!hasPermission(freshUser.role, tool.requiredPermission)) {
        await recordSecurityEvent({
          eventType: 'PERMISSION_DENIED',
          severity: 'HIGH',
          blocked: true,
          user: freshUser,
          workflowPublicId: workflow.workflowId,
          toolName: tool.name,
          commandSnippet: workflow.originalCommand,
          reason: `Step ${step.stepId} denied: role ${freshUser.role} lacks ${tool.requiredPermission}.`,
          ipAddress,
        });
        throw new AppError(
          `Permission denied on ${step.stepId}: role ${freshUser.role} cannot run ${tool.name}.`,
          403,
          { code: 'PERMISSION_DENIED', recoverable: false }
        );
      }

      // Strict Zod parameter validation
      const parsedParams = tool.inputSchema.safeParse(step.parameters || {});
      if (!parsedParams.success) {
        await recordSecurityEvent({
          eventType: 'PARAMETER_VALIDATION_FAILED',
          severity: 'MEDIUM',
          blocked: true,
          user: freshUser,
          workflowPublicId: workflow.workflowId,
          toolName: tool.name,
          commandSnippet: workflow.originalCommand,
          reason: `Tool ${tool.name} parameter validation failed.`,
          ipAddress,
        });
        throw new AppError(
          `Parameter validation failed for ${tool.name}.`,
          400,
          { code: 'TOOL_PARAMETER_ERROR', details: parsedParams.error.issues, recoverable: true }
        );
      }

      const stepIdempotencyKey = `${workflow.workflowId}:${step.stepId}`;
      const output = await tool.handler(parsedParams.data, {
        user: freshUser,
        workflow,
        step,
        sharedState,
        stepIdempotencyKey,
      });

      if (step.toolName === 'getSalesData') {
        sharedState.lastSalesSnapshot = output;
      }

      // State verification
      const verification = await tool.verify(output, { user: freshUser, workflow, step });
      if (!verification.verified) {
        allVerified = false;
        throw new AppError(
          `State verification failed after executing ${tool.name}: ${verification.details}`,
          500,
          { code: 'STATE_VERIFICATION_FAILED', recoverable: true }
        );
      }

      step.status = 'COMPLETED';
      step.completionTime = new Date();
      step.result = output;
      step.verificationStatus = 'VERIFIED';
      await step.save();

      finalResult = output;

      await recordActionLog({
        user: freshUser,
        workflowId: workflow._id,
        workflowPublicId: workflow.workflowId,
        toolName: tool.name,
        action: step.actionName,
        parameters: parsedParams.data,
        outcome: 'SUCCESS',
        permissionChecked: true,
        verificationStatus: 'VERIFIED',
        durationMs: Date.now() - startMs,
        ipAddress,
        details: verification.details,
      });
    } catch (err) {
      step.status = 'FAILED';
      step.completionTime = new Date();
      step.error = err.message;
      step.verificationStatus = 'FAILED';
      await step.save();

      workflow.status = 'FAILED';
      workflow.verificationStatus = 'FAILED';
      workflow.error = {
        code: err.code || 'STEP_EXECUTION_FAILED',
        message: err.message,
        failedStepId: step.stepId,
        recoverable: err.recoverable ?? true,
      };
      await workflow.save();

      await recordActionLog({
        user: freshUser,
        workflowId: workflow._id,
        workflowPublicId: workflow.workflowId,
        toolName: step.toolName || 'unknownTool',
        action: step.actionName,
        parameters: step.parameters,
        outcome: err.code === 'PERMISSION_DENIED' ? 'DENIED' : 'FAILED',
        permissionChecked: true,
        verificationStatus: 'FAILED',
        durationMs: Date.now() - startMs,
        ipAddress,
        details: err.message,
      });

      await recordSecurityEvent({
        eventType: 'WORKFLOW_FAILED',
        severity: err.code === 'PERMISSION_DENIED' ? 'MEDIUM' : 'LOW',
        blocked: err.code === 'PERMISSION_DENIED',
        user: freshUser,
        workflowPublicId: workflow.workflowId,
        toolName: step.toolName,
        commandSnippet: workflow.originalCommand,
        reason: err.message,
        ipAddress,
      });

      const allSteps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();
      return { workflow: workflow.toObject(), steps: allSteps };
    }
  }

  // Optional Gemini narrative enrichment strictly grounded in verified DB result
  if (finalResult && ['ProductComparisonResult', 'PaymentInvestigationResult', 'SalesReportResult', 'AnalyticsResult'].includes(finalResult.resultType)) {
    const aiNarrative = await generateGroundedSummary(workflow.intent, {
      intent: workflow.intent,
      highlights: finalResult.comparison?.highlights || finalResult.metrics || finalResult.transaction || null,
    });
    if (aiNarrative) {
      finalResult.aiNarrative = aiNarrative;
    }
  }

  workflow.status = 'COMPLETED';
  workflow.verificationStatus = allVerified ? 'VERIFIED' : 'FAILED';
  workflow.verificationDetails = `Completed ${stepDocs.length} step(s) with database state verification.`;
  workflow.resultType = finalResult?.resultType || 'WorkflowCompleted';
  workflow.resultPayload = finalResult;
  workflow.completedAt = new Date();
  await workflow.save();

  const finalSteps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();
  return { workflow: workflow.toObject(), steps: finalSteps };
}

/**
 * Approves a pending approval-bound workflow ONLY after verifying that the
 * actionHash matches the exact proposed action and parameters.
 */
export async function approveAndExecuteWorkflow({ workflowPublicId, user, ipAddress = null }) {
  const workflow = await Workflow.findOne({ workflowId: workflowPublicId });
  if (!workflow) {
    throw new AppError(`Workflow ${workflowPublicId} not found.`, 404, { code: 'WORKFLOW_NOT_FOUND' });
  }

  if (user.role !== 'ADMIN' && workflow.userId.toString() !== user._id.toString()) {
    throw new AppError('Not authorized to approve this workflow.', 403, { code: 'APPROVAL_FORBIDDEN' });
  }

  if (workflow.status !== 'AWAITING_APPROVAL' || workflow.approval?.status !== 'PENDING') {
    throw new AppError(`Workflow ${workflowPublicId} is not awaiting approval (status: ${workflow.status}).`, 400, {
      code: 'INVALID_APPROVAL_STATE',
    });
  }

  // Verify cryptographic action binding (prevents approval replay or parameter tampering)
  const expectedHash = generateActionHash(
    workflow.approval.proposedAction,
    workflow.approval.proposedParams
  );
  if (expectedHash !== workflow.approval.actionHash) {
    await recordSecurityEvent({
      eventType: 'APPROVAL_MISMATCH_BLOCKED',
      severity: 'CRITICAL',
      blocked: true,
      user,
      workflowPublicId: workflow.workflowId,
      toolName: workflow.approval.proposedAction,
      reason: 'Approval hash mismatch detected: proposed action/parameters altered after planning.',
      ipAddress,
    });
    workflow.status = 'BLOCKED';
    await workflow.save();
    throw new AppError('Security violation: approval action signature mismatch detected.', 403, {
      code: 'APPROVAL_HASH_MISMATCH',
    });
  }

  // Re-check tool permission before approval grant
  const tool = getRegisteredTool(workflow.approval.proposedAction);
  if (!hasPermission(user.role, tool.requiredPermission)) {
    await recordSecurityEvent({
      eventType: 'PERMISSION_DENIED',
      severity: 'HIGH',
      blocked: true,
      user,
      workflowPublicId: workflow.workflowId,
      toolName: tool.name,
      reason: `User role ${user.role} lacks ${tool.requiredPermission} at approval gate.`,
      ipAddress,
    });
    throw new AppError(`Approval denied: role ${user.role} lacks ${tool.requiredPermission}.`, 403, {
      code: 'PERMISSION_DENIED',
    });
  }

  workflow.approval.status = 'APPROVED';
  workflow.approval.approvedBy = user._id;
  workflow.approval.approvedAt = new Date();
  await workflow.save();

  await recordSecurityEvent({
    eventType: 'APPROVAL_GRANTED',
    severity: 'INFO',
    blocked: false,
    user,
    workflowPublicId: workflow.workflowId,
    toolName: tool.name,
    reason: `Explicit approval granted for ${tool.name} by ${user.email}.`,
    ipAddress,
  });

  return executeWorkflow({ workflow, user, ipAddress });
}

export async function rejectWorkflowApproval({ workflowPublicId, user, reason = 'Rejected by user', ipAddress = null }) {
  const workflow = await Workflow.findOne({ workflowId: workflowPublicId });
  if (!workflow) {
    throw new AppError(`Workflow ${workflowPublicId} not found.`, 404, { code: 'WORKFLOW_NOT_FOUND' });
  }
  if (user.role !== 'ADMIN' && workflow.userId.toString() !== user._id.toString()) {
    throw new AppError('Not authorized to reject this workflow.', 403, { code: 'APPROVAL_FORBIDDEN' });
  }
  if (workflow.status !== 'AWAITING_APPROVAL') {
    throw new AppError(`Workflow ${workflowPublicId} is not awaiting approval.`, 400, {
      code: 'INVALID_APPROVAL_STATE',
    });
  }

  workflow.approval.status = 'REJECTED';
  workflow.approval.rejectedAt = new Date();
  workflow.approval.rejectionReason = reason;
  workflow.status = 'REJECTED';
  await workflow.save();

  await WorkflowStep.updateMany(
    { workflowId: workflow._id, status: 'PENDING' },
    { $set: { status: 'SKIPPED' } }
  );

  await recordSecurityEvent({
    eventType: 'APPROVAL_REJECTED',
    severity: 'INFO',
    blocked: true,
    user,
    workflowPublicId: workflow.workflowId,
    toolName: workflow.approval.proposedAction,
    reason: `User rejected pending action: ${reason}`,
    ipAddress,
  });

  const steps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();
  return { workflow: workflow.toObject(), steps };
}

export async function retryFailedWorkflow({ workflowPublicId, user, ipAddress = null }) {
  const workflow = await Workflow.findOne({ workflowId: workflowPublicId });
  if (!workflow) {
    throw new AppError(`Workflow ${workflowPublicId} not found.`, 404, { code: 'WORKFLOW_NOT_FOUND' });
  }
  if (user.role !== 'ADMIN' && workflow.userId.toString() !== user._id.toString()) {
    throw new AppError('Not authorized to retry this workflow.', 403, { code: 'WORKFLOW_FORBIDDEN' });
  }
  if (workflow.status !== 'FAILED') {
    throw new AppError(
      `Only FAILED workflows can be retried (current status: ${workflow.status}).`,
      400,
      { code: 'WORKFLOW_NOT_RETRYABLE' }
    );
  }
  if (workflow.error && workflow.error.recoverable === false) {
    throw new AppError(
      'This workflow failed due to an authorization policy block and cannot be retried.',
      403,
      { code: 'NON_RECOVERABLE_WORKFLOW' }
    );
  }

  workflow.retryCount = (workflow.retryCount || 0) + 1;
  await WorkflowStep.updateMany(
    { workflowId: workflow._id, status: 'FAILED' },
    { $set: { status: 'PENDING', error: null, verificationStatus: 'PENDING' } }
  );

  return executeWorkflow({ workflow, user, ipAddress });
}
