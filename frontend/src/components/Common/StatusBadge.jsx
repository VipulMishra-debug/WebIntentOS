import React from 'react';

const STATUS_STYLES = {
  COMPLETED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  VERIFIED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  SUCCESS: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  GRANTED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  APPROVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  RESOLVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',

  PLANNED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  RUNNING: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  EXECUTING: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  INFO: 'bg-sky-500/15 text-sky-300 border-sky-500/30',

  AWAITING_APPROVAL: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  NEEDS_CLARIFICATION: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  LOW: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  OPEN: 'bg-amber-500/15 text-amber-300 border-amber-500/30',

  FAILED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  BLOCKED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  DENIED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  REJECTED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  HIGH: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  CRITICAL: 'bg-rose-600/25 text-rose-200 border-rose-500/50',
  REFUNDED: 'bg-violet-500/15 text-violet-300 border-violet-500/30',

  VIEWER: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  ANALYST: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  ADMIN: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || 'UNKNOWN').toUpperCase();
  const style = STATUS_STYLES[key] || 'bg-slate-700/40 text-slate-300 border-slate-600/50';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border tracking-wide ${style} ${className}`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}
