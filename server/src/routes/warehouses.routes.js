import { Router } from 'express';
import { z } from 'zod';

import { RECORD_STATUS, WAREHOUSE_TYPES } from '../config/constants.js';
import { Warehouse } from '../models/Warehouse.js';
import { createCrudService } from '../services/crud.service.js';
import { createCrudController } from '../controllers/crud.controller.js';

const createSchema = z.object({
  nameFr: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().max(120).optional(),
  type: z.enum(Object.values(WAREHOUSE_TYPES)),
  isDefaultReceiving: z.boolean().optional(),
  status: z.enum(Object.values(RECORD_STATUS)).optional(),
});

const service = createCrudService(Warehouse, {
  searchFields: ['nameFr', 'nameAr'],
  sort: { createdAt: 1 },
});

const controller = createCrudController(service, { createSchema });

const router = Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', controller.create);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;
