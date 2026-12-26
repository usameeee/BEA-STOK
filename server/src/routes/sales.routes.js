import { Router } from 'express';
import { z } from 'zod';

import { PAYMENT_METHODS } from '../config/constants.js';
import { createSaleController } from '../controllers/sale.controller.js';

const createPaymentSchema = z.object({
  date: z.coerce.date().optional(),
  amountMRU: z.coerce.number().positive(),
  method: z.enum(Object.values(PAYMENT_METHODS)).optional(),
  note: z.string().trim().max(300).optional(),
});

// Sales are created through the Bon de sortie flow; this router only reads a
// sale and collects its customer payments (§11).
const controller = createSaleController({ createPaymentSchema });

const router = Router();

router.get('/:id', controller.get);
router.post('/:id/payments', controller.addPayment);
router.delete('/:id', controller.remove);

export default router;
