import { Router } from 'express';
import { z } from 'zod';

import { CONTAINER_ITEM_STATUS, CONTAINER_TYPES } from '../config/constants.js';
import { createContainerController } from '../controllers/container.controller.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');
const money = z.coerce.number().min(0);

const containerItem = z.object({
  order: objectId,
  product: objectId,
  unit: objectId,
  qty: z.coerce.number().positive(),
  qtyArrived: z.coerce.number().min(0).optional(),
  status: z.enum(Object.values(CONTAINER_ITEM_STATUS)).optional(),
});

const createSchema = z.object({
  type: z.enum(Object.values(CONTAINER_TYPES)).optional(),
  departureDate: z.coerce.date().optional(),
  arrivalDate: z.coerce.date().optional(),
  items: z.array(containerItem).min(1),
  shippingCostCNY: money.optional(),
  shippingCostMRU: money.optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateSchema = createSchema.partial();

const arriveSchema = z.object({
  items: z
    .array(
      z.object({
        item: objectId,
        qtyArrived: z.coerce.number().min(0),
      }),
    )
    .optional(),
});

const controller = createContainerController({ createSchema, updateSchema, arriveSchema });

const router = Router();

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:id', controller.get);
router.patch('/:id', controller.update);
router.post('/:id/arrive', controller.arrive);
router.post('/:id/close', controller.close);
router.post('/:id/cancel', controller.cancel);
router.delete('/:id', controller.remove);

export default router;
