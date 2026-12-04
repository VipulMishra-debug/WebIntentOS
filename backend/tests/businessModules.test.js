import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestSuite, teardownTestSuite, loginAs } from './testHelper.js';
import Comparison from '../models/Comparison.js';
import Investigation from '../models/Investigation.js';

describe('Business Modules (Products, Payments, Reports)', () => {
  let agent;
  let analystToken;

  before(async () => {
    const suite = await setupTestSuite('biz');
    agent = suite.request;
    analystToken = await loginAs(agent, 'analyst@intenthub.ai', 'Analyst@123');
  });

  after(async () => {
    await teardownTestSuite();
  });

  it('searches products and compares P101, P102, P103 with DB-backed highlights and idempotency', async () => {
    const searchRes = await agent
      .get('/api/products?q=Lenovo')
      .set('Authorization', `Bearer ${analystToken}`);
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.products.some((p) => p.productId === 'P102'));

    const idempKey = 'cmp-test-key-001';
    const cmpRes1 = await agent
      .post('/api/products/compare')
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send({ productIds: ['P101', 'P102', 'P103'], save: true });

    assert.equal(cmpRes1.status, 201);
    assert.equal(cmpRes1.body.verified, true);
    assert.equal(cmpRes1.body.comparison.highlights.cheapestProductId, 'P103');
    assert.equal(cmpRes1.body.comparison.highlights.bestSpecsProductId, 'P102');

    // Duplicate submission with same idempotency key must not create a second comparison
    const cmpRes2 = await agent
      .post('/api/products/compare')
      .set('Authorization', `Bearer ${analystToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send({ productIds: ['P101', 'P102', 'P103'], save: true });

    assert.equal(cmpRes2.status, 200);
    assert.equal(cmpRes2.body.alreadyExisted, true);
    assert.equal(cmpRes2.body.comparison.comparisonId, cmpRes1.body.comparison.comparisonId);

    const count = await Comparison.countDocuments();
    assert.equal(count, 1);
  });

  it('returns clear 404 error for nonexistent product ID', async () => {
    const res = await agent
      .get('/api/products/P999')
      .set('Authorization', `Bearer ${analystToken}`);
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'PRODUCT_NOT_FOUND');
  });

  it('investigates failed payment TXN102 and saves verified Investigation record', async () => {
    const res = await agent
      .post('/api/payments/investigate')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ transactionId: 'TXN102', save: true });

    assert.equal(res.status, 201);
    assert.equal(res.body.verified, true);
    assert.equal(res.body.transaction.transactionId, 'TXN102');
    assert.equal(res.body.transaction.status, 'FAILED');
    assert.equal(res.body.transaction.failureCode, '3DS_AUTH_TIMEOUT');
    assert.ok(res.body.investigation.aiSummary.includes('TXN102'));

    const saved = await Investigation.findOne({ transactionId: 'TXN102' });
    assert.ok(saved);
  });

  it('generates November 2026 sales report from real DB transactions and exports CSV', async () => {
    const genRes = await agent
      .post('/api/reports/generate')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ periodLabel: 'November 2026', month: 11, year: 2026 });

    assert.equal(genRes.status, 201);
    assert.equal(genRes.body.verified, true);
    assert.ok(genRes.body.report.metrics.totalRevenue > 0);
    assert.ok(genRes.body.report.metrics.completedOrders >= 20);
    assert.ok(genRes.body.report.categoryBreakdown.length >= 3);

    const reportId = genRes.body.report.reportId;
    const csvRes = await agent
      .get(`/api/reports/${reportId}/export`)
      .set('Authorization', `Bearer ${analystToken}`);

    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.ok(csvRes.text.includes('November 2026'));
    assert.ok(csvRes.text.includes(reportId));
  });
});
