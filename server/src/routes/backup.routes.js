import { Router } from 'express';

import { createBackupController } from '../controllers/backup.controller.js';

const controller = createBackupController();

const router = Router();

router.get('/export', controller.exportAll);
router.post('/import', controller.importAll);

export default router;
