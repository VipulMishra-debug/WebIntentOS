import '../backend/config/env.js';
import { connectDatabase, disconnectDatabase } from '../backend/config/db.js';
import { seedDatabase, DEMO_USERS } from '../backend/services/seedService.js';

async function run() {
  const reset = !process.argv.includes('--no-reset');
  console.log(`[Seed] Connecting to MongoDB (reset=${reset})...`);
  await connectDatabase();

  const counts = await seedDatabase({ reset });
  console.log('[Seed] Database seeded successfully:', counts);
  console.log('[Seed] Demo Login Accounts (for local testing only):');
  for (const u of DEMO_USERS) {
    console.log(`  - ${u.role.padEnd(7)} | ${u.email} / ${u.password}`);
  }

  await disconnectDatabase();
  process.exit(0);
}

run().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
