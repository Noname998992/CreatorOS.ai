import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import {
  env,
  getAIProviderStatus,
  getEffectiveAuthMode,
  isLocalAdminConfigured,
} from './config/env.js';
import { getFirebaseStatus } from './config/firebase.js';
import { getGeminiStatus } from './config/gemini.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import aiRoutes from './routes/aiRoutes.js';
import { buildApiRouter } from './routes/workspaceRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Restricted CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.clientUrls.includes(origin) || env.clientUrls.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Logging
  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  // Body parsing with conservative limits
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // Rate limiting on API namespace
  app.use('/api', apiLimiter);

  // Public health check (no secrets exposed)
  app.get('/api/health', (_req, res) => {
    const firebase = getFirebaseStatus();
    const gemini = getGeminiStatus();
    const aiProvider = getAIProviderStatus();
    const authMode = getEffectiveAuthMode();
    res.status(200).json({
      success: true,
      service: 'CreatorOS.ai API',
      status: authMode === 'firebase' && !firebase.initialized ? 'degraded' : 'operational',
      environment: env.nodeEnv,
      authMode,
      uptimeSeconds: Math.round(process.uptime()),
      integrations: {
        authMode,
        localAdminConfigured: isLocalAdminConfigured(),
        firebaseAdmin: firebase.initialized,
        firebaseAdminConfigured: firebase.configured,
        firebaseStorage: firebase.storageConfigured,
        aiProvider: aiProvider.provider,
        aiConfigured: aiProvider.configured,
        aiModel: aiProvider.model,
        gemini: gemini.configured,
        geminiModel: gemini.model,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Public root ping
  app.get('/', (_req, res) => {
    res.json({
      name: 'CreatorOS.ai Backend API',
      version: '1.0.0',
      health: '/api/health',
    });
  });

  // Feature routes
  app.use('/api/ai', aiRoutes);
  app.use('/api', buildApiRouter());

  // 404 & centralized error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
