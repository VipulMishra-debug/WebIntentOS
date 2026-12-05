import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import User from './models/User.js';
import { seedDatabase } from './services/seedService.js';

async function startServer() {
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[WebIntentOS] IntentHub Backend listening on http://localhost:${env.port}`);
    console.log(`[WebIntentOS] Health endpoint: http://localhost:${env.port}/api/health`);
    console.log(
      `[WebIntentOS] Gemini AI status: ${
        env.geminiApiKey ? `Configured (${env.geminiModel})` : 'Unconfigured (local semantic fallback active)'
      }`
    );
  });

  try {
    await connectDatabase();
    if (env.autoSeedIfEmpty && !env.isTest) {
      const existingUsers = await User.countDocuments();
      if (existingUsers === 0) {
        console.log('[Startup] Empty database detected and AUTO_SEED_IF_EMPTY=true. Seeding demo records...');
        const counts = await seedDatabase({ reset: false });
        console.log('[Startup] Initial database seed completed:', counts);
      }
    }
  } catch (error) {
    console.warn(
      '[Startup] Continuing without initial MongoDB connection; health endpoint reports disconnected state until MongoDB is reachable.'
    );
  }

  const shutdown = async (signal) => {
    console.log(`\n[WebIntentOS] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
