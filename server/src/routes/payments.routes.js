import { Router } from 'express';
import { z } from 'zod';

import { PAYMENT_METHODS, PAYMENT_STATUS } from '../config/constants.js';
import { createPaymentController } from '../controllers/order.controller.js';

const updateSchema = z.object({
  date: z.coerce.date().optional(),
  amountCNY: z.coerce.number().positive().optional(),
  amountMRU: z.coerce.number().positive().optional(),
  method: z.enum(Object.values(PAYMENT_METHODS)).optional(),
  note: z.string().trim().max(300).optional(),
  status: z.enum(Object.values(PAYMENT_STATUS)).optional(),
});

const controller = createPaymentController({ updateSchema });

const router = Router();

router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;
