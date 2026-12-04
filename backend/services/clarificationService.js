/**
 * Clarification Engine:
 * Independently verifies whether extracted entities are complete enough
 * to execute a safe workflow. Never executes incomplete state-changing commands.
 */
export function evaluateClarification(parsedIntent, clarificationAnswers = {}) {
  const merged = structuredClone(parsedIntent);
  merged.entities = merged.entities || {};
  merged.constraints = merged.constraints || {};

  // Merge user-supplied clarification answers safely
  if (clarificationAnswers && typeof clarificationAnswers === 'object') {
    if (clarificationAnswers.productIds) {
      const rawIds = Array.isArray(clarificationAnswers.productIds)
        ? clarificationAnswers.productIds
        : String(clarificationAnswers.productIds)
            .split(/[\s,]+/)
            .map((s) => s.trim().toUpperCase())
            .filter((s) => /^P\d{3,}$/.test(s));
      if (rawIds.length > 0) {
        merged.entities.productIds = [...new Set(rawIds)];
      }
    }
    if (clarificationAnswers.transactionId) {
      const txn = String(clarificationAnswers.transactionId).trim().toUpperCase();
      if (/^TXN\d{3,}$/.test(txn)) {
        merged.entities.transactionId = txn;
      }
    }
    if (clarificationAnswers.periodLabel) {
      merged.entities.periodLabel = String(clarificationAnswers.periodLabel).trim();
    }
    if (clarificationAnswers.month) {
      merged.entities.month = Number(clarificationAnswers.month);
    }
    if (clarificationAnswers.year) {
      merged.entities.year = Number(clarificationAnswers.year);
    }
    if (clarificationAnswers.reportId) {
      merged.entities.reportId = String(clarificationAnswers.reportId).trim();
    }
    if (clarificationAnswers.searchQuery) {
      merged.entities.searchQuery = String(clarificationAnswers.searchQuery).trim();
    }
  }

  const missing = [];
  const questions = [];

  switch (merged.intent) {
    case 'compare_products':
    case 'save_comparison': {
      const ids = [...new Set((merged.entities.productIds || []).filter((id) => /^P\d{3,}$/.test(id)))];
      merged.entities.productIds = ids;
      if (ids.length === 0) {
        missing.push('productIds');
        questions.push(
          'Which products would you like to compare? Please provide at least two Product IDs (for example: P101, P102, P103).'
        );
      } else if (ids.length === 1) {
        missing.push('secondProductId');
        questions.push(
          `You specified ${ids[0]}. Please provide at least one more Product ID (for example: P102 or P103) to perform a comparison.`
        );
      }
      break;
    }

    case 'investigate_payment':
    case 'create_investigation': {
      const txnId = merged.entities.transactionId;
      if (!txnId || !/^TXN\d{3,}$/.test(txnId)) {
        missing.push('transactionId');
        questions.push(
          'Which transaction ID would you like to investigate? Please specify an ID such as TXN102.'
        );
      }
      break;
    }

    case 'generate_sales_report': {
      const hasPeriod =
        Boolean(merged.entities.periodLabel) ||
        (Boolean(merged.entities.month) && Boolean(merged.entities.year));
      if (!hasPeriod) {
        missing.push('periodLabel');
        questions.push(
          'Which month and year should the sales report cover (for example: November 2026 or October 2026)?'
        );
      }
      break;
    }

    case 'delete_reports': {
      if (!merged.constraints.deleteAll && !merged.entities.reportId) {
        missing.push('reportId');
        questions.push(
          'Please specify which Report ID to delete, or confirm if you want to delete all reports.'
        );
      }
      break;
    }

    case 'unknown_intent': {
      missing.push('clearObjective');
      questions.push(
        'I could not map that request to an IntentHub workflow. Try asking to compare products (e.g., P101, P102, P103), investigate a transaction (e.g., TXN102), generate a monthly sales report, or inspect your activity history.'
      );
      break;
    }

    default:
      break;
  }

  merged.missingInformation = missing;
  merged.clarificationQuestions = questions;
  merged.needsClarification = missing.length > 0;

  return merged;
}
