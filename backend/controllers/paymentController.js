import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { investigatePaymentSchema } from '../validators/businessValidators.js';
import {
  listTransactions,
  getTransaction,
  investigatePayment,
  createInvestigation,
  listInvestigations,
} from '../services/paymentService.js';
import { recordActionLog } from '../services/auditService.js';

export const getPayments = asyncHandler(async (req, res) => {
  const { status, paymentMethod, q, startDate, endDate, limit } = req.query;
  const result = await listTransactions({
    status,
    paymentMethod,
    query: q,
    startDate,
    endDate,
    limit,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getPaymentById = asyncHandler(async (req, res) => {
  const transaction = await getTransaction(req.params.id);
  res.status(200).json({
    success: true,
    transaction,
  });
});

export const investigatePaymentHandler = asyncHandler(async (req, res) => {
  const parsed = investigatePaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid payment investigation request.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const { transactionId, save } = parsed.data;
  const idempotencyKey = req.headers['x-idempotency-key'] || null;

  if (save) {
    const saved = await createInvestigation({
      userId: req.user._id,
      transactionId,
      idempotencyKey,
    });

    await recordActionLog({
      user: req.user,
      toolName: 'createInvestigation',
      action: 'INVESTIGATE_PAYMENT',
      parameters: { transactionId },
      outcome: 'SUCCESS',
      verificationStatus: saved.verified ? 'VERIFIED' : 'FAILED',
      ipAddress: req.ip,
      details: `Investigation ${saved.investigation.investigationId} saved for ${transactionId}.`,
    });

    return res.status(saved.alreadyExisted ? 200 : 201).json({
      success: true,
      saved: true,
      alreadyExisted: saved.alreadyExisted,
      verified: saved.verified,
      investigation: saved.investigation,
      transaction: saved.transaction,
    });
  }

  const finding = await investigatePayment({ transactionId });
  await recordActionLog({
    user: req.user,
    toolName: 'investigatePayment',
    action: 'INVESTIGATE_PAYMENT',
    parameters: { transactionId },
    outcome: 'SUCCESS',
    verificationStatus: 'VERIFIED',
    ipAddress: req.ip,
    details: `Investigated ${transactionId}.`,
  });

  return res.status(200).json({
    success: true,
    saved: false,
    ...finding,
  });
});

export const getInvestigationsHandler = asyncHandler(async (req, res) => {
  const investigations = await listInvestigations({
    user: req.user,
    limit: Number(req.query.limit) || 30,
  });
  res.status(200).json({
    success: true,
    count: investigations.length,
    investigations,
  });
});
