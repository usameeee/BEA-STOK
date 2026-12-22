import {
  DOCUMENT_STATUS,
  MOVEMENT_TYPES,
} from '../config/constants.js';
import { StockItem } from '../models/StockItem.js';
import { StockMovement } from '../models/StockMovement.js';
import { httpError } from '../utils/httpError.js';
import { toNumber } from './currency.service.js';

// Applies a signed quantity change to a (warehouse, product) stock row.
// Negative results are rejected so stock can never go below zero (§9.4).
async function applyDelta(warehouseId, productId, delta) {
  if (!delta) return;

  if (delta > 0) {
    await StockItem.findOneAndUpdate(
      { warehouse: warehouseId, product: productId },
      { $inc: { quantity: delta } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return;
  }

  const required = -delta;
  const updated = await StockItem.findOneAndUpdate(
    { warehouse: warehouseId, product: productId, quantity: { $gte: required } },
    { $inc: { quantity: -required } },
    { new: true },
  );

  if (!updated) throw httpError(409, 'Insufficient stock for this operation');
}

// Pre-checks an EXIT movement before it is persisted so a movement is never
// half-applied when one of its lines exceeds the available stock.
async function assertStockAvailable(warehouseId, items) {
  for (const item of items) {
    const row = await StockItem.findOne({ warehouse: warehouseId, product: item.product });
    const available = toNumber(row?.quantity);
    if (toNumber(item.quantity) > available) {
      throw httpError(409, 'Insufficient stock for this operation');
    }
  }
}

export const stockService = {
  // Posts (sign +1) or reverses (sign -1) a movement's effect on stock.
  // The movement's own direction (ENTRY adds, EXIT removes) is applied too.
  async applyMovement(movement, sign = 1) {
    const direction = movement.type === MOVEMENT_TYPES.entry ? 1 : -1;
    for (const item of movement.items) {
      // eslint-disable-next-line no-await-in-loop
      await applyDelta(movement.warehouse, item.product, sign * direction * toNumber(item.quantity));
    }
  },

  // Pre-check used before persisting an EXIT (§9.4): every line must have
  // enough available stock.
  assertStockAvailable,

  // Rebuilds every StockItem from the active movements (§12.6 consistency tool).
  async recompute() {
    const movements = await StockMovement.find({ status: DOCUMENT_STATUS.active });
    const totals = new Map();

    movements.forEach((movement) => {
      const sign = movement.type === MOVEMENT_TYPES.entry ? 1 : -1;
      movement.items.forEach((item) => {
        const key = `${movement.warehouse.toString()}:${item.product.toString()}`;
        totals.set(key, (totals.get(key) ?? 0) + sign * toNumber(item.quantity));
      });
    });

    const rows = [...totals.entries()].map(([key, quantity]) => {
      const [warehouse, product] = key.split(':');
      return { warehouse, product, quantity };
    });

    await StockItem.deleteMany({});
    if (rows.length) await StockItem.insertMany(rows);

    return rows.length;
  },

  async list({ warehouseId, search } = {}) {
    const filter = {};
    if (warehouseId) filter.warehouse = warehouseId;

    const items = await StockItem.find(filter)
      .populate('warehouse')
      .populate({ path: 'product', populate: { path: 'unit' } })
      .sort({ quantity: -1 })
      .exec();

    const term = typeof search === 'string' ? search.trim().toLowerCase() : '';
    if (!term) return items;
    return items.filter((item) => {
      const product = item.product;
      if (!product) return false;
      return (
        String(product.sku ?? '').toLowerCase().includes(term) ||
        String(product.nameFr ?? '').toLowerCase().includes(term) ||
        String(product.nameAr ?? '').toLowerCase().includes(term)
      );
    });
  },
};
