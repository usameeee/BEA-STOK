import { httpError } from '../utils/httpError.js';

// Generic CRUD service shared by simple reference collections
// (units, suppliers, products, warehouses). Business rules that grow
// beyond plain persistence belong in dedicated services.
export function createCrudService(
  Model,
  { populate = [], searchFields = [], sort = { createdAt: 1 }, prepareCreate = null } = {},
) {
  function withPopulate(query) {
    return populate.length ? query.populate(populate) : query;
  }

  return {
    async list({ search } = {}) {
      const filter = {};
      const term = typeof search === 'string' ? search.trim() : '';

      if (term && searchFields.length) {
        filter.$or = searchFields.map((field) => ({
          [field]: { $regex: term, $options: 'i' },
        }));
      }

      return withPopulate(Model.find(filter).sort(sort)).exec();
    },

    async getById(id) {
      const doc = await withPopulate(Model.findById(id)).exec();
      if (!doc) throw httpError(404, 'Resource not found');
      return doc;
    },

    async create(data) {
      const payload = prepareCreate ? await prepareCreate(data) : data;
      const doc = await Model.create(payload);
      if (populate.length) await doc.populate(populate);
      return doc;
    },

    async update(id, data) {
      const doc = await Model.findById(id);
      if (!doc) throw httpError(404, 'Resource not found');

      Object.assign(doc, data);
      await doc.save();

      if (populate.length) await doc.populate(populate);
      return doc;
    },

    async remove(id) {
      const doc = await Model.findByIdAndDelete(id);
      if (!doc) throw httpError(404, 'Resource not found');
      return doc;
    },
  };
}
