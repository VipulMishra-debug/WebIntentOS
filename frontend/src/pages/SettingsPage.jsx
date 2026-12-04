import React, { useEffect, useState } from 'react';
import { Settings, ShieldCheck, Cpu, Database, KeyRound } from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/Common/StatusBadge.jsx';

export default function SettingsPage() {
  const { user, permissions } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    apiClient
      .get('/health')
      .then((res) => setHealth(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-intent-400" />
          Workspace &amp; Platform Settings
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Inspect active RBAC permissions, backend health, and AI integration status
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User & RBAC Profile */}
        <div className="glass-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <KeyRound className="w-4 h-4 text-intent-400" />
              Active Identity &amp; Role Scope
            </div>
            <StatusBadge status={user?.role} />
          </div>

          <div className="glass-surface p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Name</span>
              <span className="text-white font-medium">{user?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Email</span>
              <span className="text-white font-mono">{user?.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Department</span>
              <span className="text-slate-200">{user?.department}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              Backend-Verified Permissions ({permissions.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {permissions.map((perm) => (
                <span
                  key={perm}
                  className="px-2.5 py-1 rounded-md bg-obsidian-950 border border-slate-800 font-mono text-[11px] text-emerald-300"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* System Health & AI Engine */}
        <div className="glass-panel p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="w-4 h-4 text-sky-400" />
            Backend Engine &amp; AI Runtime Status
          </div>

          {!health ? (
            <div className="text-xs text-slate-400">Fetching /api/health...</div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="glass-surface p-3.5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-300">
                  <Database className="w-4 h-4 text-emerald-400" />
                  MongoDB Connection
                </span>
                <StatusBadge status={health.database?.connected ? 'VERIFIED' : 'FAILED'} />
              </div>

              <div className="glass-surface p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-medium">Google Gemini API</span>
                  <span
                    className={`font-mono ${
                      health.ai?.configured ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {health.ai?.configured ? 'LIVE KEY CONFIGURED' : 'SEMANTIC FALLBACK ACTIVE'}
                  </span>
                </div>
                <p className="text-slate-400">
                  Target Model: <span className="font-mono text-slate-200">{health.ai?.model}</span>. Secrets remain strictly server-side in backend environment variables.
                </p>
              </div>

              <div className="glass-surface p-3.5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-intent-400" />
                  Environment / Uptime
                </span>
                <span className="font-mono text-slate-300">
                  {health.environment} · {health.uptimeSeconds}s
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
