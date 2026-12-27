import app from './app.js';
import {
  env,
  getAIProviderStatus,
  getEffectiveAuthMode,
  isLocalAdminConfigured,
} from './config/env.js';
import { getFirebaseAdmin, getFirebaseStatus } from './config/firebase.js';
import { getGeminiStatus } from './config/gemini.js';
import { getLocalDb } from './config/sqlite.js';
import { ensureLocalAdminSeeded } from './services/localAuthService.js';

// Initialize active auth/storage backend
const mode = getEffectiveAuthMode();
if (mode === 'firebase') {
  getFirebaseAdmin();
} else {
  getLocalDb();
  ensureLocalAdminSeeded().catch((err) => {
    console.warn('[LocalAdmin] Bootstrap skipped:', err.message);
  });
}

const server = app.listen(env.port, () => {
  const fb = getFirebaseStatus();
  const gm = getGeminiStatus();
  const ai = getAIProviderStatus();
  console.log(`\n🚀 CreatorOS.ai API running on port ${env.port} (${env.nodeEnv})`);
  console.log(`   • Auth/DB mode:   ${mode.toUpperCase()}`);
  console.log(`   • Health check:   http://localhost:${env.port}/api/health`);
  console.log(`   • Allowed origins: ${env.clientUrls.join(', ')}`);
  if (mode === 'local') {
    console.log(`   • SQLite DB:      ${env.sqlitePath}`);
    console.log(`   • Admin account:  ${isLocalAdminConfigured() ? env.adminEmail : 'NOT CONFIGURED (run: npm run admin:setup --prefix server)'}`);
  } else {
    const firebaseStatus = fb.initialized
      ? 'READY'
      : fb.error
        ? 'INITIALIZATION FAILED'
        : 'NOT CONFIGURED (set server/.env)';
    console.log(`   • Firebase Admin: ${firebaseStatus}`);
  }
  console.log(`   • AI provider:    ${ai.configured ? `${ai.provider} (${ai.model})` : `NOT CONFIGURED (${ai.provider})`}`);
  console.log(`   • Gemini video:   ${gm.configured ? `CONFIGURED (${gm.model})` : 'NOT CONFIGURED (video captions unavailable)'}\n`);
});
server.requestTimeout = 15 * 60 * 1000;

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing server gracefully...`);
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
