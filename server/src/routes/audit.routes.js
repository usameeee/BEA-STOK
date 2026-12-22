import { Router } from 'express';

import { createAuditController } from '../controllers/audit.controller.js';

const controller = createAuditController();

const router = Router();

router.get('/', controller.list);

export default router;
