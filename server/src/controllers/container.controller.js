import { containerService } from '../services/container.service.js';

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

export function createContainerController({ createSchema, updateSchema, arriveSchema }) {
  return {
    async list(req, res, next) {
      try {
        const items = await containerService.list({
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
        const container = await containerService.getById(req.params.id);
        res.json({ item: container.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async create(req, res, next) {
      try {
        const data = validate(createSchema, req.body, res);
        if (!data) return;

        const container = await containerService.create(data);
        res.status(201).json({ item: container.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async update(req, res, next) {
      try {
        const data = validate(updateSchema, req.body, res);
        if (!data) return;

        const container = await containerService.update(req.params.id, data);
        res.json({ item: container.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async arrive(req, res, next) {
      try {
        const data = validate(arriveSchema, req.body ?? {}, res);
        if (!data) return;

        const container = await containerService.arrive(req.params.id, data);
        res.json({ item: container.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async close(req, res, next) {
      try {
        const container = await containerService.close(req.params.id);
        res.json({ item: container.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async cancel(req, res, next) {
      try {
        const container = await containerService.cancel(req.params.id);
        res.json({ item: container.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await containerService.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}
