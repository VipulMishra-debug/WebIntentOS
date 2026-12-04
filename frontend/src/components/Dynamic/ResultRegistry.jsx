import React from 'react';
import ProductComparisonResult from './ProductComparisonResult.jsx';
import PaymentInvestigationResult from './PaymentInvestigationResult.jsx';
import SalesReportResult from './SalesReportResult.jsx';
import {
  AnalyticsResult,
  ProductSearchResult,
  HistoryResult,
  ReportDeletionResult,
  GenericRecordResult,
} from './AnalyticsAndHistoryResults.jsx';

/**
 * Validated React Component Registry.
 * Strictly maps verified backend resultType keys to known React components.
 * NEVER evaluates arbitrary HTML, Markdown scripts, or raw code from AI output.
 */
const COMPONENT_REGISTRY = {
  ProductComparisonResult,
  PaymentInvestigationResult,
  SalesReportResult,
  AnalyticsResult,
  ProductSearchResult,
  HistoryResult,
  ReportDeletionResult,
  ProductDetailResult: GenericRecordResult,
  TransactionDetailResult: GenericRecordResult,
};

export default function ResultRegistry({ resultType, resultPayload }) {
  if (!resultType || !resultPayload) {
    return null;
  }

  const Component = COMPONENT_REGISTRY[resultType];
  if (!Component) {
    return (
      <div className="glass-panel p-4 text-xs text-slate-400">
        Completed workflow with unmapped display type <span className="font-mono">{resultType}</span>.
      </div>
    );
  }

  return <Component payload={resultPayload} />;
}
