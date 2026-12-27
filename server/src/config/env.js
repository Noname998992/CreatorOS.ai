import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');
const dataDir = path.join(serverRoot, 'data');
const defaultGeminiModel = 'gemini-3.8-flash';
const requestedGeminiModel = process.env.GEMINI_MODEL?.trim();
const geminiModel = requestedGeminiModel === 'gemini-2.0-flash'
  ? defaultGeminiModel
  : requestedGeminiModel || defaultGeminiModel;
const aiProvider = process.env.AI_PROVIDER?.trim().toLowerCase() || 'gemini';

if (requestedGeminiModel === 'gemini-2.0-flash') {
  console.warn(`[Config] GEMINI_MODEL=${requestedGeminiModel} is retired; using ${defaultGeminiModel}.`);
}

const parseOrigins = (value) => {
  if (!value) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

function resolveJwtSecret() {
  if (process.env.JWT_SECRET?.trim()) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    return '';
  }
  // Persist a cryptographically random dev secret on disk (gitignored) instead of hardcoding one
  fs.mkdirSync(dataDir, { recursive: true });
  const secretFile = path.join(dataDir, '.jwt_secret');
  if (fs.existsSync(secretFile)) {
    return fs.readFileSync(secretFile, 'utf8').trim();
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  clientUrls: parseOrigins(process.env.CLIENT_URL),

  // Auth & storage mode: 'auto' (Firebase if configured, else Local SQLite), 'local', or 'firebase'
  authMode: (process.env.AUTH_MODE || 'auto').trim().toLowerCase(),
  sqlitePath: process.env.SQLITE_PATH?.trim() || path.join(dataDir, 'creatoros.sqlite'),
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',

  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel,
  aiProvider,
  aiBaseUrl: process.env.AI_BASE_URL?.trim() || 'http://127.0.0.1:11434/v1',
  aiApiKey: process.env.AI_API_KEY?.trim() || '',
  aiModel: process.env.AI_MODEL?.trim() || 'qwen2.5:3b',

  firebaseProjectId: process.env.FIREBASE_PROJECT_ID?.trim() || '',
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL?.trim() || '',
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : '',
  firebaseStorageBucket: process.env.FIREBASE_STORAGE_BUCKET?.trim() || '',

  // Exclusive single primary administrator account (never hardcoded!)
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase() || '',
  adminUid: process.env.ADMIN_UID?.trim() || '',
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH?.trim() || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',

  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 120,
  aiRateLimitMaxRequests: Number(process.env.AI_RATE_LIMIT_MAX_REQUESTS) || 30,
};

export const isFirebaseAdminConfigured = () =>
  Boolean(
    env.firebaseProjectId &&
      env.firebaseClientEmail &&
      env.firebasePrivateKey &&
      !env.firebasePrivateKey.includes('YOUR_KEY_HERE')
  );

export const isGeminiConfigured = () => Boolean(env.geminiApiKey);

export const getAIProviderStatus = () => ({
  provider: env.aiProvider,
  configured: env.aiProvider === 'gemini'
    ? isGeminiConfigured()
    : env.aiProvider === 'openai-compatible' && Boolean(env.aiBaseUrl && env.aiModel),
  model: env.aiProvider === 'gemini' ? env.geminiModel : env.aiModel,
});

export const getEffectiveAuthMode = () => {
  if (env.authMode === 'firebase') return 'firebase';
  if (env.authMode === 'local') return 'local';
  return isFirebaseAdminConfigured() ? 'firebase' : 'local';
};

export const isLocalAdminConfigured = () =>
  Boolean(env.adminEmail && (env.adminPasswordHash || env.adminPassword));
