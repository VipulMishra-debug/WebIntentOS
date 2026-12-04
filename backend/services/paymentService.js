import Transaction from '../models/Transaction.js';
import Investigation from '../models/Investigation.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/sanitize.js';
import { generatePublicId } from '../utils/ids.js';

export async function listTransactions({
  status = '',
  paymentMethod = '',
  query = '',
  startDate,
  endDate,
  limit = 60,
} = {}) {
  const filter = {};

  if (status && status !== 'ALL') {
    filter.status = String(status).toUpperCase();
  }
  if (paymentMethod && paymentMethod !== 'ALL') {
    filter.paymentMethod = String(paymentMethod).toUpperCase();
  }
  if (query && query.trim()) {
    const safeRegex = new RegExp(escapeRegex(query.trim()), 'i');
    filter.$or = [
      { transactionId: safeRegex },
      { orderId: safeRegex },
      { productId: safeRegex },
      { productName: safeRegex },
      { customerAlias: safeRegex },
      { failureCode: safeRegex },
    ];
  }
  if (startDate || endDate) {
    filter.transactionDate = {};
    if (startDate) filter.transactionDate.$gte = new Date(startDate);
    if (endDate) filter.transactionDate.$lte = new Date(endDate);
  }

  const transactions = await Transaction.find(filter)
    .sort({ transactionDate: -1 })
    .limit(Math.min(Number(limit) || 60, 200))
    .lean();

  const summary = transactions.reduce(
    (acc, t) => {
      acc.totalCount += 1;
      if (t.status === 'COMPLETED') {
        acc.completedCount += 1;
        acc.completedVolume += t.amount;
      } else if (t.status === 'FAILED') {
        acc.failedCount += 1;
        acc.failedVolume += t.amount;
      } else if (t.status === 'REFUNDED') {
        acc.refundedCount += 1;
      } else if (t.status === 'PENDING') {
        acc.pendingCount += 1;
      }
      return acc;
    },
    {
      totalCount: 0,
      completedCount: 0,
      failedCount: 0,
      refundedCount: 0,
      pendingCount: 0,
      completedVolume: 0,
      failedVolume: 0,
    }
  );

  return { transactions, summary };
}

export async function getTransaction(transactionId) {
  const normalized = String(transactionId || '').trim().toUpperCase();
  if (!/^TXN\d{3,}$/.test(normalized)) {
    throw new AppError(`Invalid transaction ID "${transactionId}". Expected format like TXN102.`, 400, {
      code: 'INVALID_TRANSACTION_ID',
    });
  }

  const txn = await Transaction.findOne({ transactionId: normalized }).lean();
  if (!txn) {
    throw new AppError(`Transaction ${normalized} was not found in payment records.`, 404, {
      code: 'TRANSACTION_NOT_FOUND',
      details: { transactionId: normalized },
    });
  }
  return txn;
}

const FAILURE_PLAYBOOK = {
  '3DS_AUTH_TIMEOUT': {
    rootCauseCategory: 'Issuer 3-D Secure Timeout',
    severity: 'HIGH',
    recommendedAction:
      'Initiate a fresh PaymentIntent with out-of-band corporate approval or offer ACH Wire fallback.',
  },
  INSUFFICIENT_FUNDS: {
    rootCauseCategory: 'Corporate Treasury Credit Limit',
    severity: 'MEDIUM',
    recommendedAction:
      'Request customer treasury limit uplift or split procurement into approved PO milestones.',
  },
  FRAUD_VELOCITY_BLOCK: {
    rootCauseCategory: 'Automated Risk & Velocity Control',
    severity: 'CRITICAL',
    recommendedAction:
      'Verify corporate ASN/IP origin with account owner before whitelisting retry attempt.',
  },
  CARD_EXPIRED: {
    rootCauseCategory: 'Expired Payment Instrument',
    severity: 'LOW',
    recommendedAction:
      'Prompt procurement admin to rotate stored card credentials in Stripe billing portal.',
  },
  GATEWAY_TOKEN_MISMATCH: {
    rootCauseCategory: 'Webhook / Settlement Token Desync',
    severity: 'HIGH',
    recommendedAction:
      'Re-synchronize gateway webhook signing key and retry using a new idempotency key.',
  },
};

