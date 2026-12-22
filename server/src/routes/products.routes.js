import { Router } from 'express';
import { z } from 'zod';

import { RECORD_STATUS } from '../config/constants.js';
import { Product } from '../models/Product.js';
import { createCrudService } from '../services/crud.service.js';
import { createCrudController } from '../controllers/crud.controller.js';
import { nextSku } from '../services/numbering.service.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

const createSchema = z.object({
  sku: z.string().trim().max(64).toUpperCase().optional(),
  nameFr: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().max(160).optional(),
  category: z.string().trim().max(80).optional(),
  unit: objectId,
  supplier: objectId.nullable().optional(),
  imageUrl: z.union([z.string().trim().url(), z.literal('')]).optional(),
  imagePublicId: z.string().trim().max(200).optional(),
  status: z.enum(Object.values(RECORD_STATUS)).optional(),
});

const service = createCrudService(Product, {
  populate: ['unit', 'supplier'],
  searchFields: ['sku', 'nameFr', 'nameAr', 'category'],
  sort: { nameFr: 1 },
  // An empty SKU is replaced by an automatic one derived from the category.
  prepareCreate: async (data) =>
    data.sku && data.sku.trim() ? data : { ...data, sku: await nextSku(data.category) },
});

const controller = createCrudController(service, { createSchema });

const router = Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', controller.create);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;
