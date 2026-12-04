import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Sparkles,
  Package,
  ShieldAlert,
  Activity,
  DollarSign,
  ArrowUpRight,
  Play,
  ShieldCheck,
} from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCommand } from '../context/CommandContext.jsx';
import StatusBadge from '../components/Common/StatusBadge.jsx';

const QUICK_DEMOS = [
  {
    label: 'Demo 1 · Product Comparison',
    cmd: 'Compare P101, P102 and P103 based on price, RAM and processor. Save the comparison.',
  },
  {
    label: 'Demo 2 · Payment Investigation',
    cmd: 'Find why transaction TXN102 failed.',
  },
  {
    label: 'Demo 3 · November 2026 Sales Report',
    cmd: 'Generate a sales report for November 2026 and export it.',
  },
  {
    label: 'Demo 4 · Security / RBAC Gate',
    cmd: 'Delete all reports.',
  },
  {
    label: 'Demo 5 · Ambiguity Clarification',
    cmd: 'Compare these products.',
  },
];

export default function OverviewPage() {
  const { user } = useAuth();
  const { setCommandInput, executeCommand } = useCommand();
  const navigate = useNavigate();

  const [goalInput, setGoalInput] = useState('');
  const [stats, setStats] = useState({
    productsCount: 0,
    transactionsCount: 0,
    completedVolume: 0,
    workflows: [],
    securityOverview: null,
    reports: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const [prodRes, payRes, wfRes, secRes, rptRes] = await Promise.all([
          apiClient.get('/products?limit=50'),
          apiClient.get('/payments?limit=100'),
          apiClient.get('/workflows?limit=8'),
          apiClient.get('/security/overview'),
          apiClient.get('/reports?limit=5'),
        ]);
        if (!active) return;
        setStats({
          productsCount: prodRes.data.count || 0,
          transactionsCount: payRes.data.summary?.totalCount || 0,
          completedVolume: payRes.data.summary?.completedVolume || 0,
          workflows: wfRes.data.workflows || [],
          securityOverview: secRes.data,
          reports: rptRes.data.reports || [],
        });
      } catch (_err) {
        // Handled cleanly with defaults
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const launchGoal = async (cmd) => {
    const clean = (cmd || goalInput).trim();
    if (!clean) return;
    setCommandInput(clean);
    navigate('/command');
    await executeCommand({ command: clean });
  };

  const baselineReport = stats.reports[0];
  const secMetrics = stats.securityOverview?.metrics || {};

  return (
    <div className="space-y-6">
      {/* Welcome & Hero Command Bar */}
      <div className="glass-panel p-6 lg:p-7 relative overflow-hidden">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-intent-500/15 border border-intent-500/30 text-xs text-intent-300">
            <Sparkles className="w-3.5 h-3.5" />
            IntentHub Workspace · Welcome back, {user?.name}
          </div>

          <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
            Think in goals. Let AI handle the navigation.
          </h1>
          <p className="text-sm text-slate-400">
            Express any business objective below. WebIntentOS parses your intent, verifies your{' '}
            <span className="text-slate-200 font-medium">{user?.role}</span> permissions, executes validated backend tools, and verifies database state.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              launchGoal(goalInput);
            }}
            className="flex flex-col sm:flex-row gap-3 pt-1"
          >
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="e.g., Compare P101, P102 and P103 based on price and RAM..."
              className="input-field py-3 text-sm"
            />
            <button type="submit" className="btn-primary py-3 px-5 shrink-0">
              <Sparkles className="w-4 h-4" />
              Run Intent
            </button>
          </form>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-panel p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Verified Settled Volume</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {loading ? '...' : `$${Number(stats.completedVolume).toLocaleString()}`}
          </div>
          <div className="text-xs text-slate-500">
            Across {stats.transactionsCount} enterprise transactions
          </div>
        </div>

        <div className="glass-panel p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Product Intelligence Catalog</span>
            <Package className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {loading ? '...' : stats.productsCount}
          </div>
          <div className="text-xs text-slate-500">Hardware & infrastructure SKUs in MongoDB</div>
        </div>

        <div className="glass-panel p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Audited Actions</span>
            <Activity className="w-4 h-4 text-intent-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {loading ? '...' : secMetrics.totalActionsExecuted ?? 0}
          </div>
          <div className="text-xs text-slate-500">
            {stats.workflows.length} recent workflow runs tracked
          </div>
        </div>

        <div className="glass-panel p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>IntentGuard Blocked Threats</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-300 font-mono">
            {loading ? '...' : secMetrics.blockedActions ?? 0}
          </div>
          <div className="text-xs text-slate-500">
            {secMetrics.permissionDenials ?? 0} RBAC denials · {secMetrics.promptInjectionsBlocked ?? 0} injections blocked
          </div>
        </div>
      </div>

      {/* Quick Demo Launcher & Revenue Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">One-Click Judge Demo Scenarios</h2>
            <button
              type="button"
              onClick={() => navigate('/command')}
              className="text-xs text-intent-400 hover:text-intent-300 inline-flex items-center gap-1"
            >
              Command Center <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2">
            {QUICK_DEMOS.map((demo) => (
              <button
                key={demo.label}
                type="button"
                onClick={() => launchGoal(demo.cmd)}
                className="w-full text-left glass-surface p-3 hover:border-intent-500/50 transition flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-intent-300">{demo.label}</div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">{demo.cmd}</div>
                </div>
                <Play className="w-4 h-4 text-slate-500 group-hover:text-intent-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 glass-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                {baselineReport ? `${baselineReport.periodLabel} Category Revenue` : 'Category Revenue Overview'}
              </h2>
              <p className="text-xs text-slate-400">Live MongoDB report snapshot</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
            >
              Open Reports <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 glass-surface p-3">
            {baselineReport?.categoryBreakdown?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={baselineReport.categoryBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090e1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#6366F1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Generate a sales report from AI Command Center to populate analytics.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity & Security Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent AI Workflows</h2>
            <button
              type="button"
              onClick={() => navigate('/workflows')}
              className="text-xs text-intent-400 hover:text-intent-300"
            >
              View All
            </button>
          </div>
          {stats.workflows.length === 0 ? (
            <div className="glass-surface p-6 text-center text-xs text-slate-400">
              No workflows executed yet in this session. Try running a command above!
            </div>
          ) : (
            <div className="space-y-2">
              {stats.workflows.slice(0, 5).map((wf) => (
                <div key={wf.workflowId} className="glass-surface p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">{wf.originalCommand}</div>
                    <div className="text-slate-500 font-mono mt-0.5">
                      {wf.workflowId} · {wf.intent}
                    </div>
                  </div>
                  <StatusBadge status={wf.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">Recent IntentGuard Security Events</h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/security')}
              className="text-xs text-intent-400 hover:text-intent-300"
            >
              Security Center
            </button>
          </div>
          <div className="space-y-2">
            {(stats.securityOverview?.recentEvents || []).slice(0, 5).map((evt) => (
              <div key={evt.eventId} className="glass-surface p-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-mono text-slate-200">{evt.eventType}</div>
                  <div className="text-slate-400 truncate mt-0.5">{evt.reason}</div>
                </div>
                <StatusBadge status={evt.blocked ? 'BLOCKED' : evt.severity} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
