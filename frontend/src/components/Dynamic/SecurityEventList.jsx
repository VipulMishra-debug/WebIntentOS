import React from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import StatusBadge from '../Common/StatusBadge.jsx';

export default function SecurityEventList({ events = [], compact = false }) {
  if (!events.length) {
    return (
      <div className="glass-surface p-6 text-center text-sm text-slate-400">
        No security events recorded for the current filter.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {events.map((evt) => (
        <div
          key={evt.eventId || evt._id}
          className={`glass-surface p-3.5 border ${
            evt.blocked ? 'border-rose-500/25 bg-rose-950/10' : 'border-slate-800/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {evt.blocked ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="font-mono text-xs font-semibold text-slate-200">
                {evt.eventType}
              </span>
              {evt.toolName && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 text-sky-300 border border-slate-700/70">
                  {evt.toolName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={evt.severity} />
              {evt.blocked && <StatusBadge status="BLOCKED" />}
              <span className="text-[11px] text-slate-500 font-mono">
                {evt.createdAt ? new Date(evt.createdAt).toLocaleString() : ''}
              </span>
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-300 leading-relaxed">{evt.reason}</p>

          {!compact && (evt.userEmail || evt.commandSnippet) && (
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-400">
              {evt.userEmail && (
                <span>
                  Actor: <strong className="text-slate-200">{evt.userEmail}</strong> ({evt.userRole})
                </span>
              )}
              {evt.commandSnippet && (
                <span className="font-mono truncate max-w-xl">
                  Input: &ldquo;{evt.commandSnippet}&rdquo;
                </span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
