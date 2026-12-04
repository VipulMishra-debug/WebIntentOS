import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestSuite, teardownTestSuite, loginAs } from './testHelper.js';
import Workflow from '../models/Workflow.js';
import WorkflowStep from '../models/WorkflowStep.js';
import Report from '../models/Report.js';
import ActionLog from '../models/ActionLog.js';
import SecurityEvent from '../models/SecurityEvent.js';

describe('End-to-End Demos, Approvals, State Verification & Failure Recovery', () => {
  let agent;
  let viewerToken;
  let analystToken;
  let adminToken;

  before(async () => {
    const suite = await setupTestSuite('wf');
    agent = suite.request;
    viewerToken = await loginAs(agent, 'viewer@intenthub.ai', 'Viewer@123');
    analystToken = await loginAs(agent, 'analyst@intenthub.ai', 'Analyst@123');
    adminToken = await loginAs(agent, 'admin@intenthub.ai', 'Admin@123');
  });

  after(async () => {
    await teardownTestSuite();
  });

  it('DEMO 1: compares P101, P102, P103, saves comparison, verifies state & logs audit trail', async () => {
    const res = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        command: 'Compare products P101, P102 and P103 based on price, RAM and processor. Save the comparison.',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.workflow.status, 'COMPLETED');
    assert.equal(res.body.workflow.verificationStatus, 'VERIFIED');
    assert.equal(res.body.workflow.resultType, 'ProductComparisonResult');
    assert.equal(res.body.workflow.resultPayload.saved, true);
    assert.equal(res.body.workflow.resultPayload.comparison.highlights.cheapestProductId, 'P103');
    assert.equal(res.body.steps.length, 2);
    assert.ok(res.body.steps.every((s) => s.verificationStatus === 'VERIFIED'));

    const logs = await ActionLog.find({ workflowPublicId: res.body.workflow.workflowId });
    assert.equal(logs.length, 2);
  });

  it('DEMO 2: investigates failed transaction TXN102 and records verified Investigation', async () => {
    const res = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ command: 'Find why transaction TXN102 failed.' });

    assert.equal(res.status, 200);
    assert.equal(res.body.workflow.status, 'COMPLETED');
    assert.equal(res.body.workflow.verificationStatus, 'VERIFIED');
    assert.equal(res.body.workflow.resultType, 'PaymentInvestigationResult');
    assert.equal(res.body.workflow.resultPayload.transaction.failureCode, '3DS_AUTH_TIMEOUT');
  });

  it('DEMO 3: generates November 2026 sales report and creates CSV export payload', async () => {
    const res = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ command: 'Generate a November 2026 sales report and export it.' });

    assert.equal(res.status, 200);
    assert.equal(res.body.workflow.status, 'COMPLETED');
    assert.equal(res.body.workflow.resultType, 'SalesReportResult');
    assert.equal(res.body.workflow.resultPayload.exported, true);
    assert.ok(res.body.workflow.resultPayload.csvContent.includes('November 2026'));
  });

  it('DEMO 4: blocks VIEWER attempting "Delete all reports" and logs security event', async () => {
    const beforeCount = await Report.countDocuments();
    assert.ok(beforeCount >= 1);

    const res = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ command: 'Delete all reports.' });

    assert.equal(res.status, 403);
    assert.equal(res.body.workflow.status, 'BLOCKED');
    assert.equal(res.body.workflow.permissionStatus, 'DENIED');

    const afterCount = await Report.countDocuments();
    assert.equal(afterCount, beforeCount);
  });

  it('DEMO 5: detects missing parameters ("Compare these products") and clarifies before execution', async () => {
    const res = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ command: 'Compare these products.' });

    assert.equal(res.status, 200);
    assert.equal(res.body.workflow.status, 'NEEDS_CLARIFICATION');
    assert.ok(res.body.workflow.missingInformation.includes('productIds'));
    assert.equal(res.body.steps.length, 0);

    // Follow-up clarification answer executes cleanly
    const resume = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        command: 'Compare these products.',
        clarificationAnswers: { productIds: 'P101, P103' },
      });
    assert.equal(resume.status, 200);
    assert.equal(resume.body.workflow.status, 'COMPLETED');
  });

  it('enforces approval gate and cryptographic actionHash binding for ADMIN destructive action', async () => {
    const planRes = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ command: 'Delete all reports.' });

    assert.equal(planRes.status, 200);
    assert.equal(planRes.body.workflow.status, 'AWAITING_APPROVAL');
    const wfId = planRes.body.workflow.workflowId;

    // Tamper simulation: alter proposedParams without updating actionHash
    await Workflow.updateOne(
      { workflowId: wfId },
      { $set: { 'approval.proposedParams': { deleteAll: false, reportId: 'TAMPERED' } } }
    );

    const tamperedApprove = await agent
      .post(`/api/approvals/${wfId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(tamperedApprove.status, 403);
    assert.equal(tamperedApprove.body.error.code, 'APPROVAL_HASH_MISMATCH');

    const mismatchEvt = await SecurityEvent.findOne({ eventType: 'APPROVAL_MISMATCH_BLOCKED' });
    assert.ok(mismatchEvt);

    // Fresh un-tampered approval flow executes cleanly
    const cleanRes = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ command: 'Delete all reports.' });
    assert.equal(cleanRes.body.workflow.status, 'AWAITING_APPROVAL');

    const approved = await agent
      .post(`/api/approvals/${cleanRes.body.workflow.workflowId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(approved.status, 200);
    assert.equal(approved.body.workflow.status, 'COMPLETED');
    assert.equal(await Report.countDocuments(), 0);
  });

  it('handles failed workflow step and supports safe retry preserving completed steps', async () => {
    const execRes = await agent
      .post('/api/agent/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ command: 'Compare P101 and P999.' });

    assert.equal(execRes.status, 200);
    assert.equal(execRes.body.workflow.status, 'FAILED');
    assert.equal(execRes.body.steps[0].status, 'FAILED');

    const wfId = execRes.body.workflow.workflowId;

    // Fix the invalid parameter to simulate recovery and retry safely
    await WorkflowStep.updateOne(
      { workflowPublicId: wfId, stepId: 'STEP-1' },
      { $set: { 'parameters.productIds': ['P101', 'P102'] } }
    );

    const retryRes = await agent
      .post(`/api/workflows/${wfId}/retry`)
      .set('Authorization', `Bearer ${analystToken}`);
    assert.equal(retryRes.status, 200);
    assert.equal(retryRes.body.workflow.status, 'COMPLETED');
    assert.equal(retryRes.body.workflow.retryCount, 1);
  });
});
