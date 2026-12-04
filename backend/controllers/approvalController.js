import { asyncHandler } from '../utils/asyncHandler.js';
import {
  approveAndExecuteWorkflow,
  rejectWorkflowApproval,
} from '../services/workflowExecutor.js';

export const approveHandler = asyncHandler(async (req, res) => {
  const result = await approveAndExecuteWorkflow({
    workflowPublicId: req.params.id,
    user: req.user,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    approved: true,
    ...result,
  });
});

export const rejectHandler = asyncHandler(async (req, res) => {
  const reason = req.body?.reason || 'Rejected by user at approval gate';
  const result = await rejectWorkflowApproval({
    workflowPublicId: req.params.id,
    user: req.user,
    reason,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    rejected: true,
    ...result,
  });
});
