import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Play,
  Eye,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  RotateCcw,
  CheckCircle2,
  Cpu,
  Clock,
  Lock,
} from 'lucide-react';
import { useCommand } from '../context/CommandContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/Common/StatusBadge.jsx';
import WorkflowTimeline from '../components/Dynamic/WorkflowTimeline.jsx';
import ApprovalModal from '../components/Dynamic/ApprovalModal.jsx';
import ResultRegistry from '../components/Dynamic/ResultRegistry.jsx';

const SUGGESTED_PROMPTS = [
  'Compare products P101, P102 and P103 based on price and specifications. Save the comparison.',
  'Find why transaction TXN102 failed.',
  'Generate a November 2026 sales report and export it.',
  'Find the highest-revenue product.',
  'Show my previous comparisons.',
  'Show my recent activities.',
  'Delete all reports.',
  'Compare these products.',
];

const PIPELINE_STAGES = [
  'Intent Parser',
  'Entity Extraction',
  'Clarification',
  'Workflow Planner',
  'Permission Engine',
  'Approval Gate',
  'Tool Execution',
  'State Verification',
  'Audit Log',
];

export default function CommandCenterPage() {
  const { user } = useAuth();
  const {
    commandInput,
    setCommandInput,
    interpretation,
    interpreterMeta,
    activeWorkflow,
    activeSteps,
    commandHistory,
    isProcessing,
    stageLabel,
    agentError,
    planCommand,
    executeCommand,
    approveWorkflow,
    rejectWorkflow,
    retryWorkflow,
    resetSession,
  } = useCommand();

  const [requireApproval, setRequireApproval] = useState(false);
  const [clarifyInputs, setClarifyInputs] = useState({
    productIds: '',
    transactionId: '',
    periodLabel: '',
    reportId: '',
  });

  const handleRun = async (e) => {
    e?.preventDefault();
    if (!commandInput.trim()) return;
    await executeCommand({
      command: commandInput.trim(),
      requireExplicitApproval: requireApproval,
    });
  };

  const handlePlanOnly = async () => {
    if (!commandInput.trim()) return;
    await planCommand(commandInput.trim());
  };

  const handleClarificationSubmit = async (e) => {
    e.preventDefault();
    if (!activeWorkflow) return;
    const answers = {};
    if (clarifyInputs.productIds.trim()) answers.productIds = clarifyInputs.productIds.trim();
    if (clarifyInputs.transactionId.trim()) answers.transactionId = clarifyInputs.transactionId.trim();
    if (clarifyInputs.periodLabel.trim()) answers.periodLabel = clarifyInputs.periodLabel.trim();
    if (clarifyInputs.reportId.trim()) answers.reportId = clarifyInputs.reportId.trim();

    await executeCommand({
      command: activeWorkflow.originalCommand,
      clarificationAnswers: answers,
      requireExplicitApproval: requireApproval,
    });
    setClarifyInputs({ productIds: '', transactionId: '', periodLabel: '', reportId: '' });
  };

  const getStageActiveIndex = () => {
    if (isProcessing) return 6;
    if (!activeWorkflow) return -1;
    if (activeWorkflow.status === 'NEEDS_CLARIFICATION') return 2;
    if (activeWorkflow.status === 'PLANNED') return 3;
    if (activeWorkflow.status === 'BLOCKED') return 4;
    if (activeWorkflow.status === 'AWAITING_APPROVAL' || activeWorkflow.status === 'REJECTED') return 5;
    if (activeWorkflow.status === 'FAILED') return 6;
    if (activeWorkflow.status === 'COMPLETED') return 8;
    return 3;
  };

  const stageIdx = getStageActiveIndex();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-intent-400" />
            AI Command Center
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Direct intent-based execution powered by Google Gemini structured parsing & IntentGuard RBAC ({user?.role})
          </p>
        </div>

        {interpreterMeta && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-obsidian-900 border border-slate-800 text-xs">
            <Cpu className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-slate-400">Engine:</span>
            <span className="font-medium text-slate-200">
              {interpreterMeta.interpreterSource === 'gemini_ai'
                ? `Gemini AI (${interpreterMeta.modelUsed})`
                : 'Local Semantic Intent Parser (Set GEMINI_API_KEY for live Gemini)'}
            </span>
          </div>
        )}
      </div>

      {/* Main Command Input Panel */}
      <div className="glass-panel p-5 space-y-4">
        <form onSubmit={handleRun} className="space-y-3">
          <div className="relative">
            <textarea
              rows={2}
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Describe your goal in plain English (e.g., 'Compare products P101, P102 and P103 based on price and RAM. Save the comparison.')"
              className="input-field resize-none py-3 px-4 text-sm leading-relaxed"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleRun();
                }
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="rounded border-slate-700 bg-obsidian-950 text-intent-500 focus:ring-intent-500"
                />
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                Require Human Approval Gate
              </label>

              {activeWorkflow && (
                <button
                  type="button"
                  onClick={resetSession}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Clear Output
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isProcessing || !commandInput.trim()}
                onClick={handlePlanOnly}
                className="btn-secondary"
              >
                <Eye className="w-4 h-4" />
                Explain & Plan First
              </button>
              <button
                type="submit"
                disabled={isProcessing || !commandInput.trim()}
                className="btn-primary"
              >
                <Play className="w-4 h-4" />
                {isProcessing ? 'Processing...' : 'Execute Workflow'}
              </button>
            </div>
          </div>
        </form>

        {/* Suggested Prompts */}
        <div className="pt-2 border-t border-slate-800/70 space-y-2">
          <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Suggested Intent Prompts
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setCommandInput(prompt)}
                className="text-left px-3 py-1.5 rounded-lg bg-obsidian-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-intent-500/40 text-xs text-slate-300 transition"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Multi-Stage Pipeline Indicator */}
      {(isProcessing || activeWorkflow) && (
        <div className="glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              AI Execution Pipeline
            </span>
            {isProcessing && (
              <motion.span
                initial={{ opacity: 0.4 }}
                animate={{ opacity: 1 }}
                transition={{ repeat: Infinity, duration: 0.8, repeatType: 'reverse' }}
                className="text-xs text-intent-300 font-medium"
              >
                {stageLabel}
              </motion.span>
            )}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {PIPELINE_STAGES.map((stage, i) => {
              const reached = i <= stageIdx;
              const isBlockedStage =
                activeWorkflow?.status === 'BLOCKED' && i === 4;
              const isFailedStage =
                activeWorkflow?.status === 'FAILED' && i === 6;

              return (
                <div
                  key={stage}
                  className={`px-2 py-2 rounded-lg border text-center text-[11px] font-medium transition ${
                    isBlockedStage || isFailedStage
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : reached
                      ? 'bg-intent-600/20 border-intent-500/40 text-intent-200'
                      : 'bg-obsidian-950/60 border-slate-800/70 text-slate-500'
                  }`}
                >
                  {stage}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Agent Error Banner */}
      {agentError && (
        <div className="glass-panel p-5 border-rose-500/40 bg-rose-950/15 space-y-2">
          <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
            <AlertTriangle className="w-5 h-5" />
            {agentError.code || 'EXECUTION_BLOCKED'}
          </div>
          <p className="text-sm text-rose-100">{agentError.message}</p>
        </div>
      )}

      {/* Workflow Overview & Clarification / Approval / Recovery */}
      {activeWorkflow && (
        <div className="space-y-5">
          {/* Intent & Entities Card */}
          <div className="glass-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs text-slate-400">{activeWorkflow.workflowId}</span>
                <span className="px-2.5 py-0.5 rounded-md bg-intent-500/15 border border-intent-500/30 font-mono text-xs text-intent-300">
                  intent: {activeWorkflow.intent}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  conf: {Math.round((activeWorkflow.confidence || 0) * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge status={activeWorkflow.permissionStatus} />
                <StatusBadge status={activeWorkflow.status} />
                {activeWorkflow.verificationStatus === 'VERIFIED' && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                    <ShieldCheck className="w-4 h-4" />
                    State Verified
                  </span>
                )}
              </div>
            </div>

            {interpretation?.explanation && (
              <p className="text-sm text-slate-200 bg-obsidian-950/60 rounded-lg px-3.5 py-2.5 border border-slate-800/80">
                <strong className="text-intent-300">AI Plan Summary:</strong> {interpretation.explanation}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="glass-surface p-3">
                <div className="text-slate-400 mb-1">Extracted Entities</div>
                <pre className="font-mono text-slate-200 overflow-x-auto">
                  {JSON.stringify(activeWorkflow.entities || {}, null, 2)}
                </pre>
              </div>
              <div className="glass-surface p-3">
                <div className="text-slate-400 mb-1">Permission & Tool Checks</div>
                <p className="text-slate-200">{activeWorkflow.permissionReason}</p>
                {activeWorkflow.toolsSelected?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeWorkflow.toolsSelected.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-sky-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* If status is PLANNED (user clicked Explain & Plan First), offer Proceed button */}
            {activeWorkflow.status === 'PLANNED' && (
              <div className="flex items-center justify-end pt-2 border-t border-slate-800/70">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => executeCommand({ workflowId: activeWorkflow.workflowId })}
                  className="btn-primary"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm & Execute Planned Steps
                </button>
              </div>
            )}
          </div>

          {/* Clarification Engine Prompt */}
          {activeWorkflow.status === 'NEEDS_CLARIFICATION' && (
            <div className="glass-panel border-amber-500/40 bg-amber-950/15 p-5 space-y-4">
              <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                <HelpCircle className="w-5 h-5" />
                Clarification Needed Before Execution
              </div>
              <ul className="list-disc list-inside text-sm text-amber-100 space-y-1">
                {(activeWorkflow.clarificationQuestions || []).map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>

              <form onSubmit={handleClarificationSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(activeWorkflow.missingInformation || []).some((m) =>
                  ['productIds', 'secondProductId'].includes(m)
                ) && (
                  <input
                    type="text"
                    value={clarifyInputs.productIds}
                    onChange={(e) => setClarifyInputs({ ...clarifyInputs, productIds: e.target.value })}
                    placeholder="Enter Product IDs (e.g., P101, P102, P103)"
                    className="input-field"
                    required
                  />
                )}
                {(activeWorkflow.missingInformation || []).includes('transactionId') && (
                  <input
                    type="text"
                    value={clarifyInputs.transactionId}
                    onChange={(e) => setClarifyInputs({ ...clarifyInputs, transactionId: e.target.value })}
                    placeholder="Enter Transaction ID (e.g., TXN102)"
                    className="input-field"
                    required
                  />
                )}
                {(activeWorkflow.missingInformation || []).includes('periodLabel') && (
                  <input
                    type="text"
                    value={clarifyInputs.periodLabel}
                    onChange={(e) => setClarifyInputs({ ...clarifyInputs, periodLabel: e.target.value })}
                    placeholder="Enter Month & Year (e.g., November 2026)"
                    className="input-field"
                    required
                  />
                )}
                {(activeWorkflow.missingInformation || []).includes('reportId') && (
                  <input
                    type="text"
                    value={clarifyInputs.reportId}
                    onChange={(e) => setClarifyInputs({ ...clarifyInputs, reportId: e.target.value })}
                    placeholder="Enter Report ID (e.g., RPT-OCT2026-BASELINE)"
                    className="input-field"
                    required
                  />
                )}
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={isProcessing} className="btn-primary">
                    <Play className="w-4 h-4" />
                    Supply Details & Execute
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Approval Gate Modal */}
          <ApprovalModal
            workflow={activeWorkflow}
            onApprove={approveWorkflow}
            onReject={rejectWorkflow}
            isProcessing={isProcessing}
          />

          {/* RBAC Block / Failure Recovery Box */}
          {(activeWorkflow.status === 'BLOCKED' || activeWorkflow.status === 'FAILED') && (
            <div className="glass-panel border-rose-500/40 bg-rose-950/15 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
                  <AlertTriangle className="w-5 h-5" />
                  {activeWorkflow.status === 'BLOCKED'
                    ? 'Action Blocked by IntentGuard Security Policy'
                    : 'Workflow Execution Failed'}
                </div>
                <p className="text-sm text-rose-100">
                  {activeWorkflow.error?.message || activeWorkflow.permissionReason}
                </p>
              </div>
              {activeWorkflow.status === 'FAILED' && activeWorkflow.error?.recoverable && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => retryWorkflow(activeWorkflow.workflowId)}
                  className="btn-secondary border-rose-500/40 text-rose-200 hover:bg-rose-900/40"
                >
                  <RotateCcw className="w-4 h-4" />
                  Safe Retry Failed Step
                </button>
              )}
            </div>
          )}

          {/* Dynamic Validated Result Component */}
          {activeWorkflow.resultPayload && (
            <ResultRegistry
              resultType={activeWorkflow.resultType}
              resultPayload={activeWorkflow.resultPayload}
            />
          )}

          {/* Step-by-Step Timeline */}
          <div className="glass-panel p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Execution Steps & Database Verification
            </h3>
            <WorkflowTimeline steps={activeSteps} />
          </div>
        </div>
      )}

      {/* Recent Command History Bar */}
      {commandHistory.length > 0 && (
        <div className="glass-panel p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            Session Command History
          </div>
          <div className="flex flex-wrap gap-2">
            {commandHistory.map((cmd, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCommandInput(cmd)}
                className="text-xs px-2.5 py-1 rounded bg-obsidian-950 border border-slate-800 text-slate-300 hover:border-intent-500/50 truncate max-w-md"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
