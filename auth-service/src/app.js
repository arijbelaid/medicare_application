import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { query } from './db/pool.js';
import { measure, metrics } from './metrics.js';
import authRoutes from './routes/auth.routes.js';
import internalRoutes from './routes/internal.routes.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();
app.set('trust proxy', 1); // derrière Nginx
app.use(helmet());
app.use(measure);
app.get('/metrics', metrics);
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));
if (config.isProd) app.use(morgan('combined')); else app.use(morgan('dev'));

app.get('/health', async (req, res) => {
  try { await query('SELECT 1'); res.json({ status: 'ok', service: 'auth-service' }); }
  catch { res.status(503).json({ status: 'db_unavailable' }); }
});
app.use('/api/auth', authRoutes);
app.use('/internal', internalRoutes);
app.use(notFound);
app.use(errorHandler);
export default app;
