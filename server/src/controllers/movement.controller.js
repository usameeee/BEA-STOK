import { movementService } from '../services/movement.service.js';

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

export function createMovementController({ createSchema, updateSchema }) {
  return {
    async list(req, res, next) {
      try {
        const items = await movementService.list({
          search: req.query.search,
          type: req.query.type,
          source: req.query.source,
          warehouse: req.query.warehouse,
          from: req.query.from,
          to: req.query.to,
        });
        res.json({ items: items.map((item) => item.toJSON()) });
      } catch (error) {
        next(error);
      }
    },

    async summary(req, res, next) {
      try {
        const result = await movementService.summary({
          from: req.query.from,
          to: req.query.to,
          warehouse: req.query.warehouse,
        });
        res.json(result);
      } catch (error) {
        next(error);
      }
    },

    async ledger(req, res, next) {
      try {
        const items = await movementService.ledger({
          from: req.query.from,
          to: req.query.to,
          warehouse: req.query.warehouse,
          type: req.query.type,
        });
        res.json({ items });
      } catch (error) {
        next(error);
      }
    },

    async get(req, res, next) {
      try {
        const movement = await movementService.getById(req.params.id);
        res.json({ item: movement.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async create(req, res, next) {
      try {
        const data = validate(createSchema, req.body, res);
        if (!data) return;

        const movement = await movementService.createManual(data);
        res.status(201).json({ item: movement.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async update(req, res, next) {
      try {
        const data = validate(updateSchema, req.body, res);
        if (!data) return;

        const movement = await movementService.updateManual(req.params.id, data);
        res.json({ item: movement.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async cancel(req, res, next) {
      try {
        const movement = await movementService.cancel(req.params.id);
        res.json({ item: movement.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await movementService.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}
