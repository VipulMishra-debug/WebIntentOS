import mongoose from 'mongoose';
import env from './env.js';

let isConnected = false;

/**
 * Connects Mongoose to MongoDB with sensible timeouts and sanitized logging.
 * Never logs database credentials or full connection strings containing secrets.
 */
export async function connectDatabase(uriOverride) {
  const targetUri = uriOverride || env.mongodbUri;

  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    });
    isConnected = true;
    const host = mongoose.connection.host || 'mongodb';
    const dbName = mongoose.connection.name || 'webintentos';
    if (!env.isTest) {
      console.log(`[Database] Connected to MongoDB (${host}/${dbName})`);
    }
    return mongoose.connection;
  } catch (error) {
    isConnected = false;
    console.error('[Database] MongoDB connection failed:', error.message);
    throw error;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    connected: mongoose.connection.readyState === 1 && isConnected,
    state: states[mongoose.connection.readyState] || 'unknown',
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
  };
}
