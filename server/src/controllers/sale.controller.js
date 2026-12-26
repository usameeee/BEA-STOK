import { saleService } from '../services/sale.service.js';
import { salePaymentService } from '../services/salePayment.service.js';

function validate(schema, data, res) {
  const result = schema.safeParse(data);

  if (!result.success) {
    res.status(400).json({
      error: {
        message: 'Validation failed',
        issues: result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return null;
  }

  return result.data;
}

// Sales are created through the Bon de sortie flow; this controller only reads
// a sale and collects its customer payments (§11).
export function createSaleController({ createPaymentSchema }) {
  return {
    async get(req, res, next) {
      try {
        const { sale, payments } = await saleService.getById(req.params.id);
        res.json({
          item: {
            ...sale.toJSON(),
            payments: payments.map((payment) => payment.toJSON()),
          },
        });
      } catch (error) {
        next(error);
      }
    },

    async addPayment(req, res, next) {
      try {
        const data = validate(createPaymentSchema, req.body, res);
        if (!data) return;

        const payment = await salePaymentService.create(req.params.id, data);
        res.status(201).json({ item: payment.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await saleService.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}

export function createSalePaymentController({ updateSchema }) {
  return {
    async update(req, res, next) {
      try {
        const data = validate(updateSchema, req.body, res);
        if (!data) return;

        const payment = await salePaymentService.update(req.params.id, data);
        res.json({ item: payment.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await salePaymentService.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}
