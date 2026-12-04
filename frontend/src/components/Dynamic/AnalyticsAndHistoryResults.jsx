import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Award, Package, Clock, Trash2, CreditCard } from 'lucide-react';
import StatusBadge from '../Common/StatusBadge.jsx';

export function AnalyticsResult({ payload }) {
  const { periodLabel, metrics = {}, productBreakdown = [] } = payload || {};
  const top = productBreakdown[0];

  return (
    <div className="glass-panel p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            Revenue Intelligence · {periodLabel}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Computed directly from {metrics.completedOrders || 0} completed transactions in MongoDB.
          </p>
        </div>
        {top && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
            <Award className="w-4 h-4 text-emerald-400" />
            Top Revenue Product: <strong className="font-mono">{top.productId}</strong> ({top.name}) · $
            {Number(top.revenue).toLocaleString()}
          </div>
        )}
      </div>

      <div className="h-64 glass-surface p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={productBreakdown.slice(0, 8)}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="productId" tick={{ fontSize: 11, fill: '#94a3b8' }} />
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
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 uppercase">
              <th className="py-2 px-3">Rank</th>
              <th className="py-2 px-3">Product</th>
              <th className="py-2 px-3">Category</th>
              <th className="py-2 px-3">Units Sold</th>
              <th className="py-2 px-3">Total Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {productBreakdown.slice(0, 8).map((p, idx) => (
              <tr key={p.productId}>
                <td className="py-2.5 px-3 font-mono text-slate-400">#{idx + 1}</td>
                <td className="py-2.5 px-3 font-medium text-white">
                  <span className="font-mono text-intent-400 mr-1.5">{p.productId}</span>
                  {p.name}
                </td>
                <td className="py-2.5 px-3 text-slate-400">{p.category}</td>
                <td className="py-2.5 px-3 font-mono text-slate-300">{p.units}</td>
                <td className="py-2.5 px-3 font-mono font-semibold text-emerald-300">
                  ${Number(p.revenue).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ProductSearchResult({ payload }) {
  const products = payload?.products || [];
  return (
    <div className="glass-panel p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5 text-intent-400" />
          <h3 className="text-base font-semibold text-white">
            Catalog Search Results ({products.length})
          </h3>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="glass-surface p-6 text-center text-sm text-slate-400">
          No matching products were found for the specified criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {products.map((p) => (
            <div key={p.productId} className="glass-surface p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-intent-400">{p.productId}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700/70">
                  {p.category}
                </span>
              </div>
              <div className="font-semibold text-white text-sm">{p.name}</div>
              <div className="text-xs text-slate-400">{p.processor} · {p.ram} · {p.storage}</div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                <span className="font-mono font-bold text-emerald-300">
                  ${Number(p.price).toLocaleString()}
                </span>
                <span className="text-xs text-amber-300 font-mono">★ {p.rating}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HistoryResult({ payload }) {
  const { historyType = 'activities', items = [] } = payload || {};
  return (
    <div className="glass-panel p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Clock className="w-5 h-5 text-intent-400" />
        <h3 className="text-base font-semibold text-white capitalize">
          User-Scoped {historyType} History ({items.length})
        </h3>
      </div>

      {items.length === 0 ? (
        <div className="glass-surface p-6 text-center text-sm text-slate-400">
          No {historyType} records found yet for your account.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, idx) => (
            <div key={item._id || item.logId || item.comparisonId || idx} className="glass-surface p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-medium text-white">
                  {item.title || item.action || item.originalCommand || item.investigationId || item.reportId}
                </div>
                <div className="text-slate-400">
                  {item.details || item.summary || item.aiSummary || item.periodLabel || item.intent || ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(item.outcome || item.status || item.resolutionStatus) && (
                  <StatusBadge status={item.outcome || item.status || item.resolutionStatus} />
                )}
                {item.createdAt && (
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportDeletionResult({ payload }) {
  return (
    <div className="glass-panel p-5 border-emerald-500/30 space-y-2">
      <div className="flex items-center gap-2 text-emerald-300 font-semibold">
        <Trash2 className="w-5 h-5" />
        Approved Report Deletion Verified
      </div>
      <p className="text-sm text-slate-300">
        Deleted <strong className="font-mono text-white">{payload?.deletedCount ?? 0}</strong> report record(s) from MongoDB following explicit approval verification.
      </p>
    </div>
  );
}

export function GenericRecordResult({ payload }) {
  const product = payload?.product;
  const transaction = payload?.transaction;

  if (product) {
    return <ProductSearchResult payload={{ products: [product] }} />;
  }
  if (transaction) {
    return (
      <div className="glass-panel p-5 space-y-2">
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-intent-400" />
          <h3 className="text-base font-semibold text-white">
            Transaction {transaction.transactionId}
          </h3>
          <StatusBadge status={transaction.status} />
        </div>
        <p className="text-xs text-slate-300">
          {transaction.quantity}x {transaction.productName} · ${Number(transaction.amount).toLocaleString()} · {transaction.customerAlias}
        </p>
      </div>
    );
  }
  return null;
}
