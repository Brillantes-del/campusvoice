import cors from 'cors';
import express from 'express';
import { createSupabaseRepository, verifySupabaseAdminToken } from './config/supabase.js';
import { HttpError } from './errors.js';
import { createGeminiCategoryClassifier } from './services/geminiCategoryService.js';
import { createApiRouter } from './routes/apiRoutes.js';

function getAllowedOrigins() {
  const configuredOrigins = process.env.CLIENT_ORIGIN || '';
  const productionOrigins = [
    'https://campusvoice-steel.vercel.app',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];
  return [...new Set([
    ...configuredOrigins.split(',').map((origin) => origin.trim()),
    ...productionOrigins,
  ].filter(Boolean))];
}

export function createApp({ repository = createSupabaseRepository(), verifyAdminToken = verifySupabaseAdminToken, aiClassifier = createGeminiCategoryClassifier(), rateLimitOptions, trackingRateLimitOptions, referenceCodeGenerator } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);

  const allowedOrigins = getAllowedOrigins();
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new HttpError(403, 'This origin is not allowed.', 'CORS_ORIGIN_DENIED'));
    },
  }));
  app.use(express.json({ limit: '12kb', strict: true }));
  app.get('/api/health', async (_request, response, next) => {
    try {
      let referenceCodeColumnReady = false;
      let archiveColumnReady = false;
      if (typeof repository.getSchemaStatus === 'function') {
        const status = await repository.getSchemaStatus();
        referenceCodeColumnReady = status.referenceCodeColumnReady;
        archiveColumnReady = status.archiveColumnReady;
      }
      response.json({
        status: 'ok',
        databaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        referenceCodeColumnReady,
        archiveColumnReady,
      });
    } catch (error) {
      next(error);
    }
  });
  app.use('/api', createApiRouter({ repository, verifyAdminToken, aiClassifier, rateLimitOptions, trackingRateLimitOptions, referenceCodeGenerator }));

  app.use((_request, response) => {
    response.status(404).json({ error: 'NOT_FOUND', message: 'API route not found.' });
  });

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);

    if (error.type === 'entity.parse.failed') {
      return response.status(400).json({ error: 'INVALID_JSON', message: 'Request body must contain valid JSON.' });
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ error: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' });
    }

    const status = error instanceof HttpError ? error.status : 500;
    const code = error instanceof HttpError ? error.code : 'INTERNAL_ERROR';
    const message = error instanceof HttpError ? error.message : 'An unexpected server error occurred.';

    // Never log submitted message or administrative note contents.
    if (status >= 500) console.error('CampusVoice API error:', code);
    return response.status(status).json({ error: code, message });
  });

  return app;
}
