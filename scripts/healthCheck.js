const API_BASE = process.env.API_URL || 'http://127.0.0.1:5000';

async function check() {
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    const data = await res.json();
    console.log('[HealthCheck] Status:', res.status);
    console.log(JSON.stringify(data, null, 2));
    if (!res.ok || !data.success) {
      process.exit(1);
    }
  } catch (err) {
    console.error('[HealthCheck] Failed to reach backend:', err.message);
    process.exit(1);
  }
}

check();
