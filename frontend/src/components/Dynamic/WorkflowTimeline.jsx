import React from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import StatusBadge from '../Common/StatusBadge.jsx';

function StepIcon({ status }) {
  switch (status) {
    case 'COMPLETED':
      return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    case 'FAILED':
      return <XCircle className="w-4 h-4 text-rose-400" />;
    case 'BLOCKED':
      return <ShieldOff className="w-4 h-4 text-rose-400" />;
    case 'RUNNING':
      return <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />;
    default:
      return <Clock className="w-4 h-4 text-slate-400" />;
  }
}

export default function WorkflowTimeline({ steps = [] }) {
  if (!steps.length) {
    return (
      <div className="text-xs text-slate-500 italic py-2">
        No execution steps generated for this request.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {steps.map((step, idx) => {
        const duration =
          step.startTime && step.completionTime
            ? Math.max(1, new Date(step.completionTime) - new Date(step.startTime))
            : null;

        return (
          <motion.div
            key={step.stepId || idx}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.05 }}
            className="glass-surface p-3.5 border border-slate-800/80"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <StepIcon status={step.status} />
                <span className="font-mono text-xs text-intent-400">{step.stepId}</span>
                <span className="text-sm font-medium text-slate-100">{step.actionName}</span>
              </div>

              <div className="flex items-center gap-2">
                {step.toolName && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700/70 text-sky-300">
                    {step.toolName}()
                  </span>
                )}
                {duration !== null && (
                  <span className="font-mono text-[11px] text-slate-400">{duration}ms</span>
                )}
                <StatusBadge status={step.status} />
                {step.verificationStatus === 'VERIFIED' && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified
                  </span>
                )}
              </div>
            </div>

            {step.parameters && Object.keys(step.parameters).length > 0 && (
              <div className="mt-2 font-mono text-[11px] text-slate-400 bg-obsidian-950/70 rounded px-2.5 py-1.5 overflow-x-auto">
                params: {JSON.stringify(step.parameters)}
              </div>
            )}

            {step.error && (
              <div className="mt-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded px-2.5 py-1.5">
                {step.error}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
