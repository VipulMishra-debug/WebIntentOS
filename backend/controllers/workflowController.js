import Workflow from '../models/Workflow.js';
import WorkflowStep from '../models/WorkflowStep.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { retryFailedWorkflow } from '../services/workflowExecutor.js';

export const listWorkflows = asyncHandler(async (req, res) => {
  const { status, intent, limit } = req.query;
  const filter = req.user.role === 'ADMIN' ? {} : { userId: req.user._id };

  if (status && status !== 'ALL') filter.status = String(status).toUpperCase();
  if (intent && intent !== 'ALL') filter.intent = String(intent);

  const workflows = await Workflow.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 40, 100))
    .lean();

  res.status(200).json({
    success: true,
    count: workflows.length,
    workflows,
  });
});

export const getWorkflowDetails = asyncHandler(async (req, res) => {
  const workflow = await Workflow.findOne({ workflowId: req.params.id }).lean();
  if (!workflow) {
    throw new AppError(`Workflow ${req.params.id} was not found.`, 404, {
      code: 'WORKFLOW_NOT_FOUND',
    });
  }

  if (req.user.role !== 'ADMIN' && workflow.userId.toString() !== req.user._id.toString()) {
    throw new AppError('You are not authorized to inspect this workflow.', 403, {
      code: 'WORKFLOW_FORBIDDEN',
    });
  }

  const steps = await WorkflowStep.find({ workflowId: workflow._id }).sort({ order: 1 }).lean();

  res.status(200).json({
    success: true,
    workflow,
    steps,
  });
});

export const retryWorkflowHandler = asyncHandler(async (req, res) => {
  const result = await retryFailedWorkflow({
    workflowPublicId: req.params.id,
    user: req.user,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});
