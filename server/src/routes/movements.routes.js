import { Router } from 'express';
import { z } from 'zod';

import { MOVEMENT_SOURCES, MOVEMENT_TYPES, PAYMENT_METHODS } from '../config/constants.js';
import { createMovementController } from '../controllers/movement.controller.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

// Each line can carry its own day so one Bon totals several days at once (§9).
const movementItem = z.object({
  product: objectId,
  unit: objectId,
  quantity: z.coerce.number().positive(),
  date: z.coerce.date().optional(),
  unitPriceMRU: z.coerce.number().min(0).optional(),
});

// A Bon is created by hand. Its source tells where it goes (sortie) or where
// it comes from (entrée): a warehouse (transfer), a sale or a purchase (§9.3).
const createSchema = z.object({
  type: z.enum(Object.values(MOVEMENT_TYPES)),
  source: z.enum([
    MOVEMENT_SOURCES.adjustment,
    MOVEMENT_SOURCES.return,
    MOVEMENT_SOURCES.transfer,
    MOVEMENT_SOURCES.sale,
    MOVEMENT_SOURCES.purchase,
  ]),
  warehouse: objectId,
  counterpartyWarehouse: objectId.optional(),
  order: objectId.optional(),
  customer: objectId.optional(),
  payment: z
    .object({
      amountMRU: z.coerce.number().min(0),
      method: z.enum(Object.values(PAYMENT_METHODS)).optional(),
      note: z.string().trim().max(300).optional(),
    })
    .optional(),
  items: z.array(movementItem).min(1),
  date: z.coerce.date().optional(),
  // Last day of the period a Bon totals — null for a single-day document (§9).
  dateEnd: z.coerce.date().nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

const updateSchema = z.object({
  items: z.array(movementItem).min(1).optional(),
  date: z.coerce.date().optional(),
  dateEnd: z.coerce.date().nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

const controller = createMovementController({ createSchema, updateSchema });

const router = Router();

router.get('/', controller.list);
router.get('/summary', controller.summary);
router.get('/ledger', controller.ledger);
router.post('/', controller.create);
router.get('/:id', controller.get);
router.patch('/:id', controller.update);
router.post('/:id/cancel', controller.cancel);
router.delete('/:id', controller.remove);

export default router;
