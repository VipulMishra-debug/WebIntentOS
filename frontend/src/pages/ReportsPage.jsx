import React, { useEffect, useState } from 'react';
import { BarChart3, PlusCircle, Trash2, Download, FileSpreadsheet } from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import SalesReportResult, { triggerCsvDownload } from '../components/Dynamic/SalesReportResult.jsx';

export default function ReportsPage() {
  const { hasPermission } = useAuth();
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [month, setMonth] = useState(11);
  const [year, setYear] = useState(2026);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadReports = async () => {
    try {
      const { data } = await apiClient.get('/reports');
      const list = data.reports || [];
      setReports(list);
      if (list.length > 0 && !selectedReport) {
        setSelectedReport(list[0]);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const monthNames = [
        '', 'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ];
      const periodLabel = `${monthNames[Number(month)]} ${year}`;
      const { data } = await apiClient.post('/reports/generate', {
        month: Number(month),
        year: Number(year),
        periodLabel,
      });
      setSelectedReport(data.report);
      await loadReports();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleExport = async (reportId) => {
    try {
      const res = await apiClient.get(`/reports/${reportId}/export`, { responseType: 'text' });
      triggerCsvDownload(`${reportId.toLowerCase()}.csv`, res.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (reportId) => {
    setError('');
    try {
      await apiClient.delete(`/reports/${reportId}`);
      if (selectedReport?.reportId === reportId) {
        setSelectedReport(null);
      }
      await loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-intent-400" />
            Smart Report Generation
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time MongoDB revenue aggregation, category breakdown, Recharts visuals, and CSV exports
          </p>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="input-field w-auto py-2"
          >
            <option value={10}>October</option>
            <option value={11}>November</option>
            <option value={12}>December</option>
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field w-auto py-2"
          >
            <option value={2026}>2026</option>
          </select>
          <button
            type="submit"
            disabled={generating || !hasPermission('reports:generate')}
            className="btn-primary"
            title={!hasPermission('reports:generate') ? 'Requires ANALYST or ADMIN role' : ''}
          >
            <PlusCircle className="w-4 h-4" />
            {generating ? 'Generating...' : 'Generate Report'}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Saved Reports List */}
      <div className="glass-panel p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Saved Sales Reports ({reports.length})
        </div>
        {reports.length === 0 ? (
          <div className="text-sm text-slate-400 py-4 text-center">
            No reports available. Generate a monthly report above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {reports.map((rpt) => {
              const isSelected = selectedReport?.reportId === rpt.reportId;
              return (
                <div
                  key={rpt.reportId}
                  onClick={() => setSelectedReport(rpt)}
                  className={`cursor-pointer glass-surface p-3.5 transition ${
                    isSelected ? 'border-intent-500/60 bg-intent-950/15' : 'hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-intent-400">
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        {rpt.reportId}
                      </div>
                      <div className="font-semibold text-white text-sm truncate mt-0.5">
                        {rpt.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {hasPermission('reports:export') && (
                        <button
                          type="button"
                          onClick={() => handleExport(rpt.reportId)}
                          className="p-1.5 rounded hover:bg-slate-800 text-sky-400"
                          title="Export CSV"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {hasPermission('reports:delete') && (
                        <button
                          type="button"
                          onClick={() => handleDelete(rpt.reportId)}
                          className="p-1.5 rounded hover:bg-rose-950 text-rose-400"
                          title="Delete Report (Admin)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono text-emerald-300 font-semibold">
                      ${Number(rpt.metrics?.totalRevenue || 0).toLocaleString()}
                    </span>
                    <span>{rpt.metrics?.completedOrders || 0} completed orders</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selectedReport && <SalesReportResult payload={{ report: selectedReport }} />}
    </div>
  );
}
