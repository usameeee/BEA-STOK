import { Router } from 'express';
import { getDatabaseState } from '../config/db.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'bea-stok-api',
    time: new Date().toISOString(),
    database: getDatabaseState(),
  });
});

export default router;
