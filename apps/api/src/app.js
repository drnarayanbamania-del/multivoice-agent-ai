import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { loadConfig } from './config/env.js';
import v1Router from './routes/v1.js';
import { getLLMConfig } from './providers/llm.js';

const app = express();
const config = loadConfig();
app.use(helmet());
app.use(cors({ origin(origin, callback) {
  if (!origin || config.webOrigins.includes(origin)) return callback(null, true);
  const error = new Error('Origin is not allowed by CORS.');
  error.status = 403;
  return callback(error);
} }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/health', (_req, res) => res.json({
  ok: true,
  service: 'narayan-ai-api',
  version: '0.1.0-alpha.5',
  provider: 'mock',
  persistence: 'supabase',
  aiConfigured: Boolean(getLLMConfig().apiKey),
  timestamp: new Date().toISOString(),
}));

app.use('/api/v1', v1Router);
app.use((err, _req, res, _next) => {
  console.error('[api] Request failed:', err?.message || err);
  const status = err.code === 'SUPABASE_NOT_CONFIGURED' ? 503 : (err.status === 403 ? 403 : (err.status >= 400 && err.status < 500 ? err.status : 500));
  res.status(status).json({
    success: false,
    error: status === 503 ? 'Supabase database is not configured on the API server.' : 'Internal server error.',
  });
});
export { app, config };
