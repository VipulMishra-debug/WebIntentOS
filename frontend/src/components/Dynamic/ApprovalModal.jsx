import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, Check, X, Lock } from 'lucide-react';

export default function ApprovalModal({ workflow, onApprove, onReject, isProcessing }) {
  const [rejectionReason, setRejectionReason] = useState('');

  if (!workflow || workflow.status !== 'AWAITING_APPROVAL') {
    return null;
  }

  const approval = workflow.approval || {};

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-panel border-amber-500/40 bg-amber-950/15 p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-amber-200">
              Human-in-the-Loop Approval Gate Required
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {approval.reason || 'This workflow requires explicit authorization before modifying state.'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/25">
          <Lock className="w-3 h-3" />
          Hash-Bound
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="glass-surface p-3 space-y-1">
          <div className="text-slate-400">Proposed Tool Action</div>
          <div className="font-mono text-amber-300 font-semibold">{approval.proposedAction}</div>
        </div>
        <div className="glass-surface p-3 space-y-1">
          <div className="text-slate-400">Cryptographic Action Signature</div>
          <div className="font-mono text-slate-300 truncate">{approval.actionHash}</div>
        </div>
      </div>

      <div className="glass-surface p-3">
        <div className="text-xs text-slate-400 mb-1">Exact Bound Parameters</div>
        <pre className="font-mono text-xs text-slate-200 overflow-x-auto">
          {JSON.stringify(approval.proposedParams || {}, null, 2)}
        </pre>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => onApprove(workflow.workflowId)}
          className="btn-primary bg-emerald-600 hover:bg-emerald-500"
        >
          <Check className="w-4 h-4" />
          Approve & Execute Exact Action
        </button>

        <div className="flex items-center gap-2 flex-1">
          <input
            type="text"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Optional rejection reason..."
            className="input-field py-2"
          />
          <button
            type="button"
            disabled={isProcessing}
            onClick={() =>
              onReject(workflow.workflowId, rejectionReason || 'Rejected at Approval Gate')
            }
            className="btn-danger shrink-0"
          >
            <X className="w-4 h-4" />
            Reject
          </button>
        </div>
      </div>
    </motion.div>
  );
}
