import React from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, ShieldAlert, Wrench } from 'lucide-react';
import StatusBadge from '../Common/StatusBadge.jsx';

export default function PaymentInvestigationResult({ payload }) {
  const txn = payload?.transaction;
  const inv = payload?.investigation;
  if (!txn) return null;

  const failureCode = inv?.failureCode || txn.failureCode;
  const failureReason = inv?.failureReason || txn.failureReason;
  const rootCause = inv?.rootCauseCategory || payload.rootCauseCategory;
  const recommendedAction = inv?.recommendedAction || payload.recommendedAction;
  const summary = inv?.aiSummary || payload.summary;
  const severity = inv?.severity || payload.severity || 'MEDIUM';

  return (
    <div className="glass-panel p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              txn.status === 'FAILED'
                ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
            }`}
          >
            {txn.status === 'FAILED' ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <CreditCard className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-white">
                Payment Investigation · <span className="font-mono">{txn.transactionId}</span>
              </h3>
              <StatusBadge status={txn.status} />
              <StatusBadge status={severity} />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Order {txn.orderId} · {txn.customerAlias} · Gateway: {txn.gateway}
            </p>
          </div>
        </div>

        {inv?.investigationId && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Audit Record: {inv.investigationId}
          </span>
        )}
      </div>

      {/* Transaction Facts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="glass-surface p-3">
          <div className="text-slate-400">Amount</div>
          <div className="text-base font-semibold text-white font-mono mt-0.5">
            ${Number(txn.amount).toLocaleString()} {txn.currency}
          </div>
        </div>
        <div className="glass-surface p-3">
          <div className="text-slate-400">Product</div>
          <div className="text-sm font-medium text-white mt-0.5">
            {txn.quantity}x {txn.productName}
          </div>
        </div>
        <div className="glass-surface p-3">
          <div className="text-slate-400">Method & Risk</div>
          <div className="text-sm font-medium text-white mt-0.5">
            {txn.paymentMethod} · Risk {txn.riskScore}/100
          </div>
        </div>
        <div className="glass-surface p-3">
          <div className="text-slate-400">Root Cause Category</div>
          <div className="text-sm font-medium text-amber-300 mt-0.5">{rootCause}</div>
        </div>
      </div>

      {/* Failure Diagnostic Box */}
      {failureReason && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-300 uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4" />
            Failure Code: {failureCode}
          </div>
          <p className="text-sm text-rose-100 leading-relaxed">{failureReason}</p>
        </div>
      )}

      {/* Summary & Remediation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-surface p-4 space-y-1.5">
          <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            Grounded Diagnostic Summary
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{summary}</p>
        </div>
        <div className="glass-surface p-4 space-y-1.5 border-sky-500/25">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300 uppercase tracking-wider">
            <Wrench className="w-3.5 h-3.5" />
            Recommended Remediation
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{recommendedAction}</p>
        </div>
      </div>
    </div>
  );
}
