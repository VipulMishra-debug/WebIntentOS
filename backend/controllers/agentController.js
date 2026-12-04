import Workflow from '../models/Workflow.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  interpretRequestSchema,
  planRequestSchema,
  executeRequestSchema,
} from '../validators/agentValidators.js';
import { inspectCommandForInjection } from '../services/promptGuardService.js';
import { parseIntentWithAI } from '../services/geminiService.js';
import { evaluateClarification } from '../services/clarificationService.js';
import { createPlannedWorkflow } from '../services/workflowPlanner.js';
import { executeWorkflow } from '../services/workflowExecutor.js';

export const interpretCommand = asyncHandler(async (req, res) => {
  const parsedBody = interpretRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    throw new AppError('Invalid command input.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsedBody.error.issues,
    });
  }

  const { command, clarificationAnswers } = parsedBody.data;
  const guard = await inspectCommandForInjection({
    command,
    user: req.user,
    ipAddress: req.ip,
  });

  if (!guard.safe) {
    throw new AppError(guard.message, 403, {
      code: 'PROMPT_INJECTION_BLOCKED',
      details: { reasons: guard.reasons },
      recoverable: false,
    });
  }

  const { parsed, interpreterSource, modelUsed } = await parseIntentWithAI(command, {
    clarificationAnswers,
  });

  const evaluated = evaluateClarification(parsed, clarificationAnswers);

  res.status(200).json({
    success: true,
    interpreterSource,
    modelUsed,
    interpretation: evaluated,
  });
});

export const planWorkflowHandler = asyncHandler(async (req, res) => {
  const parsedBody = planRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    throw new AppError('Invalid workflow plan request.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsedBody.error.issues,
    });
  }

  const { command, clarificationAnswers } = parsedBody.data;
  const guard = await inspectCommandForInjection({
    command,
    user: req.user,
    ipAddress: req.ip,
  });

  if (!guard.safe) {
    throw new AppError(guard.message, 403, {
      code: 'PROMPT_INJECTION_BLOCKED',
      details: { reasons: guard.reasons },
      recoverable: false,
    });
  }

  const { parsed, interpreterSource, modelUsed } = await parseIntentWithAI(command, {
    clarificationAnswers,
  });
  const evaluated = evaluateClarification(parsed, clarificationAnswers);

  const idempotencyKey = req.headers['x-idempotency-key'] || null;
  const { workflow, steps, deniedInfo } = await createPlannedWorkflow({
    user: req.user,
    command,
    parsedIntent: evaluated,
    interpreterSource,
    idempotencyKey,
  });

  res.status(201).json({
    success: true,
    interpreterSource,
    modelUsed,
    workflow: workflow.toObject(),
    steps: steps.map((s) => s.toObject()),
    deniedInfo,
  });
});

export const executeAgentCommand = asyncHandler(async (req, res) => {
  const parsedBody = executeRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    throw new AppError('Invalid execution payload.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsedBody.error.issues,
    });
  }

  const { command, workflowId, clarificationAnswers, requireExplicitApproval } = parsedBody.data;
  const idempotencyKey = req.headers['x-idempotency-key'] || null;

  let workflow;

  if (workflowId) {
    workflow = await Workflow.findOne({ workflowId });
    if (!workflow) {
      throw new AppError(`Workflow ${workflowId} not found.`, 404, {
        code: 'WORKFLOW_NOT_FOUND',
      });
    }
    if (
      req.user.role !== 'ADMIN' &&
      workflow.userId.toString() !== req.user._id.toString()
    ) {
      throw new AppError('Unauthorized workflow execution request.', 403, {
        code: 'WORKFLOW_FORBIDDEN',
      });
    }
  } else {
    if (!command) {
      throw new AppError('Provide either a natural-language command or a planned workflowId.', 400, {
        code: 'MISSING_COMMAND',
      });
    }

    if (idempotencyKey) {
      const existing = await Workflow.findOne({
        userId: req.user._id,
        idempotencyKey,
        status: 'COMPLETED',
      });
      if (existing) {
        const WorkflowStep = (await import('../models/WorkflowStep.js')).default;
        const steps = await WorkflowStep.find({ workflowId: existing._id }).sort({ order: 1 }).lean();
        return res.status(200).json({
          success: true,
          idempotentReplay: true,
          workflow: existing.toObject(),
          steps,
        });
      }
    }

    const guard = await inspectCommandForInjection({
      command,
      user: req.user,
      ipAddress: req.ip,
    });

    if (!guard.safe) {
      throw new AppError(guard.message, 403, {
        code: 'PROMPT_INJECTION_BLOCKED',
        details: { reasons: guard.reasons },
        recoverable: false,
      });
    }

    const { parsed, interpreterSource } = await parseIntentWithAI(command, {
      clarificationAnswers,
    });
    const evaluated = evaluateClarification(parsed, clarificationAnswers);

    const planned = await createPlannedWorkflow({
      user: req.user,
      command,
      parsedIntent: evaluated,
      interpreterSource,
      idempotencyKey,
      requireExplicitApproval: Boolean(requireExplicitApproval),
    });
    workflow = planned.workflow;
  }

  const execution = await executeWorkflow({
    workflow,
    user: req.user,
    ipAddress: req.ip,
  });

  const statusCode = execution.workflow.status === 'BLOCKED' ? 403 : 200;

  return res.status(statusCode).json({
    success: execution.workflow.status !== 'BLOCKED',
    workflow: execution.workflow,
    steps: execution.steps,
  });
});
