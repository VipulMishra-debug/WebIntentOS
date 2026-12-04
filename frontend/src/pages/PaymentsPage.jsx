import React, { useEffect, useState } from 'react';
import { CreditCard, Search, AlertTriangle, History, ShieldAlert } from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/Common/StatusBadge.jsx';
import PaymentInvestigationResult from '../components/Dynamic/PaymentInvestigationResult.jsx';

export default function PaymentsPage() {
  const { hasPermission } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({});
  const [investigations, setInvestigations] = useState([]);
  const [activeTab, setActiveTab] = useState('transactions');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [activeResult, setActiveResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const [payRes, invRes] = await Promise.all([
        apiClient.get('/payments', { params: { status: statusFilter, q: query } }),
        apiClient.get('/payments/investigations'),
      ]);
      setTransactions(payRes.data.transactions || []);
      setSummary(payRes.data.summary || {});
      setInvestigations(invRes.data.investigations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [statusFilter]);

  const handleInvestigate = async (transactionId) => {
    setError('');
    try {
      const { data } = await apiClient.post('/payments/investigate', {
        transactionId,
        save: hasPermission('investigations:write'),
      });
      setActiveResult(data);
      const invRes = await apiClient.get('/payments/investigations');
      setInvestigations(invRes.data.investigations || []);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-intent-400" />
            Payment Investigation
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect enterprise payment records, failure codes, and persist grounded investigations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('transactions')}
            className={activeTab === 'transactions' ? 'btn-primary' : 'btn-secondary'}
          >
            Transactions ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('investigations')}
            className={activeTab === 'investigations' ? 'btn-primary' : 'btn-secondary'}
          >
            <History className="w-4 h-4" />
            Investigation History ({investigations.length})
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">Completed</div>
          <div className="text-xl font-bold text-emerald-300 font-mono mt-1">
            {summary.completedCount ?? 0}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">Failed</div>
          <div className="text-xl font-bold text-rose-300 font-mono mt-1">
            {summary.failedCount ?? 0}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">Completed Volume</div>
          <div className="text-xl font-bold text-white font-mono mt-1">
            ${Number(summary.completedVolume || 0).toLocaleString()}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-400">At-Risk / Failed Volume</div>
          <div className="text-xl font-bold text-amber-300 font-mono mt-1">
            ${Number(summary.failedVolume || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {activeResult && <PaymentInvestigationResult payload={activeResult} />}

      {activeTab === 'transactions' ? (
        <>
          <div className="glass-panel p-4 flex flex-wrap items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadPayments();
              }}
              className="flex-1 min-w-[220px] flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search TXN102, order ID, customer, or failure code..."
                  className="input-field pl-9"
                />
              </div>
              <button type="submit" className="btn-secondary">Filter</button>
            </form>

            <div className="flex gap-1.5">
              {['ALL', 'FAILED', 'COMPLETED', 'PENDING', 'REFUNDED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    statusFilter === st
                      ? 'bg-intent-600/25 border-intent-500/40 text-intent-200'
                      : 'bg-obsidian-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase bg-obsidian-950/60">
                    <th className="py-3 px-4">Transaction</th>
                    <th className="py-3 px-4">Customer / Product</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status / Failure</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Loading transactions...
                      </td>
                    </tr>
                  ) : (
                    transactions.map((txn) => (
                      <tr key={txn.transactionId} className="hover:bg-slate-800/25">
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold text-intent-300">
                            {txn.transactionId}
                          </div>
                          <div className="text-slate-500">{txn.orderId}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-white">{txn.customerAlias}</div>
                          <div className="text-slate-400">
                            {txn.quantity}x {txn.productName} ({txn.productId})
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-white">
                          ${Number(txn.amount).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-400">
                          {new Date(txn.transactionDate).toISOString().slice(0, 10)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={txn.status} />
                          {txn.failureCode && (
                            <div className="mt-1 font-mono text-[11px] text-rose-300 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              {txn.failureCode}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={!hasPermission('investigations:write')}
                            onClick={() => handleInvestigate(txn.transactionId)}
                            className="btn-secondary text-xs py-1.5 px-3"
                            title={
                              !hasPermission('investigations:write')
                                ? 'Requires ANALYST or ADMIN role'
                                : 'Run Payment Investigation'
                            }
                          >
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                            Investigate
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {investigations.length === 0 ? (
            <div className="glass-panel p-8 text-center text-sm text-slate-400">
              No saved payment investigations yet. Click &ldquo;Investigate&rdquo; on a transaction or ask the AI Command Center.
            </div>
          ) : (
            investigations.map((inv) => (
              <div key={inv.investigationId} className="glass-panel p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-intent-400 font-semibold">
                      {inv.investigationId}
                    </span>
                    <span className="font-mono text-white">· {inv.transactionId}</span>
                    <StatusBadge status={inv.severity} />
                    <StatusBadge status={inv.resolutionStatus} />
                  </div>
                  <span className="font-mono text-slate-500">
                    {new Date(inv.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="text-amber-300 font-medium">{inv.rootCauseCategory}</div>
                <p className="text-slate-300">{inv.aiSummary}</p>
                <div className="text-sky-300">Recommended: {inv.recommendedAction}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
