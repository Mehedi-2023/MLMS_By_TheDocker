import dotenv from 'dotenv';
import express from 'express';
import { apiRouter } from './server/routes.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Mount versioned REST API
  app.use('/api/v1', apiRouter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'meridian-mlms', timestamp: new Date().toISOString() });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian MLMS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Meridian MLMS server:', err);
  process.exit(1);
});
