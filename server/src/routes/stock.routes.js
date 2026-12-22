import { Router } from 'express';

import { createStockController } from '../controllers/stock.controller.js';

const controller = createStockController();

const router = Router();

router.get('/', controller.list);
router.post('/recompute', controller.recompute);
router.get('/:warehouseId', controller.byWarehouse);

export default router;
