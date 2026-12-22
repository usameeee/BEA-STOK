import { Router } from 'express';
import { z } from 'zod';

import { Unit } from '../models/Unit.js';
import { createCrudService } from '../services/crud.service.js';
import { createCrudController } from '../controllers/crud.controller.js';

const createSchema = z.object({
  code: z.string().trim().min(1).max(24).toLowerCase(),
  labelFr: z.string().trim().min(1).max(60),
  labelAr: z.string().trim().max(60).optional(),
  isDecimal: z.boolean().optional(),
});

const service = createCrudService(Unit, {
  searchFields: ['code', 'labelFr', 'labelAr'],
  sort: { code: 1 },
});

const controller = createCrudController(service, { createSchema });

const router = Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', controller.create);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;
