import { Router } from 'express';
import { z } from 'zod';

import { RECORD_STATUS } from '../config/constants.js';
import { createCrudController } from '../controllers/crud.controller.js';
import { customerService } from '../services/customer.service.js';

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(240).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(Object.values(RECORD_STATUS)).optional(),
});

const controller = createCrudController(customerService, { createSchema });

const router = Router();

router.get('/', controller.list);
// Balances and the account statement are declared before the parametric route.
router.get('/balances', async (req, res, next) => {
  try {
    const items = await customerService.balances();
    res.json({ items });
  } catch (error) {
    next(error);
  }
});
router.get('/:id/statement', async (req, res, next) => {
  try {
    const statement = await customerService.statement(req.params.id, {
      from: req.query.from,
      to: req.query.to,
    });
    res.json({
      item: {
        customer: statement.customer.toJSON(),
        sales: statement.sales.map((sale) => sale.toJSON()),
        payments: statement.payments.map((payment) => payment.toJSON()),
        totals: statement.totals,
      },
    });
  } catch (error) {
    next(error);
  }
});
router.get('/:id', controller.get);
router.post('/', controller.create);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

export default router;
