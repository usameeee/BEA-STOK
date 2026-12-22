import { Router } from 'express';

import { createDashboardController } from '../controllers/dashboard.controller.js';

const controller = createDashboardController();

const router = Router();

router.get('/summary', controller.summary);

export default router;
