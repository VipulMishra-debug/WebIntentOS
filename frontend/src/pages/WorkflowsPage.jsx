import React, { useEffect, useState } from 'react';
import { History, RotateCcw, Eye, ShieldCheck } from 'lucide-react';
import apiClient from '../api/client.js';
import StatusBadge from '../components/Common/StatusBadge.jsx';
import WorkflowTimeline from '../components/Dynamic/WorkflowTimeline.jsx';
import ResultRegistry from '../components/Dynamic/ResultRegistry.jsx';
import ApprovalModal from '../components/Dynamic/ApprovalModal.jsx';

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState([]);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);

  const loadWorkflows = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/workflows', {
        params: { status: statusFilter },
      });
      setWorkflows(data.workflows || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflows();
  }, [statusFilter]);

  const inspectWorkflow = async (workflowId) => {
    const { data } = await apiClient.get(`/workflows/${workflowId}`);
    setSelectedDetails({ workflow: data.workflow, steps: data.steps });
  };

  const handleRetry = async (workflowId) => {
    setActionBusy(true);
    try {
      const { data } = await apiClient.post(`/workflows/${workflowId}/retry`);
      setSelectedDetails({ workflow: data.workflow, steps: data.steps });
      await loadWorkflows();
    } finally {
      setActionBusy(false);
    }
  };

  const handleApprove = async (workflowId) => {
    setActionBusy(true);
    try {
      const { data } = await apiClient.post(`/approvals/${workflowId}/approve`);
      setSelectedDetails({ workflow: data.workflow, steps: data.steps });
      await loadWorkflows();
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (workflowId, reason) => {
    setActionBusy(true);
    try {
      const { data } = await apiClient.post(`/approvals/${workflowId}/reject`, { reason });
      setSelectedDetails({ workflow: data.workflow, steps: data.steps });
      await loadWorkflows();
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <History className="w-5 h-5 text-intent-400" />
            Workflow History &amp; Execution Inspector
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect original commands, detected intents, selected tools, RBAC decisions, and step verification
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'COMPLETED', 'BLOCKED', 'AWAITING_APPROVAL', 'NEEDS_CLARIFICATION', 'FAILED'].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                  statusFilter === st
                    ? 'bg-intent-600/25 border-intent-500/40 text-intent-200'
                    : 'bg-obsidian-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {st.replace(/_/g, ' ')}
              </button>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-5 glass-panel p-4 space-y-2.5 max-h-[680px] overflow-y-auto">
          {loading ? (
            <div className="text-center py-8 text-xs text-slate-400">Loading workflows...</div>
          ) : workflows.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              No workflows found for this filter. Run commands in AI Command Center.
            </div>
          ) : (
            workflows.map((wf) => {
              const isSelected = selectedDetails?.workflow?.workflowId === wf.workflowId;
              return (
                <button
                  key={wf.workflowId}
                  type="button"
                  onClick={() => inspectWorkflow(wf.workflowId)}
                  className={`w-full text-left glass-surface p-3.5 transition space-y-2 ${
                    isSelected ? 'border-intent-500/60 bg-intent-950/15' : 'hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-intent-400">{wf.workflowId}</span>
                    <StatusBadge status={wf.status} />
                  </div>
                  <div className="text-xs font-medium text-white line-clamp-2">
                    {wf.originalCommand}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono">{wf.intent}</span>
                    <span>{new Date(wf.createdAt).toLocaleString()}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Inspector */}
        <div className="lg:col-span-7 space-y-4">
          {!selectedDetails ? (
            <div className="glass-panel p-12 text-center space-y-2 text-slate-400">
              <Eye className="w-8 h-8 mx-auto text-slate-600" />
              <div className="text-sm font-medium text-slate-300">Select a workflow to inspect</div>
              <p className="text-xs text-slate-500">
                View every execution step, permission evaluation, verification status, and stored result.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="glass-panel p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs text-intent-400">
                      {selectedDetails.workflow.workflowId}
                    </div>
                    <h2 className="text-base font-semibold text-white mt-0.5">
                      {selectedDetails.workflow.originalCommand}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selectedDetails.workflow.permissionStatus} />
                    <StatusBadge status={selectedDetails.workflow.status} />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="glass-surface p-2.5">
                    <div className="text-slate-400">Intent</div>
                    <div className="font-mono text-white mt-0.5">{selectedDetails.workflow.intent}</div>
                  </div>
                  <div className="glass-surface p-2.5">
                    <div className="text-slate-400">Actor Role</div>
                    <div className="font-mono text-white mt-0.5">{selectedDetails.workflow.userRole}</div>
                  </div>
                  <div className="glass-surface p-2.5">
                    <div className="text-slate-400">Approval Status</div>
                    <div className="font-mono text-white mt-0.5">
                      {selectedDetails.workflow.approval?.status || 'NOT_REQUIRED'}
                    </div>
                  </div>
                  <div className="glass-surface p-2.5">
                    <div className="text-slate-400">Verification</div>
                    <div className="font-mono text-emerald-300 mt-0.5 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {selectedDetails.workflow.verificationStatus}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-300 bg-obsidian-950/60 rounded-lg p-3 border border-slate-800">
                  <strong>Permission Evaluation:</strong> {selectedDetails.workflow.permissionReason}
                </div>

                {selectedDetails.workflow.status === 'FAILED' &&
                  selectedDetails.workflow.error?.recoverable && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleRetry(selectedDetails.workflow.workflowId)}
                      className="btn-secondary"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Safe Retry Workflow
                    </button>
                  )}
              </div>

              <ApprovalModal
                workflow={selectedDetails.workflow}
                onApprove={handleApprove}
                onReject={handleReject}
                isProcessing={actionBusy}
              />

              <div className="glass-panel p-5 space-y-3">
                <h3 className="text-sm font-semibold text-white">Step-by-Step Execution Log</h3>
                <WorkflowTimeline steps={selectedDetails.steps} />
              </div>

              {selectedDetails.workflow.resultPayload && (
                <ResultRegistry
                  resultType={selectedDetails.workflow.resultType}
                  resultPayload={selectedDetails.workflow.resultPayload}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
