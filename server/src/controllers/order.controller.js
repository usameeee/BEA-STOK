import { orderService } from '../services/order.service.js';
import { paymentService } from '../services/payment.service.js';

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

export function createOrderController({ createSchema, updateSchema, createPaymentSchema }) {
  return {
    async list(req, res, next) {
      try {
        const items = await orderService.list({
          search: req.query.search,
          from: req.query.from,
          to: req.query.to,
        });
        res.json({ items: items.map((item) => item.toJSON()) });
      } catch (error) {
        next(error);
      }
    },

    async get(req, res, next) {
      try {
        const { order, payments } = await orderService.getById(req.params.id);
        res.json({
          item: {
            ...order.toJSON(),
            payments: payments.map((payment) => payment.toJSON()),
          },
        });
      } catch (error) {
        next(error);
      }
    },

    async create(req, res, next) {
      try {
        const data = validate(createSchema, req.body, res);
        if (!data) return;

        const order = await orderService.create(data);
        res.status(201).json({ item: order.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async update(req, res, next) {
      try {
        const data = validate(updateSchema, req.body, res);
        if (!data) return;

        const order = await orderService.update(req.params.id, data);
        res.json({ item: order.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async cancel(req, res, next) {
      try {
        const order = await orderService.cancel(req.params.id);
        res.json({ item: order.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await orderService.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },

    async addPayment(req, res, next) {
      try {
        const data = validate(createPaymentSchema, req.body, res);
        if (!data) return;

        const payment = await paymentService.create(req.params.id, data);
        res.status(201).json({ item: payment.toJSON() });
      } catch (error) {
        next(error);
      }
    },
  };
}

export function createPaymentController({ updateSchema }) {
  return {
    async update(req, res, next) {
      try {
        const data = validate(updateSchema, req.body, res);
        if (!data) return;

        const payment = await paymentService.update(req.params.id, data);
        res.json({ item: payment.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await paymentService.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}
