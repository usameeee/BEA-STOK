import { Router } from 'express';
import { z } from 'zod';

import { ORDER_STATUS, PAYMENT_METHODS } from '../config/constants.js';
import { createOrderController } from '../controllers/order.controller.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');
const money = z.coerce.number().min(0);

const orderItem = z.object({
  product: objectId,
  unit: objectId,
  qtyOrdered: z.coerce.number().positive(),
  qtyReceived: z.coerce.number().min(0).optional(),
  unitPriceCNY: money,
});

const createSchema = z.object({
  supplier: objectId,
  orderDate: z.coerce.date().optional(),
  items: z.array(orderItem).min(1),
  status: z.enum([ORDER_STATUS.draft, ORDER_STATUS.ordered]).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateSchema = createSchema.partial();

const createPaymentSchema = z.object({
  date: z.coerce.date().optional(),
  amountCNY: z.coerce.number().positive(),
  amountMRU: z.coerce.number().positive(),
  method: z.enum(Object.values(PAYMENT_METHODS)).optional(),
  note: z.string().trim().max(300).optional(),
});

const controller = createOrderController({ createSchema, updateSchema, createPaymentSchema });

const router = Router();

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:id', controller.get);
router.patch('/:id', controller.update);
router.post('/:id/cancel', controller.cancel);
router.delete('/:id', controller.remove);
router.post('/:id/payments', controller.addPayment);

export default router;
