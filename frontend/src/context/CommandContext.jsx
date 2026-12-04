import React, { createContext, useContext, useState, useCallback } from 'react';
import apiClient from '../api/client.js';

const CommandContext = createContext(null);

export function CommandProvider({ children }) {
  const [commandInput, setCommandInput] = useState('');
  const [interpretation, setInterpretation] = useState(null);
  const [interpreterMeta, setInterpreterMeta] = useState(null);
  const [activeWorkflow, setActiveWorkflow] = useState(null);
  const [activeSteps, setActiveSteps] = useState([]);
  const [commandHistory, setCommandHistory] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stageLabel, setStageLabel] = useState('');
  const [agentError, setAgentError] = useState(null);

  const pushHistory = useCallback((cmd) => {
    if (!cmd) return;
    setCommandHistory((prev) => [cmd, ...prev.filter((c) => c !== cmd)].slice(0, 15));
  }, []);

  const resetSession = useCallback(() => {
    setInterpretation(null);
    setInterpreterMeta(null);
    setActiveWorkflow(null);
    setActiveSteps([]);
    setAgentError(null);
    setStageLabel('');
  }, []);

  const interpretOnly = useCallback(async (command, clarificationAnswers = null) => {
    setIsProcessing(true);
    setAgentError(null);
    setStageLabel('Parsing natural-language intent & validating schema...');
    try {
      const { data } = await apiClient.post('/agent/interpret', {
        command,
        ...(clarificationAnswers ? { clarificationAnswers } : {}),
      });
      setInterpretation(data.interpretation);
      setInterpreterMeta({
        interpreterSource: data.interpreterSource,
        modelUsed: data.modelUsed,
      });
      return data;
    } catch (err) {
      setAgentError(err);
      throw err;
    } finally {
      setIsProcessing(false);
      setStageLabel('');
    }
  }, []);

  const planCommand = useCallback(
    async (command, clarificationAnswers = null) => {
      setIsProcessing(true);
      setAgentError(null);
      setActiveWorkflow(null);
      setActiveSteps([]);
      setStageLabel('Interpreting intent & planning permission-checked workflow...');
      pushHistory(command);

      try {
        const { data } = await apiClient.post('/agent/plan', {
          command,
          ...(clarificationAnswers ? { clarificationAnswers } : {}),
        });
        setInterpreterMeta({
          interpreterSource: data.interpreterSource,
          modelUsed: data.modelUsed,
        });
        setActiveWorkflow(data.workflow);
        setActiveSteps(data.steps || []);
        setInterpretation({
          intent: data.workflow.intent,
          entities: data.workflow.entities,
          constraints: data.workflow.constraints,
          missingInformation: data.workflow.missingInformation,
          clarificationQuestions: data.workflow.clarificationQuestions,
          explanation: data.workflow.explanation,
          confidence: data.workflow.confidence,
        });
        return data;
      } catch (err) {
        setAgentError(err);
        throw err;
      } finally {
        setIsProcessing(false);
        setStageLabel('');
      }
    },
    [pushHistory]
  );

  const executeCommand = useCallback(
    async ({ command, workflowId, clarificationAnswers, requireExplicitApproval = false }) => {
      setIsProcessing(true);
      setAgentError(null);
      if (command) {
        pushHistory(command);
      }
      setStageLabel(
        workflowId
          ? 'Executing planned steps & verifying MongoDB state...'
          : 'Interpreting intent, enforcing RBAC, and executing tools...'
      );

      try {
        const idempotencyKey = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const { data } = await apiClient.post(
          '/agent/execute',
          {
            ...(command ? { command } : {}),
            ...(workflowId ? { workflowId } : {}),
            ...(clarificationAnswers ? { clarificationAnswers } : {}),
            requireExplicitApproval,
          },
          {
            headers: { 'X-Idempotency-Key': idempotencyKey },
          }
        );

        setActiveWorkflow(data.workflow);
        setActiveSteps(data.steps || []);
        setInterpreterMeta({
          interpreterSource: data.workflow.interpreterSource,
          modelUsed:
            data.workflow.interpreterSource === 'gemini_ai'
              ? 'Google Gemini AI'
              : 'IntentHub Semantic Parser',
        });
        setInterpretation({
          intent: data.workflow.intent,
          entities: data.workflow.entities,
          constraints: data.workflow.constraints,
          missingInformation: data.workflow.missingInformation,
          clarificationQuestions: data.workflow.clarificationQuestions,
          explanation: data.workflow.explanation,
          confidence: data.workflow.confidence,
        });
        return data;
      } catch (err) {
        // Note: 403 from /agent/execute for BLOCKED RBAC workflow still includes workflow payload!
        const respData = err.raw?.response?.data;
        if (respData?.workflow) {
          setActiveWorkflow(respData.workflow);
          setActiveSteps(respData.steps || []);
          setInterpretation({
            intent: respData.workflow.intent,
            entities: respData.workflow.entities,
            constraints: respData.workflow.constraints,
            missingInformation: respData.workflow.missingInformation,
            clarificationQuestions: respData.workflow.clarificationQuestions,
            explanation: respData.workflow.explanation,
            confidence: respData.workflow.confidence,
          });
        } else {
          setAgentError(err);
        }
        return respData || null;
      } finally {
        setIsProcessing(false);
        setStageLabel('');
      }
    },
    [pushHistory]
  );

  const approveWorkflow = useCallback(async (workflowId) => {
    setIsProcessing(true);
    setAgentError(null);
    setStageLabel('Verifying action hash & executing approved workflow...');
    try {
      const { data } = await apiClient.post(`/approvals/${workflowId}/approve`);
      setActiveWorkflow(data.workflow);
      setActiveSteps(data.steps || []);
      return data;
    } catch (err) {
      setAgentError(err);
      throw err;
    } finally {
      setIsProcessing(false);
      setStageLabel('');
    }
  }, []);

  const rejectWorkflow = useCallback(async (workflowId, reason) => {
    setIsProcessing(true);
    setAgentError(null);
    setStageLabel('Recording rejection in IntentGuard audit log...');
    try {
      const { data } = await apiClient.post(`/approvals/${workflowId}/reject`, { reason });
      setActiveWorkflow(data.workflow);
      setActiveSteps(data.steps || []);
      return data;
    } catch (err) {
      setAgentError(err);
      throw err;
    } finally {
      setIsProcessing(false);
      setStageLabel('');
    }
  }, []);

  const retryWorkflow = useCallback(async (workflowId) => {
    setIsProcessing(true);
    setAgentError(null);
    setStageLabel('Retrying failed workflow steps with idempotency protection...');
    try {
      const { data } = await apiClient.post(`/workflows/${workflowId}/retry`);
      setActiveWorkflow(data.workflow);
      setActiveSteps(data.steps || []);
      return data;
    } catch (err) {
      setAgentError(err);
      throw err;
    } finally {
      setIsProcessing(false);
      setStageLabel('');
    }
  }, []);

  return (
    <CommandContext.Provider
      value={{
        commandInput,
        setCommandInput,
        interpretation,
        interpreterMeta,
        activeWorkflow,
        activeSteps,
        setActiveWorkflow,
        setActiveSteps,
        commandHistory,
        isProcessing,
        stageLabel,
        agentError,
        resetSession,
        interpretOnly,
        planCommand,
        executeCommand,
        approveWorkflow,
        rejectWorkflow,
        retryWorkflow,
      }}
    >
      {children}
    </CommandContext.Provider>
  );
}

export function useCommand() {
  const ctx = useContext(CommandContext);
  if (!ctx) {
    throw new Error('useCommand must be used within CommandProvider');
  }
  return ctx;
}
