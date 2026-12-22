import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, getDatabaseState } from './config/db.js';
import { ensureDefaultUser, ensureDefaultData } from './services/seed.service.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  try {
    await connectDatabase();
  } catch (error) {
    logger.warn(`Starting API without a database connection: ${error.message}`);
  }

  if (getDatabaseState() === 'connected') {
    try {
      await ensureDefaultUser();
      await ensureDefaultData();
    } catch (error) {
      logger.warn(`Could not seed default data: ${error.message}`);
    }
  }

  const app = createApp();

  app.listen(env.port, () => {
    logger.info(`BEA-STOK API listening on http://localhost:${env.port}`);
  });
}

bootstrap();
