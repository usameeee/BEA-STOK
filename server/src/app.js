import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProduction } from './config/env.js';
import router from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  // Backup restores may carry a large payload, so they get a higher ceiling.
  app.use('/api/backup', express.json({ limit: '50mb' }));
  app.use(express.json({ limit: '2mb' }));

  if (!isProduction) {
    app.use(morgan('dev'));
  }

  app.use('/api', router);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
