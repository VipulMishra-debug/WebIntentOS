process.env.NODE_ENV = 'test';

import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDatabase } from '../services/seedService.js';

export async function setupTestSuite(suiteName) {
  const baseUri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
  const dbUri = `${baseUri}/webintentos_test_${suiteName}`;
  await connectDatabase(dbUri);
  await seedDatabase({ reset: true });
  const app = createApp();
  return { app, request: request(app) };
}

export async function teardownTestSuite() {
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    await mongoose.connection.db.dropDatabase();
  }
  await disconnectDatabase();
}

export async function loginAs(agent, email, password) {
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Test login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.token;
}
