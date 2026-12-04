import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ShieldAlert, ShieldCheck, Lock, Activity, Users } from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/Common/StatusBadge.jsx';
import SecurityEventList from '../components/Dynamic/SecurityEventList.jsx';

export default function SecurityPage() {
  const { hasPermission } = useAuth();
  const [overview, setOverview] = useState(null);
  const [events, setEvents] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [activeTab, setActiveTab] = useState('events');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [error, setError] = useState('');

  const loadSecurityData = async () => {
    try {
      const [ovRes, evtRes, logRes] = await Promise.all([
        apiClient.get('/security/overview'),
        apiClient.get('/security/events', { params: { severity: severityFilter, limit: 50 } }),
        apiClient.get('/security/audit-logs', { params: { limit: 60 } }),
      ]);
      setOverview(ovRes.data);
      setEvents(evtRes.data.events || []);
      setAuditLogs(logRes.data.logs || []);

      if (hasPermission('users:manage')) {
        const usrRes = await apiClient.get('/security/users');
        setUsers(usrRes.data.users || []);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadSecurityData();
  }, [severityFilter]);

  const handleRoleChange = async (userId, newRole) => {
    setError('');
    try {
      await apiClient.patch(`/security/users/${userId}/role`, { role: newRole });
      await loadSecurityData();
    } catch (err) {
      setError(err.message);
    }
  };

  const metrics = overview?.metrics || {};
  const posture = overview?.defensePosture || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-emerald-400" />
            IntentGuard Security Center
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time RBAC enforcement, prompt injection containment, tool allowlisting, and immutable audit trail
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          <Lock className="w-3.5 h-3.5" />
          Zero-Trust AI Execution Active
        </span>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Security KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">Actions Executed</div>
          <div className="text-2xl font-bold text-white font-mono mt-1">
            {metrics.totalActionsExecuted ?? 0}
          </div>
        </div>
        <div className="glass-panel p-4 border-rose-500/25">
          <div className="text-xs text-slate-400">Blocked Actions</div>
          <div className="text-2xl font-bold text-rose-300 font-mono mt-1">
            {metrics.blockedActions ?? 0}
          </div>
        </div>
        <div className="glass-panel p-4 border-amber-500/25">
          <div className="text-xs text-slate-400">Permission Denials</div>
          <div className="text-2xl font-bold text-amber-300 font-mono mt-1">
            {metrics.permissionDenials ?? 0}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">Injections Blocked</div>
          <div className="text-2xl font-bold text-indigo-300 font-mono mt-1">
            {metrics.promptInjectionsBlocked ?? 0}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">Failed Workflows</div>
          <div className="text-2xl font-bold text-slate-200 font-mono mt-1">
            {metrics.failedWorkflows ?? 0}
          </div>
        </div>
      </div>

      {/* Defense Posture & Tool Execution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-panel p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Enforced Security Controls
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              ['Backend RBAC Matrix', posture.rbacEnforced],
              ['Strict Tool Allowlist', posture.toolAllowlistActive],
              ['Zod AI Output Validation', posture.zodSchemaValidation],
              ['Prompt Injection Containment', posture.promptInjectionContainment],
              ['Hash-Bound Approvals', posture.approvalBindingEnabled],
              ['API Rate Limiting', posture.rateLimitingActive],
              ['NoSQL Operator Stripping', posture.nosqlSanitizationActive],
            ].map(([label, active]) => (
              <div key={label} className="glass-surface p-2.5 flex items-center justify-between">
                <span className="text-slate-300">{label}</span>
                <span className="text-[11px] font-mono text-emerald-400">
                  {active !== false ? 'ACTIVE' : 'OFF'}
                </span>
              </div>
            ))}
          </div>

          {/* High Risk Alerts */}
          <div className="pt-2 border-t border-slate-800/70 space-y-2">
            <div className="text-xs font-semibold text-rose-300 uppercase tracking-wider">
              High &amp; Critical Risk Alerts
            </div>
            {(overview?.riskAlerts || []).length === 0 ? (
              <div className="text-xs text-slate-500">No high-severity alerts recorded.</div>
            ) : (
              <SecurityEventList events={overview.riskAlerts.slice(0, 3)} compact />
            )}
          </div>
        </div>

        <div className="lg:col-span-7 glass-panel p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="w-4 h-4 text-sky-400" />
            Tool Execution Statistics
          </div>
          <div className="h-64 glass-surface p-3">
            {(overview?.toolExecutionStats || []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview.toolExecutionStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="toolName" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090e1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="successCount" name="Success" fill="#10B981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="blockedCount" name="Blocked" fill="#F43F5E" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="failedCount" name="Failed" fill="#F59E0B" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Execute AI commands to populate tool telemetry.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs: Security Events | Auth Activity | Audit Trail | Admin RBAC */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={activeTab === 'events' ? 'btn-primary' : 'btn-secondary'}
          >
            Security Events ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('auth')}
            className={activeTab === 'auth' ? 'btn-primary' : 'btn-secondary'}
          >
            Auth Activity
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={activeTab === 'audit' ? 'btn-primary' : 'btn-secondary'}
          >
            Audit Trail ({auditLogs.length})
          </button>
          {hasPermission('users:manage') && (
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={activeTab === 'users' ? 'btn-primary' : 'btn-secondary'}
            >
              <Users className="w-4 h-4" />
              User RBAC Management
            </button>
          )}
        </div>

        {activeTab === 'events' && (
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
            <option value="INFO">INFO</option>
          </select>
        )}
      </div>

      {activeTab === 'events' && <SecurityEventList events={events} />}

      {activeTab === 'auth' && (
        <SecurityEventList events={overview?.authActivities || []} />
      )}

      {activeTab === 'audit' && (
        <div className="glass-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase bg-obsidian-950/60">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Tool</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {auditLogs.map((log) => (
                  <tr key={log.logId} className="hover:bg-slate-800/25">
                    <td className="py-2.5 px-4 font-mono text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="text-slate-200">{log.userEmail}</span>{' '}
                      <span className="text-slate-500">({log.userRole})</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-sky-300">{log.toolName}</td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={log.outcome} />
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={log.verificationStatus} />
                    </td>
                    <td className="py-2.5 px-4 text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'users' && hasPermission('users:manage') && (
        <div className="glass-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase bg-obsidian-950/60">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Current Role</th>
                  <th className="py-3 px-4 text-right">Update Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">{u.name}</div>
                      <div className="text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{u.department}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="input-field w-auto py-1 text-xs"
                      >
                        <option value="VIEWER">VIEWER</option>
                        <option value="ANALYST">ANALYST</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
