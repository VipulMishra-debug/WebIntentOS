import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Transaction from './models/Transaction.js';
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
      const [demoAnalyst, hasDemoViewer, hasDemoAdmin, productCount, transactionCount] =
        await Promise.all([
          User.findOne({ email: 'analyst@intenthub.ai' }).select('+passwordHash'),
          User.exists({ email: 'viewer@intenthub.ai' }),
          User.exists({ email: 'admin@intenthub.ai' }),
          Product.countDocuments(),
          Transaction.countDocuments(),
        ]);
      const analystValid =
        Boolean(demoAnalyst?.isActive) &&
        demoAnalyst.role === 'ANALYST' &&
        (await demoAnalyst.comparePassword('Analyst@123'));
      if (
        !analystValid ||
        !hasDemoViewer ||
        !hasDemoAdmin ||
        productCount === 0 ||
        transactionCount === 0
      ) {
        console.log('[Startup] Missing demo records detected. Running non-destructive seed...');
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
