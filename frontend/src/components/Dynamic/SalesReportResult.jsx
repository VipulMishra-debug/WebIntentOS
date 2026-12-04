import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Download, FileSpreadsheet, TrendingUp, CheckCircle2 } from 'lucide-react';
import apiClient from '../../api/client.js';

export function triggerCsvDownload(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename || 'intenthub-sales-report.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function SalesReportResult({ payload }) {
  const report = payload?.report || payload;
  const [downloading, setDownloading] = useState(false);

  if (!report || !report.metrics) return null;

  const { metrics, categoryBreakdown = [], productBreakdown = [], dailyRevenue = [] } = report;

  const handleDownloadCsv = async () => {
    if (payload?.csvContent && payload?.filename) {
      triggerCsvDownload(payload.filename, payload.csvContent);
      return;
    }
    setDownloading(true);
    try {
      const res = await apiClient.get(`/reports/${report.reportId}/export`, {
        responseType: 'text',
      });
      const filename = `${report.reportId.toLowerCase()}.csv`;
      triggerCsvDownload(filename, res.data);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="glass-panel p-5 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-intent-400" />
            <h3 className="text-base font-semibold text-white">{report.title}</h3>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-3 h-3" />
              {report.reportId}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Period: {report.periodLabel} · Calculated from live MongoDB transaction records
          </p>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadCsv}
          className="btn-primary"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Preparing CSV...' : 'Export CSV'}
        </button>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-surface p-3.5">
          <div className="text-xs text-slate-400">Total Revenue</div>
          <div className="text-xl font-bold text-white font-mono mt-1">
            ${Number(metrics.totalRevenue || 0).toLocaleString()}
          </div>
        </div>
        <div className="glass-surface p-3.5">
          <div className="text-xs text-slate-400">Completed / Total Orders</div>
          <div className="text-xl font-bold text-emerald-300 font-mono mt-1">
            {metrics.completedOrders} / {metrics.totalOrders}
          </div>
        </div>
        <div className="glass-surface p-3.5">
          <div className="text-xs text-slate-400">Average Order Value</div>
          <div className="text-xl font-bold text-sky-300 font-mono mt-1">
            ${Number(metrics.averageOrderValue || 0).toLocaleString()}
          </div>
        </div>
        <div className="glass-surface p-3.5">
          <div className="text-xs text-slate-400">Top Product</div>
          <div className="text-sm font-semibold text-white mt-1 truncate">
            {metrics.topProductId} · {metrics.topProductName}
          </div>
          <div className="text-xs text-indigo-300 font-mono">
            ${Number(metrics.topProductRevenue || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-3">
            <TrendingUp className="w-4 h-4 text-sky-400" />
            Daily Revenue Trend
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyRevenue}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090e1a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#6366F1" fill="url(#revGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-surface p-4">
          <div className="text-xs font-semibold text-slate-300 mb-3">
            Category Revenue Breakdown
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090e1a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="revenue" fill="#38BDF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Products Table */}
      {productBreakdown.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase">
                <th className="py-2 px-3">Product ID</th>
                <th className="py-2 px-3">Name</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Units</th>
                <th className="py-2 px-3">Orders</th>
                <th className="py-2 px-3">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {productBreakdown.slice(0, 8).map((row) => (
                <tr key={row.productId} className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-mono text-intent-400">{row.productId}</td>
                  <td className="py-2.5 px-3 font-medium text-white">{row.name}</td>
                  <td className="py-2.5 px-3 text-slate-400">{row.category}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-300">{row.units}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-300">{row.orders}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-emerald-300">
                    ${Number(row.revenue).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
