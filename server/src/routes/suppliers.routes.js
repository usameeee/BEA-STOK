import { Router } from 'express';
import { z } from 'zod';

import { RECORD_STATUS } from '../config/constants.js';
import { Supplier } from '../models/Supplier.js';
import { createCrudService } from '../services/crud.service.js';
import { createCrudController } from '../controllers/crud.controller.js';

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  country: z.string().trim().max(60).optional(),
  contactPerson: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.union([z.string().trim().email(), z.literal('')]).optional(),
  address: z.string().trim().max(240).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(Object.values(RECORD_STATUS)).optional(),
});

const service = createCrudService(Supplier, {
  searchFields: ['name', 'contactPerson', 'email', 'country'],
  sort: { name: 1 },
});

const controller = createCrudController(service, { createSchema });

const router = Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', controller.create);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;