export async function investigatePayment({ transactionId }) {
  const txn = await getTransaction(transactionId);

  if (txn.status !== 'FAILED') {
    const summary = `Transaction ${txn.transactionId} (${txn.productName}, $${txn.amount.toLocaleString()}) is currently in status ${txn.status}. No payment gateway failure was recorded.`;
    return {
      transaction: txn,
      rootCauseCategory: txn.status === 'COMPLETED' ? 'Successful Settlement' : `Status: ${txn.status}`,
      severity: 'LOW',
      recommendedAction:
        txn.status === 'COMPLETED'
          ? 'No remediation required; settlement verified.'
          : `Monitor transaction ${txn.transactionId} through standard reconciliation.`,
      summary,
    };
  }

  const playbook = FAILURE_PLAYBOOK[txn.failureCode] || {
    rootCauseCategory: 'Gateway Declined Authorization',
    severity: 'MEDIUM',
    recommendedAction: 'Review gateway diagnostic logs and re-attempt settlement.',
  };

  const summary = `Transaction ${txn.transactionId} ($${txn.amount.toLocaleString()} for ${txn.quantity}x ${txn.productName} via ${txn.gateway}) FAILED with code ${txn.failureCode}. Recorded gateway reason: ${txn.failureReason} Risk score at attempt: ${txn.riskScore}/100 (latency ${txn.gatewayLatencyMs}ms).`;

  return {
    transaction: txn,
    rootCauseCategory: playbook.rootCauseCategory,
    severity: playbook.severity,
    recommendedAction: playbook.recommendedAction,
    summary,
  };
}

export async function createInvestigation({
  userId,
  transactionId,
  aiSummaryOverride = null,
  workflowId = null,
  idempotencyKey = null,
}) {
  if (idempotencyKey) {
    const existing = await Investigation.findOne({ userId, idempotencyKey }).lean();
    if (existing) {
      const txn = await Transaction.findById(existing.transactionRef).lean();
      return { investigation: existing, transaction: txn, alreadyExisted: true, verified: true };
    }
  }

  const finding = await investigatePayment({ transactionId });
  const investigationId = generatePublicId('INV');

  const created = await Investigation.create({
    investigationId,
    transactionId: finding.transaction.transactionId,
    transactionRef: finding.transaction._id,
    statusSnapshot: finding.transaction.status,
    amountSnapshot: finding.transaction.amount,
    failureCode: finding.transaction.failureCode,
    failureReason: finding.transaction.failureReason,
    rootCauseCategory: finding.rootCauseCategory,
    recommendedAction: finding.recommendedAction,
    aiSummary: aiSummaryOverride || finding.summary,
    severity: finding.severity,
    resolutionStatus: finding.transaction.status === 'FAILED' ? 'OPEN' : 'RESOLVED',
    workflowId,
    userId,
    idempotencyKey: idempotencyKey || null,
  });

  // State verification: verify Investigation record persisted accurately
  const verifiedDoc = await Investigation.findById(created._id).lean();
  const verified =
    Boolean(verifiedDoc) &&
    verifiedDoc.investigationId === investigationId &&
    verifiedDoc.transactionId === finding.transaction.transactionId;

  if (!verified) {
    throw new AppError('Investigation state verification failed after database write.', 500, {
      code: 'STATE_VERIFICATION_FAILED',
    });
  }

  return {
    investigation: verifiedDoc,
    transaction: finding.transaction,
    alreadyExisted: false,
    verified,
  };
}

export async function listInvestigations({ user, limit = 30 }) {
  const filter = user.role === 'ADMIN' ? {} : { userId: user._id };
  return Investigation.find(filter).sort({ createdAt: -1 }).limit(Math.min(limit, 100)).lean();
}
