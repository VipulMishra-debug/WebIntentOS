import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Package,
  CreditCard,
  BarChart3,
  History,
  ShieldAlert,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  Compass,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCommand } from '../../context/CommandContext.jsx';
import StatusBadge from '../Common/StatusBadge.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/command', label: 'AI Command Center', icon: Sparkles },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/workflows', label: 'Workflow History', icon: History },
  { to: '/security', label: 'IntentGuard Security', icon: ShieldAlert },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { setCommandInput, executeCommand, activeWorkflow } = useCommand();
  const [quickGoal, setQuickGoal] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleQuickSearchSubmit = async (e) => {
    e.preventDefault();
    const trimmed = quickGoal.trim();
    if (!trimmed) return;
    setCommandInput(trimmed);
    setQuickGoal('');
    navigate('/command');
    await executeCommand({ command: trimmed });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const hasAlert =
    activeWorkflow?.status === 'AWAITING_APPROVAL' ||
    activeWorkflow?.status === 'BLOCKED';

  return (
    <div className="min-h-screen flex bg-obsidian-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 border-r border-slate-800/80 bg-obsidian-900/60 backdrop-blur-xl sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800/80 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-intent-500 to-sky-500 flex items-center justify-center shadow-glow">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">WebIntentOS</div>
            <div className="text-[11px] text-slate-400">IntentHub Enterprise</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-intent-600/20 text-white border border-intent-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0 text-intent-400" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80">
          <div className="glass-surface p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">IntentGuard Status</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Enforced
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Allowlisted tools, RBAC & Zod verification active on all AI actions.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-obsidian-900 border-r border-slate-800 flex flex-col h-full z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-semibold text-white">WebIntentOS</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        isActive
                          ? 'bg-intent-600/20 text-white border border-intent-500/30'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 text-intent-400" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 border-b border-slate-800/80 bg-obsidian-950/85 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Toggle navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleQuickSearchSubmit} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickGoal}
                onChange={(e) => setQuickGoal(e.target.value)}
                placeholder="Type an objective anywhere (e.g. Find why TXN102 failed)..."
                className="w-full pl-10 pr-4 py-2 rounded-lg bg-obsidian-900/90 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-intent-500/70 transition"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/security')}
              className="relative p-2 rounded-lg bg-obsidian-900 border border-slate-800 text-slate-400 hover:text-white transition"
              title="IntentGuard Security Notifications"
            >
              <Bell className="w-4 h-4" />
              {hasAlert && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>

            <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-slate-800">
              <div className="text-right">
                <div className="text-xs font-medium text-slate-200">{user?.name}</div>
                <div className="text-[11px] text-slate-500">{user?.email}</div>
              </div>
              <StatusBadge status={user?.role} />
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white transition"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
