import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestSuite, teardownTestSuite, loginAs } from './testHelper.js';
import SecurityEvent from '../models/SecurityEvent.js';

describe('Authentication & RBAC Security', () => {
  let agent;

  before(async () => {
    const suite = await setupTestSuite('auth');
    agent = suite.request;
  });

  after(async () => {
    await teardownTestSuite();
  });

  it('registers a user and forces least-privilege VIEWER role even if ADMIN is requested', async () => {
    const res = await agent.post('/api/auth/register').send({
      name: 'Attempted Escalation',
      email: 'newuser@intenthub.ai',
      password: 'Password@123',
      role: 'ADMIN', // Attempted client-side role injection
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.role, 'VIEWER');
    assert.ok(res.body.token);
  });

  it('authenticates user, checks /me, and revokes JWT token on logout', async () => {
    const token = await loginAs(agent, 'analyst@intenthub.ai', 'Analyst@123');

    const meRes = await agent
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.role, 'ANALYST');

    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(logoutRes.status, 200);

    // Token must be rejected after logout
    const afterLogout = await agent
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(afterLogout.status, 401);
    assert.equal(afterLogout.body.error.code, 'AUTH_TOKEN_LOGGED_OUT');
  });

  it('blocks VIEWER from comparing products, generating reports, and deleting reports, while logging SecurityEvent', async () => {
    const viewerToken = await loginAs(agent, 'viewer@intenthub.ai', 'Viewer@123');

    const cmpRes = await agent
      .post('/api/products/compare')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ productIds: ['P101', 'P102'] });
    assert.equal(cmpRes.status, 403);
    assert.equal(cmpRes.body.error.code, 'PERMISSION_DENIED');

    const rptRes = await agent
      .post('/api/reports/generate')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ periodLabel: 'November 2026', month: 11, year: 2026 });
    assert.equal(rptRes.status, 403);

    const delRes = await agent
      .delete('/api/reports/all')
      .set('Authorization', `Bearer ${viewerToken}`);
    assert.equal(delRes.status, 403);

    const denials = await SecurityEvent.countDocuments({
      eventType: 'PERMISSION_DENIED',
      userRole: 'VIEWER',
      blocked: true,
    });
    assert.ok(denials >= 3);
  });

  it('blocks ANALYST from deleting reports or managing user roles', async () => {
    const analystToken = await loginAs(agent, 'analyst@intenthub.ai', 'Analyst@123');

    const delRes = await agent
      .delete('/api/reports/all')
      .set('Authorization', `Bearer ${analystToken}`);
    assert.equal(delRes.status, 403);

    const usersRes = await agent
      .get('/api/security/users')
      .set('Authorization', `Bearer ${analystToken}`);
    assert.equal(usersRes.status, 403);
  });

  it('allows ADMIN to view users and rejects invalid unauthenticated access', async () => {
    const unauth = await agent.get('/api/products');
    assert.equal(unauth.status, 401);

    const adminToken = await loginAs(agent, 'admin@intenthub.ai', 'Admin@123');
    const usersRes = await agent
      .get('/api/security/users')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.body.users.length >= 3);
  });
});
