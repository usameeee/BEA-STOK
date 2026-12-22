// Generic CRUD controller built on a crud service and a pair of zod schemas.
export function createCrudController(service, { createSchema, updateSchema = createSchema.partial() }) {
  function parse(schema, data, res) {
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

  return {
    async list(req, res, next) {
      try {
        const items = await service.list({ search: req.query.search });
        res.json({ items: items.map((item) => item.toJSON()) });
      } catch (error) {
        next(error);
      }
    },

    async get(req, res, next) {
      try {
        const item = await service.getById(req.params.id);
        res.json({ item: item.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async create(req, res, next) {
      try {
        const data = parse(createSchema, req.body, res);
        if (!data) return;

        const item = await service.create(data);
        res.status(201).json({ item: item.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async update(req, res, next) {
      try {
        const data = parse(updateSchema, req.body, res);
        if (!data) return;

        const item = await service.update(req.params.id, data);
        res.json({ item: item.toJSON() });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await service.remove(req.params.id);
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}
